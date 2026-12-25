import { recurringRules, type Frequency } from '@/db/schema';

/**
 * Validation for backup files. Everything here runs before a single row is
 * written, so a malformed backup can never leave the database half-wiped.
 */

/**
 * Current backup schema. v2 captures the full dataset (categories, payment
 * methods, expenses, budgets, recurring rules) with their primary keys so
 * foreign-key references survive a restore. v1 backups held only expenses and
 * are still readable on restore.
 */
export const BACKUP_VERSION = 2;

const FREQUENCIES = recurringRules.frequency.enumValues;

export type ParsedExpense = ReturnType<typeof parseExpenses>[number];
export type ParsedV2 = ReturnType<typeof parseV2>;

function asRecord(v: unknown): Record<string, unknown> {
  if (!v || typeof v !== 'object' || Array.isArray(v)) {
    throw new Error('Backup is malformed. Nothing was changed.');
  }
  return v as Record<string, unknown>;
}

function requireArray(v: unknown, name: string): unknown[] {
  if (!Array.isArray(v)) {
    throw new Error(`Backup is missing "${name}". Nothing was changed.`);
  }
  return v;
}

function reqInt(v: unknown, label: string): number {
  const n = Number(v);
  if (!Number.isInteger(n)) throw new Error(`${label} is invalid. Nothing was changed.`);
  return n;
}

function reqStr(v: unknown, label: string): string {
  if (typeof v !== 'string') throw new Error(`${label} is invalid. Nothing was changed.`);
  return v;
}

function optInt<T>(v: unknown, fallback: T): number | T {
  if (v == null) return fallback; // Number(null) is 0, which would pass as an id
  const n = Number(v);
  return Number.isInteger(n) ? n : fallback;
}

function optStr(v: unknown): string | null {
  return typeof v === 'string' ? v : null;
}

function toMs(v: unknown, fallback: number): number {
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  if (typeof v === 'string') {
    const t = new Date(v).getTime();
    if (Number.isFinite(t)) return t;
  }
  return fallback;
}

export function parseExpenses(raw: unknown[]) {
  return raw.map((item, i) => {
    const e = asRecord(item);
    const amount = Number(e.amount);
    const categoryId = Number(e.categoryId);
    const paymentMethodId = Number(e.paymentMethodId);
    if (!Number.isFinite(amount) || !Number.isInteger(categoryId) || !Number.isInteger(paymentMethodId)) {
      throw new Error(`Backup expense ${i + 1} is malformed. Nothing was changed.`);
    }
    const createdAt = toMs(e.createdAt, Date.now());
    return {
      id: optInt(e.id, null),
      amount,
      categoryId,
      paymentMethodId,
      date: typeof e.date === 'string' ? e.date : String(e.date ?? ''),
      note: optStr(e.note),
      attachmentPath: optStr(e.attachmentPath),
      recurringId: optInt(e.recurringId, null),
      createdAt,
      updatedAt: toMs(e.updatedAt, createdAt),
    };
  });
}

export function parseV2(data: Record<string, unknown>) {
  const categories = requireArray(data.categories, 'categories').map((item, i) => {
    const c = asRecord(item);
    return {
      id: reqInt(c.id, `Category ${i + 1} id`),
      name: reqStr(c.name, `Category ${i + 1} name`),
      icon: reqStr(c.icon, `Category ${i + 1} icon`),
      color: reqStr(c.color, `Category ${i + 1} color`),
      sortOrder: optInt(c.sortOrder, 0),
    };
  });

  const paymentMethods = requireArray(data.paymentMethods, 'paymentMethods').map((item, i) => {
    const p = asRecord(item);
    return {
      id: reqInt(p.id, `Payment method ${i + 1} id`),
      name: reqStr(p.name, `Payment method ${i + 1} name`),
      icon: reqStr(p.icon, `Payment method ${i + 1} icon`),
      sortOrder: optInt(p.sortOrder, 0),
    };
  });

  const expenses = parseExpenses(requireArray(data.expenses, 'expenses'));

  const budgets = requireArray(data.budgets, 'budgets').map((item, i) => {
    const b = asRecord(item);
    const amount = Number(b.amount);
    if (!Number.isFinite(amount)) throw new Error(`Budget ${i + 1} is malformed. Nothing was changed.`);
    return {
      id: optInt(b.id, null),
      categoryId: optInt(b.categoryId, null),
      month: reqStr(b.month, `Budget ${i + 1} month`),
      amount,
    };
  });

  const recurringRules = requireArray(data.recurringRules, 'recurringRules').map((item, i) => {
    const r = asRecord(item);
    const amount = Number(r.amount);
    const frequency = String(r.frequency) as Frequency;
    if (!Number.isFinite(amount) || !FREQUENCIES.includes(frequency)) {
      throw new Error(`Recurring rule ${i + 1} is malformed. Nothing was changed.`);
    }
    return {
      id: optInt(r.id, null),
      amount,
      categoryId: reqInt(r.categoryId, `Recurring rule ${i + 1} category`),
      paymentMethodId: reqInt(r.paymentMethodId, `Recurring rule ${i + 1} payment method`),
      frequency,
      intervalCount: optInt(r.intervalCount, 1),
      startDate: reqStr(r.startDate, `Recurring rule ${i + 1} start date`),
      endDate: optStr(r.endDate),
      nextRunDate: reqStr(r.nextRunDate, `Recurring rule ${i + 1} next run date`),
      note: optStr(r.note),
      active: r.active ? 1 : 0,
      createdAt: toMs(r.createdAt, Date.now()),
    };
  });

  return { categories, paymentMethods, expenses, budgets, recurringRules };
}
