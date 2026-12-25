import assert from 'node:assert/strict';
import { before, beforeEach, mock, test } from 'node:test';
import { getRawDb, initDb } from '@/db';
import * as auth from '@/lib/auth';
import { decryptString } from '@/lib/crypto';
import { backupNow, connectDrive, disconnectDrive, getLastBackupAt, isDriveConnected, restoreFromDrive } from '@/lib/drive';
import { createExpense, createRecurringRule, upsertBudget } from '@/lib/queries';
import { encryptV2 } from './encrypt.mjs';
import { state } from './stubs/native.mjs';

const PIN = '4821';
const NOW = '2026-03-15T06:30:00.000Z';
const MS = Date.parse('2026-03-01T00:00:00.000Z');
const TABLES = ['categories', 'payment_methods', 'expenses', 'budgets', 'recurring_rules'];

const drive = { file: null, requests: [], status: null };
const all = (table) => getRawDb().getAllAsync(`SELECT * FROM ${table} ORDER BY id`);
const snapshot = async () => Object.fromEntries(await Promise.all(TABLES.map(async (t) => [t, await all(t)])));

const restore = (data) => {
  drive.file = encryptV2(PIN, data);
  return restoreFromDrive(PIN);
};

const v2 = (overrides = {}) => ({
  version: 2,
  exportedAt: '2026-03-10T00:00:00.000Z',
  categories: [{ id: 3, name: 'Pets', icon: 'paw', color: '#111111', sortOrder: 4 }],
  paymentMethods: [{ id: 9, name: 'Gift card', icon: 'gift', sortOrder: 1 }],
  expenses: [{
    id: 50, amount: 12.5, categoryId: 3, paymentMethodId: 9, date: '2026-03-02', note: 'Vet', attachmentPath: null,
    recurringId: 8, createdAt: new Date(MS).toISOString(), updatedAt: MS + 1,
  }],
  budgets: [{ id: 6, categoryId: 3, month: '2026-03', amount: 80 }],
  recurringRules: [{
    id: 8, amount: 12.5, categoryId: 3, paymentMethodId: 9, frequency: 'monthly', intervalCount: 2,
    startDate: '2026-01-02', endDate: null, nextRunDate: '2026-04-02', note: null, active: true, createdAt: MS,
  }],
  ...overrides,
});

before(async () => {
  mock.timers.enable({ apis: ['Date'], now: new Date(NOW) });
  globalThis.fetch = async (url, init = {}) => {
    drive.requests.push({ url: String(url), ...init });
    const reply = (body) => ({ ok: true, status: 200, json: async () => body, text: async () => String(body) });
    if (drive.status) return { ok: false, status: drive.status, text: async () => '' };
    if (String(url).includes('alt=media')) return reply(drive.file);
    if (String(url).includes('spaces=appDataFolder')) return reply({ files: drive.file ? [{ id: 'file1' }] : [] });
    return reply('');
  };
  await initDb();
  await auth.setPin(PIN);
  state.secureStore.set('em.drive.refresh_token', 'refresh');
});

beforeEach(() => {
  drive.requests.length = 0;
});

test('v2 restore replaces every table and keeps ids', async () => {
  const result = await restore(v2());
  assert.deepEqual(result, { exportedAt: '2026-03-10T00:00:00.000Z', expenseCount: 1 });
  assert.deepEqual(await snapshot(), {
    categories: [{ id: 3, name: 'Pets', icon: 'paw', color: '#111111', sort_order: 4 }],
    payment_methods: [{ id: 9, name: 'Gift card', icon: 'gift', sort_order: 1 }],
    expenses: [{
      id: 50, amount: 12.5, category_id: 3, payment_method_id: 9, date: '2026-03-02', note: 'Vet',
      attachment_path: null, recurring_id: 8, created_at: MS, updated_at: MS + 1,
    }],
    budgets: [{ id: 6, category_id: 3, month: '2026-03', amount: 80 }],
    recurring_rules: [{
      id: 8, amount: 12.5, category_id: 3, payment_method_id: 9, frequency: 'monthly', interval_count: 2,
      start_date: '2026-01-02', end_date: null, next_run_date: '2026-04-02', note: null, active: 1, created_at: MS,
    }],
  });
});

