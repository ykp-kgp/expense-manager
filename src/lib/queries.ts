import { eq } from 'drizzle-orm';
import { format, parseISO, subMonths } from 'date-fns';
import { getDb, getRawDb, schema } from '@/db';
import { monthRange } from './format';
import type { NewExpense, Expense, NewBudget, NewRecurringRule } from '@/db/schema';

export type ExpenseWithRefs = Expense & {
  categoryName: string;
  categoryIcon: string;
  categoryColor: string;
  paymentMethodName: string;
  paymentMethodIcon: string;
};

/** An {@link ExpenseWithRefs} as SQLite returns it, with epoch-ms timestamps. */
type ExpenseRow = Omit<ExpenseWithRefs, 'createdAt' | 'updatedAt'> & {
  createdAt: number;
  updatedAt: number;
};

export async function listCategories() {
  return getDb().select().from(schema.categories).orderBy(schema.categories.sortOrder);
}

export async function listPaymentMethods() {
  return getDb().select().from(schema.paymentMethods).orderBy(schema.paymentMethods.sortOrder);
}

export async function createExpense(input: NewExpense) {
  return getDb().insert(schema.expenses).values(input);
}

export async function updateExpense(id: number, input: Partial<NewExpense>) {
  return getDb().update(schema.expenses).set(input).where(eq(schema.expenses.id, id));
}

export async function deleteExpense(id: number) {
  return getDb().delete(schema.expenses).where(eq(schema.expenses.id, id));
}

export async function getExpense(id: number): Promise<Expense | null> {
  const rows = await getDb().select().from(schema.expenses).where(eq(schema.expenses.id, id)).limit(1);
  return rows[0] ?? null;
}

export type ExpenseFilter = {
  startDate?: string;
  endDate?: string;
  categoryId?: number;
  paymentMethodId?: number;
  search?: string;
  limit?: number;
};

export async function listExpenses(filter: ExpenseFilter = {}): Promise<ExpenseWithRefs[]> {
  const { startDate, endDate, categoryId, paymentMethodId, search, limit } = filter;
  const like = search && `%${search}%`;
  const conditions: Array<[sql: string, ...values: Array<string | number | undefined>]> = [
    ['e.date >= ?', startDate],
    ['e.date <= ?', endDate],
    ['e.category_id = ?', categoryId],
    ['e.payment_method_id = ?', paymentMethodId],
    ['(e.note LIKE ? OR CAST(e.amount AS TEXT) LIKE ?)', like, like],
  ];
  const active = conditions.filter(([, value]) => value);
  const whereSql = active.length ? `WHERE ${active.map(([sql]) => sql).join(' AND ')}` : '';
  const params = active.flatMap(([, ...values]) => values).filter((v) => v !== undefined);
  // Coerce to a positive integer so the value can never carry SQL, even if a
  // caller passes an unexpected type at runtime.
  const safeLimit = Number.isFinite(limit) ? Math.floor(Number(limit)) : 0;
  const limitSql = safeLimit > 0 ? `LIMIT ${safeLimit}` : '';
  // Column order matters: the JSON export serializes these rows as they are.
  const rows = await getRawDb().getAllAsync<ExpenseRow>(
    `SELECT e.id, e.amount, e.category_id AS categoryId, e.payment_method_id AS paymentMethodId,
            e.date, e.note, e.attachment_path AS attachmentPath, e.recurring_id AS recurringId,
            e.created_at AS createdAt, e.updated_at AS updatedAt,
            c.name AS categoryName, c.icon AS categoryIcon, c.color AS categoryColor,
            p.name AS paymentMethodName, p.icon AS paymentMethodIcon
     FROM expenses e
     JOIN categories c ON c.id = e.category_id
     JOIN payment_methods p ON p.id = e.payment_method_id
     ${whereSql}
     ORDER BY e.date DESC, e.id DESC
     ${limitSql}`,
    params
  );
  return rows.map((r) => ({
    ...r,
    createdAt: new Date(r.createdAt),
    updatedAt: new Date(r.updatedAt),
  }));
}

export async function monthTotal(month: Date = new Date()): Promise<number> {
  const { start, end } = monthRange(month);
  const row = await getRawDb().getFirstAsync<{ total: number | null }>(
    'SELECT SUM(amount) AS total FROM expenses WHERE date >= ? AND date <= ?',
    [start, end]
  );
  return row?.total ?? 0;
}

export async function previousMonthTotal(): Promise<number> {
  return monthTotal(subMonths(new Date(), 1));
}

export type CategoryTotal = {
  categoryId: number;
  name: string;
  color: string;
  icon: string;
  total: number;
};

