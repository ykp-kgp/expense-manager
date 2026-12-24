import assert from 'node:assert/strict';
import { before, mock, test } from 'node:test';
import { getRawDb, getSetting, initDb, setSetting, setSettingsBatch } from '@/db';
import { exportExpensesCsv, exportExpensesJson } from '@/lib/export';
import * as q from '@/lib/queries';
import { state } from './stubs/native.mjs';

const at = (iso) => new Date(iso);
const CREATED = at('2026-03-01T04:00:00.000Z');

const expense = (date, amount, categoryId, extra = {}) => ({
  amount, categoryId, paymentMethodId: 1, date, note: null, attachmentPath: null, recurringId: null,
  createdAt: CREATED, updatedAt: CREATED, ...extra,
});

before(async () => {
  mock.timers.enable({ apis: ['Date'], now: at('2026-03-31T06:30:00.000Z') });
  await initDb();
  await q.createExpense(expense('2026-03-01', 10.5, 1, { note: 'Lunch, "deluxe"' })); // 1
  await q.createExpense(expense('2026-03-31', 200, 2, { paymentMethodId: 2, note: '=SUM(A1)' })); // 2
  await q.createExpense(expense('2026-03-31', 5, 1, { attachmentPath: 'documents/r.jpg', recurringId: 7 })); // 3
  await q.createExpense(expense('2026-02-28', 40, 1)); // 4
  await q.createExpense(expense('2025-12-15', 99, 3, { note: 'Bus pass' })); // 5
});

test('first run seeds categories and payment methods', async () => {
  const categories = await q.listCategories();
  const methods = await q.listPaymentMethods();
  assert.equal(categories.length, 11);
  assert.equal(methods.length, 6);
  assert.deepEqual(categories[0], { id: 1, name: 'Food', icon: 'food', color: '#EF6C00', sortOrder: 0 });
  assert.deepEqual(categories[10], { id: 11, name: 'Other', icon: 'dots-horizontal', color: '#546E7A', sortOrder: 10 });
  assert.deepEqual(methods[5], { id: 6, name: 'Wallet', icon: 'wallet', sortOrder: 5 });
});

test('settings persist singly, in batches and as null', async () => {
  assert.equal(await getSetting('currency'), null);
  await setSetting('currency', 'USD');
  await setSettingsBatch({ currency: 'EUR', theme: 'dark', cleared: null });
  await setSettingsBatch({});
  assert.equal(await getSetting('currency'), 'EUR');
  assert.equal(await getSetting('theme'), 'dark');
  assert.equal(await getSetting('cleared'), null);
});

test('listExpenses maps, orders and filters rows', async () => {
  const ids = async (filter) => (await q.listExpenses(filter)).map((r) => r.id);
  assert.deepEqual(await ids(), [3, 2, 1, 4, 5]);
  assert.deepEqual(await ids({ startDate: '2026-03-01' }), [3, 2, 1]);
  assert.deepEqual(await ids({ startDate: '2026-02-01', endDate: '2026-02-28' }), [4]);
  assert.deepEqual(await ids({ categoryId: 1 }), [3, 1, 4]);
  assert.deepEqual(await ids({ paymentMethodId: 2 }), [2]);
  assert.deepEqual(await ids({ search: 'bus' }), [5]);
  assert.deepEqual(await ids({ search: '10.5' }), [1]);
  assert.deepEqual(await ids({ startDate: '2026-03-01', endDate: '2026-03-31', categoryId: 1, paymentMethodId: 1, search: 'lunch' }), [1]);
  assert.deepEqual(await ids({ categoryId: 0, search: '', startDate: '' }), [3, 2, 1, 4, 5]);
  assert.deepEqual(await ids({ limit: 2 }), [3, 2]);
  assert.deepEqual(await ids({ limit: 2.9 }), [3, 2]);
  for (const limit of [0, -1, NaN, Infinity, '1; DROP TABLE expenses']) assert.equal((await ids({ limit })).length, 5);

  const [row] = await q.listExpenses({ limit: 1 });
  assert.deepEqual(row, {
    id: 3, amount: 5, categoryId: 1, paymentMethodId: 1, date: '2026-03-31', note: null,
    attachmentPath: 'documents/r.jpg', recurringId: 7, createdAt: CREATED, updatedAt: CREATED,
    categoryName: 'Food', categoryIcon: 'food', categoryColor: '#EF6C00',
    paymentMethodName: 'Cash', paymentMethodIcon: 'cash',
  });
});

