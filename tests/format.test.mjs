import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as f from '@/lib/format';

test('currency', () => {
  assert.equal(f.formatCurrency(1234567.891), '\u20B91,234,567.89');
  assert.equal(f.formatCurrency(-1234.5, 'USD'), '-$1,234.50');
  assert.equal(f.formatCurrency(0, 'AED'), 'AED 0.00');
  assert.equal(f.formatCurrency(5, 'XYZ'), 'XYZ 5.00');
});

test('dates', () => {
  assert.equal(f.formatDate('2026-03-05'), '5 Mar 2026');
  assert.equal(f.formatDate('2026-03-05T10:15:00.000Z', 'd MMM yyyy, HH:mm'), '5 Mar 2026, 15:45');
  assert.equal(f.formatDate('garbage'), 'garbage');
  assert.match(f.todayISO(), /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(f.monthKey(new Date(2026, 0, 31)), '2026-01');
});

test('times', () => {
  assert.deepEqual(f.parseHHMM('21:05'), { hour: 21, minute: 5 });
  assert.deepEqual(f.parseHHMM('99:99'), { hour: 23, minute: 59 });
  assert.deepEqual(f.parseHHMM('junk'), { hour: 0, minute: 0 });
  assert.equal(f.toHHMM(9, 5), '09:05');
  assert.equal(f.formatTimeLabel(9, 5, false), '09:05');
  assert.deepEqual(
    [0, 11, 12, 13, 23].map((h) => f.formatTimeLabel(h, 0, true)),
    ['12:00 AM', '11:00 AM', '12:00 PM', '1:00 PM', '11:00 PM']
  );
});

test('shared helpers', () => {
  assert.deepEqual(f.monthRange(new Date(2024, 1, 29, 23)), { start: '2024-02-01', end: '2024-02-29' });
  assert.equal(f.toISODate(new Date(2026, 0, 5)), '2026-01-05');
  assert.deepEqual([0, 1, 2].map((n) => f.plural(n, 'attempt')), ['0 attempts', '1 attempt', '2 attempts']);
  assert.deepEqual(
    ['', '.', '12', '12.', '1,234.567', '1.2.3.4', 'a1b.c5', '-5'].map(f.sanitizeAmount),
    ['', '.', '12', '12.', '1234.56', '1.23', '1.5', '5']
  );
  assert.equal(f.errorMessage(new Error('boom'), 'fallback'), 'boom');
  assert.equal(f.errorMessage('text'), 'text');
  assert.equal(f.errorMessage(undefined, 'fallback'), 'fallback');
});
