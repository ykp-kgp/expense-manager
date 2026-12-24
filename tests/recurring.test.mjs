import assert from 'node:assert/strict';
import { before, beforeEach, mock, test } from 'node:test';
import { getRawDb, initDb } from '@/db';
import { createRecurringRule, listAllExpenses, listAllRecurringRules } from '@/lib/queries';
import { materializeRecurring, nextRunFromStart } from '@/lib/recurring';
import { state } from './stubs/native.mjs';

const rule = (nextRunDate, frequency, extra = {}) =>
  createRecurringRule({
    amount: 10, categoryId: 1, paymentMethodId: 1, frequency, intervalCount: 1, startDate: nextRunDate,
    nextRunDate, note: 'Rent', active: true, createdAt: new Date(), ...extra,
  });
const dates = async () => (await listAllExpenses()).map((e) => e.date);

before(async () => {
  mock.timers.enable({ apis: ['Date'], now: new Date('2026-03-15T06:30:00.000Z') });
  await initDb();
});

beforeEach(async () => {
  await getRawDb().execAsync('DELETE FROM expenses; DELETE FROM recurring_rules;');
  state.notifications.length = 0;
});

test('catches up every due occurrence and notifies once', async () => {
  await rule('2026-03-01', 'weekly');
  assert.equal(await materializeRecurring(), 3);
  assert.deepEqual(await dates(), ['2026-03-01', '2026-03-08', '2026-03-15']);
  const [first] = await listAllExpenses();
  const [saved] = await listAllRecurringRules();
  assert.deepEqual([first.amount, first.note, first.attachmentPath, first.recurringId], [10, 'Rent', null, saved.id]);
  assert.deepEqual([saved.nextRunDate, saved.active], ['2026-03-22', true]);
  assert.deepEqual(state.notifications.map((n) => n.content.body), ['3 recurring expenses were auto-added.']);
  assert.equal(await materializeRecurring(), 0);
  assert.equal(state.notifications.length, 1);
});

test('singular notification wording', async () => {
  await rule('2026-03-15', 'monthly');
  assert.equal(await materializeRecurring(), 1);
  assert.equal(state.notifications[0].content.body, '1 recurring expense were auto-added.');
});

test('month ends clamp and then stay clamped', async () => {
  await rule('2025-12-31', 'monthly');
  await materializeRecurring();
  assert.deepEqual(await dates(), ['2025-12-31', '2026-01-31', '2026-02-28']);
  assert.equal((await listAllRecurringRules())[0].nextRunDate, '2026-03-28');
});

test('end date stops the rule and deactivates it', async () => {
  await rule('2026-03-01', 'daily', { endDate: '2026-03-03' });
  assert.equal(await materializeRecurring(), 3);
  const [saved] = await listAllRecurringRules();
  assert.deepEqual([saved.nextRunDate, saved.active], ['2026-03-04', false]);
});

test('inactive and future rules are ignored', async () => {
  await rule('2026-03-01', 'daily', { active: false });
  await rule('2026-03-16', 'daily');
  assert.equal(await materializeRecurring(), 0);
});

test('a single pass is capped at 400 occurrences per rule', async () => {
  await rule('2020-01-01', 'daily');
  assert.equal(await materializeRecurring(), 400);
  assert.equal((await listAllRecurringRules())[0].nextRunDate, '2021-02-04');
});

test('nextRunFromStart', () => {
  assert.equal(nextRunFromStart('2026-03-15', 'daily', 1), '2026-03-15');
  assert.equal(nextRunFromStart('2026-05-01', 'daily', 1), '2026-05-01');
  assert.equal(nextRunFromStart('2026-03-01', 'daily', 4), '2026-03-17');
  assert.equal(nextRunFromStart('2026-03-01', 'weekly', 2), '2026-03-15');
  assert.equal(nextRunFromStart('2026-01-31', 'monthly', 1), '2026-03-28');
  assert.equal(nextRunFromStart('2024-02-29', 'yearly', 1), '2027-02-28');
  assert.equal(nextRunFromStart('2026-01-20', 'unknown', 5), '2026-03-20');
});