test('exports are byte-identical', async () => {
  const csv = await exportExpensesCsv();
  assert.equal(csv, 'cache/expenses-20260331-1200.csv');
  assert.equal(state.files.get(csv), [
    'Date,Amount,Category,Payment Method,Note',
    '2026-03-31,5,Food,Cash,',
    "2026-03-31,200,Groceries,UPI,'=SUM(A1)",
    '2026-03-01,10.5,Food,Cash,"Lunch, ""deluxe"""',
    '2026-02-28,40,Food,Cash,',
    '2025-12-15,99,Transport,Cash,Bus pass',
  ].join('\n'));

  const json = await exportExpensesJson();
  assert.equal(json, 'cache/expenses-20260331-1200.json');
  const text = state.files.get(json);
  assert.equal(text, JSON.stringify(JSON.parse(text), null, 2));
  assert.deepEqual(Object.keys(JSON.parse(text)[0]), [
    'id', 'amount', 'categoryId', 'paymentMethodId', 'date', 'note', 'attachmentPath', 'recurringId',
    'createdAt', 'updatedAt', 'categoryName', 'categoryIcon', 'categoryColor', 'paymentMethodName', 'paymentMethodIcon',
  ]);
  assert.equal(JSON.parse(text)[0].createdAt, '2026-03-01T04:00:00.000Z');
});

test('monthly totals', async () => {
  assert.equal(await q.monthTotal(), 215.5);
  assert.equal(await q.monthTotal(at('2026-02-10T06:30:00.000Z')), 40);
  assert.equal(await q.monthTotal(at('2024-01-10T06:30:00.000Z')), 0);
  // 31 March minus one month clamps to 28 February.
  assert.equal(await q.previousMonthTotal(), 40);
  assert.deepEqual(await q.totalsForLastNMonths(4), [
    { month: 'Dec', total: 99 }, { month: 'Jan', total: 0 }, { month: 'Feb', total: 40 }, { month: 'Mar', total: 215.5 },
  ]);
  const byCategory = await q.totalsByCategoryForMonth(new Date());
  assert.equal(byCategory.length, 11);
  assert.deepEqual(byCategory.slice(0, 3), [
    { categoryId: 2, name: 'Groceries', color: '#43A047', icon: 'cart', total: 200 },
    { categoryId: 1, name: 'Food', color: '#EF6C00', icon: 'food', total: 15.5 },
    { categoryId: 3, name: 'Transport', color: '#1E88E5', icon: 'bus', total: 0 },
  ]);
});

test('budgets upsert per category and month, and report spending', async () => {
  await q.upsertBudget({ categoryId: 1, month: '2026-03', amount: 100 });
  await q.upsertBudget({ categoryId: null, month: '2026-03', amount: 500 });
  await q.upsertBudget({ categoryId: 1, month: '2026-03', amount: 150 });
  await q.upsertBudget({ month: '2026-03', amount: 600 });
  await q.upsertBudget({ categoryId: 1, month: '2026-02', amount: 30 });
  const march = await q.budgetProgressForMonth('2026-03');
  assert.deepEqual(march.map(({ id: _id, ...b }) => b), [
    { categoryId: null, categoryName: null, categoryColor: null, categoryIcon: null, amount: 600, spent: 215.5 },
    { categoryId: 1, categoryName: 'Food', categoryColor: '#EF6C00', categoryIcon: 'food', amount: 150, spent: 15.5 },
  ]);
  await q.deleteBudget(march[0].id);
  assert.equal((await q.budgetProgressForMonth('2026-03')).length, 1);
  assert.equal((await q.listAllBudgets()).length, 2);
});

test('expense create, read, update and delete', async () => {
  await q.createExpense(expense('2020-01-01', 1, 4));
  const { id } = (await q.listAllExpenses()).at(-1);
  await q.updateExpense(id, { amount: 2, note: 'edited' });
  const read = await q.getExpense(id);
  assert.deepEqual([read.amount, read.note, read.createdAt], [2, 'edited', CREATED]);
  await q.deleteExpense(id);
  assert.equal(await q.getExpense(id), null);
});

test('recurring rules keep their raw row shape', async () => {
  await q.createRecurringRule({
    amount: 12, categoryId: 2, paymentMethodId: 1, frequency: 'weekly', intervalCount: 2, startDate: '2026-01-01',
    nextRunDate: '2026-04-09', note: null, active: true, createdAt: CREATED,
  });
  const [rule] = await q.listRecurringRules();
  assert.deepEqual(rule, {
    id: 1, amount: 12, category_id: 2, payment_method_id: 1, frequency: 'weekly', interval_count: 2,
    start_date: '2026-01-01', end_date: null, next_run_date: '2026-04-09', note: null, active: 1,
    created_at: CREATED.getTime(), categoryName: 'Groceries', categoryIcon: 'cart', categoryColor: '#43A047',
    paymentMethodName: 'Cash',
  });
  await q.updateRecurringRule(rule.id, { active: false });
  assert.equal((await q.listAllRecurringRules())[0].active, false);
  await q.deleteRecurringRule(rule.id);
  assert.equal((await getRawDb().getAllAsync('SELECT * FROM recurring_rules')).length, 0);
});