test('optional and loosely typed fields fall back as before', async () => {
  await restore(v2({
    exportedAt: 5,
    categories: [{ id: '3', name: 'Pets', icon: 'paw', color: '#111111', sortOrder: 'x' }],
    paymentMethods: [{ id: 9, name: 'Gift card', icon: 'gift' }],
    expenses: [
      { id: 'x', amount: '7', categoryId: '3', paymentMethodId: 9, date: 20260302, note: 4, createdAt: 'bad' },
      { amount: 8, categoryId: 3, paymentMethodId: 9, recurringId: null, createdAt: MS },
    ],
    budgets: [{ categoryId: 3, month: '2026-03', amount: '80' }],
    recurringRules: [{
      categoryId: 3, paymentMethodId: 9, amount: 1, frequency: 'daily', intervalCount: 1.5,
      startDate: '2026-01-02', nextRunDate: '2026-04-02', active: 0,
    }],
  }));
  const now = Date.parse(NOW);
  const db = await snapshot();
  assert.deepEqual([db.categories[0].sort_order, db.payment_methods[0].sort_order], [0, 0]);
  assert.deepEqual(db.expenses.map(({ id: _id, ...e }) => e), [
    { amount: 7, category_id: 3, payment_method_id: 9, date: '20260302', note: null, attachment_path: null, recurring_id: null, created_at: now, updated_at: now },
    { amount: 8, category_id: 3, payment_method_id: 9, date: '', note: null, attachment_path: null, recurring_id: null, created_at: MS, updated_at: MS },
  ]);
  assert.ok(db.expenses.every((e) => Number.isInteger(e.id)));
  assert.ok(Number.isInteger(db.budgets[0].id));
  assert.deepEqual([db.recurring_rules[0].interval_count, db.recurring_rules[0].active, db.recurring_rules[0].created_at], [1, 0, now]);
});

test('malformed backups are rejected without touching data', async () => {
  await restore(v2());
  const untouched = await snapshot();
  const bad = (key, patch) => v2({ [key]: [{ ...v2()[key][0], ...patch }] });
  const cases = [
    ['not json', 'Backup contents are not valid. Nothing was changed.'],
    [{ version: 2 }, 'Backup does not contain any expenses. Nothing was changed.'],
    [v2({ budgets: undefined }), 'Backup is missing "budgets". Nothing was changed.'],
    [v2({ categories: [null] }), 'Backup is malformed. Nothing was changed.'],
    [bad('categories', { id: 1.5 }), 'Category 1 id is invalid. Nothing was changed.'],
    [bad('categories', { color: 1 }), 'Category 1 color is invalid. Nothing was changed.'],
    [bad('paymentMethods', { name: null }), 'Payment method 1 name is invalid. Nothing was changed.'],
    [bad('expenses', { amount: 'x' }), 'Backup expense 1 is malformed. Nothing was changed.'],
    [bad('budgets', { amount: 'x' }), 'Budget 1 is malformed. Nothing was changed.'],
    [bad('budgets', { month: 3 }), 'Budget 1 month is invalid. Nothing was changed.'],
    [bad('recurringRules', { frequency: 'hourly' }), 'Recurring rule 1 is malformed. Nothing was changed.'],
    [bad('recurringRules', { categoryId: 'x' }), 'Recurring rule 1 category is invalid. Nothing was changed.'],
    [bad('recurringRules', { nextRunDate: null }), 'Recurring rule 1 next run date is invalid. Nothing was changed.'],
  ];
  for (const [data, message] of cases) await assert.rejects(restore(data), { message });
  drive.file = encryptV2(PIN, v2());
  await assert.rejects(restoreFromDrive('0000'), { name: 'DecryptionError' });
  drive.file = null;
  await assert.rejects(restoreFromDrive(PIN), { message: 'No backup found in your Drive.' });
  assert.deepEqual(await snapshot(), untouched);
});

test('restoring keeps an Overall budget', async () => {
  await restore(v2({ budgets: [{ id: 7, categoryId: null, month: '2026-03', amount: 500 }] }));
  assert.deepEqual((await snapshot()).budgets, [{ id: 7, category_id: null, month: '2026-03', amount: 500 }]);
});

test('a backup with an Overall budget survives a full round trip', async () => {
  await restore(v2());
  await upsertBudget({ categoryId: null, month: '2026-04', amount: 900 });
  const original = await snapshot();
  await backupNow(PIN);
  const [, , encrypted] = drive.requests.at(-1).body.split(/-------expense-manager-\d+/);
  await restore(v2({ expenses: [], budgets: [], recurringRules: [] }));
  drive.file = encrypted.slice(encrypted.indexOf('{'), encrypted.lastIndexOf('}') + 1);
  await restoreFromDrive(PIN);
  assert.deepEqual(await snapshot(), original);
});

test('legacy v1 restore replaces expenses only', async () => {
  await restore(v2());
  const { categories, budgets } = await snapshot();
  const result = await restore({ version: 1, expenses: [{ amount: 3, categoryId: 3, paymentMethodId: 9, date: '2025-01-01' }] });
  assert.deepEqual(result, { exportedAt: NOW, expenseCount: 1 });
  const after = await snapshot();
  assert.deepEqual(after.expenses.map((e) => [e.amount, e.date]), [[3, '2025-01-01']]);
  assert.deepEqual([after.categories, after.budgets], [categories, budgets]);
});