export async function totalsByCategoryForMonth(month: Date): Promise<CategoryTotal[]> {
  const { start, end } = monthRange(month);
  return getRawDb().getAllAsync<CategoryTotal>(
    `SELECT c.id AS categoryId, c.name AS name, c.color AS color, c.icon AS icon,
            COALESCE(SUM(e.amount), 0) AS total
     FROM categories c
     LEFT JOIN expenses e ON e.category_id = c.id AND e.date >= ? AND e.date <= ?
     GROUP BY c.id
     ORDER BY total DESC, c.sort_order ASC`,
    [start, end]
  );
}

export type MonthTotal = { month: string; total: number };

export async function totalsForLastNMonths(n: number): Promise<MonthTotal[]> {
  const months = Array.from({ length: n }, (_, i) => subMonths(new Date(), n - 1 - i));
  return Promise.all(
    months.map(async (d) => ({ month: format(d, 'MMM'), total: await monthTotal(d) }))
  );
}

// ===== Budgets =====

export async function upsertBudget({ categoryId = null, month, amount }: NewBudget) {
  await getRawDb().runAsync(
    `INSERT INTO budgets (category_id, month, amount) VALUES (?, ?, ?)
     ON CONFLICT(IFNULL(category_id, -1), month)
     DO UPDATE SET amount = excluded.amount`,
    [categoryId, month, amount]
  );
}

export async function deleteBudget(id: number) {
  return getDb().delete(schema.budgets).where(eq(schema.budgets.id, id));
}

export type BudgetProgress = {
  id: number;
  categoryId: number | null;
  categoryName: string | null;
  categoryColor: string | null;
  categoryIcon: string | null;
  amount: number;
  spent: number;
};

export async function budgetProgressForMonth(month: string): Promise<BudgetProgress[]> {
  const { start, end } = monthRange(parseISO(`${month}-01`));
  return getRawDb().getAllAsync<BudgetProgress>(
    `SELECT b.id, b.category_id AS categoryId, b.amount,
            c.name AS categoryName, c.color AS categoryColor, c.icon AS categoryIcon,
            COALESCE((
              SELECT SUM(e.amount) FROM expenses e
              WHERE e.date >= ? AND e.date <= ?
                AND (b.category_id IS NULL OR e.category_id = b.category_id)
            ), 0) AS spent
     FROM budgets b
     LEFT JOIN categories c ON c.id = b.category_id
     WHERE b.month = ?
     ORDER BY (b.category_id IS NULL) DESC, c.sort_order ASC`,
    [start, end, month]
  );
}

// ===== Recurring =====

/**
 * A recurring rule joined with its category/payment method, in the raw
 * snake_case form the recurring screens consume directly.
 */
export type RecurringRuleRow = {
  id: number;
  amount: number;
  category_id: number;
  payment_method_id: number;
  frequency: 'daily' | 'weekly' | 'monthly' | 'yearly';
  interval_count: number;
  start_date: string;
  end_date: string | null;
  next_run_date: string;
  note: string | null;
  active: number;
  created_at: number;
  categoryName: string;
  categoryIcon: string;
  categoryColor: string;
  paymentMethodName: string;
};

export async function listRecurringRules(): Promise<RecurringRuleRow[]> {
  return getRawDb().getAllAsync<RecurringRuleRow>(
    `SELECT r.*, c.name AS categoryName, c.icon AS categoryIcon, c.color AS categoryColor,
            p.name AS paymentMethodName
     FROM recurring_rules r
     JOIN categories c ON c.id = r.category_id
     JOIN payment_methods p ON p.id = r.payment_method_id
     ORDER BY r.active DESC, r.next_run_date ASC`
  );
}

export async function createRecurringRule(input: NewRecurringRule) {
  return getDb().insert(schema.recurringRules).values(input);
}

export async function updateRecurringRule(id: number, input: Partial<NewRecurringRule>) {
  return getDb()
    .update(schema.recurringRules)
    .set(input)
    .where(eq(schema.recurringRules.id, id));
}

export async function deleteRecurringRule(id: number) {
  return getDb().delete(schema.recurringRules).where(eq(schema.recurringRules.id, id));
}

// ===== Full-dataset readers (for backup/export) =====

/** All expense rows, unjoined, for serialization. */
export async function listAllExpenses(): Promise<Expense[]> {
  return getDb().select().from(schema.expenses).orderBy(schema.expenses.id);
}

/** All budgets across every month. */
export async function listAllBudgets() {
  return getDb().select().from(schema.budgets).orderBy(schema.budgets.id);
}

/** All recurring rules (active and inactive), unjoined. */
export async function listAllRecurringRules() {
  return getDb().select().from(schema.recurringRules).orderBy(schema.recurringRules.id);
}
