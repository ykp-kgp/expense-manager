import { eq } from 'drizzle-orm';
import { format, parseISO, startOfMonth, endOfMonth, subMonths } from 'date-fns';
import { getDb, getRawDb, schema } from '@/db';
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
  const db = getDb();
  return db.select().from(schema.categories).orderBy(schema.categories.sortOrder);
}

export async function listPaymentMethods() {
  const db = getDb();
  return db.select().from(schema.paymentMethods).orderBy(schema.paymentMethods.sortOrder);
}

export async function createExpense(input: NewExpense) {
  const db = getDb();
  return db.insert(schema.expenses).values(input);
}

export async function updateExpense(id: number, input: Partial<NewExpense>) {
  const db = getDb();
  return db.update(schema.expenses).set(input).where(eq(schema.expenses.id, id));
}

export async function deleteExpense(id: number) {
  const db = getDb();
  return db.delete(schema.expenses).where(eq(schema.expenses.id, id));
}

export async function getExpense(id: number): Promise<Expense | null> {
  const db = getDb();
  const rows = await db.select().from(schema.expenses).where(eq(schema.expenses.id, id)).limit(1);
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

export async function monthTotal(month: Date | string = new Date()): Promise<number> {
  const m = typeof month === 'string' ? parseISO(month + '-01') : month;
  const start = format(startOfMonth(m), 'yyyy-MM-dd');
  const end = format(endOfMonth(m), 'yyyy-MM-dd');
  const sqlite = getRawDb();
  const row = await sqlite.getFirstAsync<{ total: number | null }>(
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

export async function totalsByCategoryForMonth(
  month: Date | string = new Date()
): Promise<CategoryTotal[]> {
  const m = typeof month === 'string' ? parseISO(month + '-01') : month;
  const start = format(startOfMonth(m), 'yyyy-MM-dd');
  const end = format(endOfMonth(m), 'yyyy-MM-dd');
  const sqlite = getRawDb();
  const rows = await sqlite.getAllAsync<CategoryTotal & { total: number | null }>(
    `SELECT c.id AS categoryId, c.name AS name, c.color AS color, c.icon AS icon,
            COALESCE(SUM(e.amount), 0) AS total
     FROM categories c
     LEFT JOIN expenses e ON e.category_id = c.id AND e.date >= ? AND e.date <= ?
     GROUP BY c.id
     ORDER BY total DESC, c.sort_order ASC`,
    [start, end]
  );
  return rows.map((r) => ({
    categoryId: r.categoryId,
    name: r.name,
    color: r.color,
    icon: r.icon,
    total: r.total ?? 0,
  }));
}

export async function totalsForLastNMonths(
  n: number
): Promise<Array<{ month: string; total: number }>> {
  const sqlite = getRawDb();
  const result: Array<{ month: string; total: number }> = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = subMonths(new Date(), i);
    const start = format(startOfMonth(d), 'yyyy-MM-dd');
    const end = format(endOfMonth(d), 'yyyy-MM-dd');
    const row = await sqlite.getFirstAsync<{ total: number | null }>(
      'SELECT SUM(amount) AS total FROM expenses WHERE date >= ? AND date <= ?',
      [start, end]
    );
    result.push({ month: format(d, 'MMM'), total: row?.total ?? 0 });
  }
  return result;
}

// ===== Budgets =====

export async function upsertBudget(input: NewBudget) {
  const sqlite = getRawDb();
  const catKey = input.categoryId ?? null;
  await sqlite.runAsync(
    `INSERT INTO budgets (category_id, month, amount) VALUES (?, ?, ?)
     ON CONFLICT(IFNULL(category_id, -1), month)
     DO UPDATE SET amount = excluded.amount`,
    [catKey, input.month, input.amount]
  );
}

export async function deleteBudget(id: number) {
  const db = getDb();
  return db.delete(schema.budgets).where(eq(schema.budgets.id, id));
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
  const sqlite = getRawDb();
  const start = month + '-01';
  const m = parseISO(start);
  const end = format(endOfMonth(m), 'yyyy-MM-dd');
  const rows = await sqlite.getAllAsync<BudgetProgress>(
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
  return rows.map((r) => ({
    id: r.id,
    categoryId: r.categoryId,
    categoryName: r.categoryName,
    categoryColor: r.categoryColor,
    categoryIcon: r.categoryIcon,
    amount: r.amount,
    spent: r.spent,
  }));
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
  const sqlite = getRawDb();
  return sqlite.getAllAsync<RecurringRuleRow>(
    `SELECT r.*, c.name AS categoryName, c.icon AS categoryIcon, c.color AS categoryColor,
            p.name AS paymentMethodName
     FROM recurring_rules r
     JOIN categories c ON c.id = r.category_id
     JOIN payment_methods p ON p.id = r.payment_method_id
     ORDER BY r.active DESC, r.next_run_date ASC`
  );
}

export async function createRecurringRule(input: NewRecurringRule) {
  const db = getDb();
  return db.insert(schema.recurringRules).values(input);
}

export async function updateRecurringRule(id: number, input: Partial<NewRecurringRule>) {
  const db = getDb();
  return db
    .update(schema.recurringRules)
    .set(input)
    .where(eq(schema.recurringRules.id, id));
}

export async function deleteRecurringRule(id: number) {
  const db = getDb();
  return db.delete(schema.recurringRules).where(eq(schema.recurringRules.id, id));
}

// ===== Full-dataset readers (for backup/export) =====

/** All expense rows, unjoined, for serialization. */
export async function listAllExpenses(): Promise<Expense[]> {
  const db = getDb();
  return db.select().from(schema.expenses).orderBy(schema.expenses.id);
}

/** All budgets across every month. */
export async function listAllBudgets() {
  const db = getDb();
  return db.select().from(schema.budgets).orderBy(schema.budgets.id);
}

/** All recurring rules (active and inactive), unjoined. */
export async function listAllRecurringRules() {
  const db = getDb();
  return db.select().from(schema.recurringRules).orderBy(schema.recurringRules.id);
}