test('backup uploads the full dataset in the same envelope', async () => {
  await restore(v2());
  await createExpense({ amount: 1, categoryId: 3, paymentMethodId: 9, date: '2026-03-03', createdAt: new Date(MS), updatedAt: new Date(MS) });
  await upsertBudget({ categoryId: null, month: '2026-03', amount: 500 });
  await createRecurringRule({ amount: 2, categoryId: 3, paymentMethodId: 9, frequency: 'daily', startDate: '2026-03-20', nextRunDate: '2026-03-20', createdAt: new Date(MS) });

  for (const existing of [true, false]) {
    if (!existing) drive.file = null;
    drive.requests.length = 0;
    await backupNow(PIN);
    const upload = drive.requests.at(-1);
    const boundary = `-------expense-manager-${Date.parse(NOW)}`;
    const base = 'https://www.googleapis.com/upload/drive/v3/files';
    assert.equal(upload.url, existing ? `${base}/file1?uploadType=multipart` : `${base}?uploadType=multipart`);
    assert.equal(upload.method, existing ? 'PATCH' : 'POST');
    assert.deepEqual(upload.headers, { Authorization: 'Bearer access', 'Content-Type': `multipart/related; boundary=${boundary}` });
    const parts = upload.body.split(`--${boundary}`);
    const metadata = existing ? '{"name":"expense-manager.backup.json"}' : '{"name":"expense-manager.backup.json","parents":["appDataFolder"]}';
    assert.equal(parts[1], `\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${metadata}\r\n`);
    assert.equal(parts[3], '--');
    const encrypted = parts[2].replace('\r\nContent-Type: application/json\r\n\r\n', '').trimEnd();
    assert.equal(JSON.parse(encrypted).salt, state.secureStore.get('em.pin_salt'));

    const payload = JSON.parse(await decryptString(encrypted, PIN));
    assert.deepEqual(Object.keys(payload), ['version', 'exportedAt', 'categories', 'paymentMethods', 'expenses', 'budgets', 'recurringRules']);
    assert.deepEqual([payload.version, payload.exportedAt], [2, NOW]);
    assert.deepEqual(payload.expenses[0], { ...v2().expenses[0], createdAt: new Date(MS).toISOString(), updatedAt: new Date(MS + 1).toISOString() });
    assert.deepEqual([payload.expenses.length, payload.budgets.length, payload.recurringRules.length], [2, 2, 2]);
    assert.deepEqual(payload.recurringRules[0], { ...v2().recurringRules[0], createdAt: new Date(MS).toISOString() });
  }
  assert.equal(await getLastBackupAt(), NOW);
  await assert.rejects(backupNow('0000'), { message: 'Incorrect PIN.' });
});

test('Drive connect, cancel, expiry and disconnect', async () => {
  const LEGACY = 'em.drive.refresh_token';
  assert.equal(await isDriveConnected(), true, 'a browser sign-in from an older version still counts');

  assert.equal(await connectDrive(), true);
  assert.deepEqual(state.drive.calls.at(-1), ['https://www.googleapis.com/auth/drive.appdata', true]);
  assert.deepEqual([await isDriveConnected(), state.secureStore.has(LEGACY)], [true, false]);

  drive.status = 401;
  await assert.rejects(restoreFromDrive(PIN), { message: 'Google Drive access expired. Please try again.' });
  assert.deepEqual(state.drive.cleared, ['access']);
  drive.status = null;

  await disconnectDrive();
  assert.deepEqual(state.drive.calls.at(-1)[1], false, 'disconnecting never opens a consent screen');
  assert.deepEqual([drive.requests.at(-1).url, drive.requests.at(-1).body], ['https://oauth2.googleapis.com/revoke', 'token=access']);
  assert.deepEqual([await isDriveConnected(), await getLastBackupAt()], [false, null]);
  await assert.rejects(restoreFromDrive(PIN), { message: 'Drive not connected.' });

  state.drive.grant = null;
  assert.equal(await connectDrive(), false);
  assert.equal(await isDriveConnected(), false);
});

test('PIN lockout and biometric availability', async () => {
  for (let left = 4; left >= 1; left--) {
    const r = await auth.verifyPinWithLockout('0000');
    assert.deepEqual([r.ok, r.locked, r.attemptsRemaining], [false, false, left]);
  }
  const fifth = await auth.verifyPinWithLockout('0000');
  const sixth = fifth.locked ? fifth : await auth.verifyPinWithLockout('0000');
  assert.deepEqual([sixth.locked, sixth.lockedUntil], [true, Date.now() + 30_000]);
  assert.equal((await auth.verifyPinWithLockout(PIN)).ok, false);
  await auth.resetLockout();
  assert.equal((await auth.verifyPinWithLockout(PIN)).ok, true);

  for (const [hardware, enrolled, expected] of [[true, true, true], [true, false, false], [false, true, false]]) {
    Object.assign(state.biometric, { hardware, enrolled });
    assert.equal(await auth.isBiometricAvailable(), expected);
  }
});
