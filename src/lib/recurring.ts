import { addDays, addMonths, addWeeks, addYears, isAfter, parseISO } from 'date-fns';
import { eq } from 'drizzle-orm';
import { getDb, schema } from '@/db';
import type { Frequency } from '@/db/schema';
import { toISODate, todayISO } from './format';
import { notifyRecurringMaterialized } from './notifications';

const ADD: Record<Frequency, (date: Date, amount: number) => Date> = {
  daily: addDays,
  weekly: addWeeks,
  monthly: addMonths,
  yearly: addYears,
};

function advance(dateStr: string, frequency: Frequency, interval: number): string {
  const date = parseISO(dateStr);
  const add = ADD[frequency];
  // An unrecognized frequency in stored data falls back to monthly.
  return toISODate(add ? add(date, interval) : addMonths(date, 1));
}

function isPastEnd(dateStr: string, endDate: string | null): boolean {
  return !!endDate && isAfter(parseISO(dateStr), parseISO(endDate));
}

/**
 * Safety ceiling on how many occurrences a single rule may generate in one
 * pass. Without this, a daily rule whose nextRunDate is far in the past (e.g.
 * restored from an old backup) would insert thousands of rows and block the
 * UI. Any remaining catch-up happens on the next call.
 */
const MAX_OCCURRENCES_PER_RULE = 400;

export async function materializeRecurring(): Promise<number> {
  const db = getDb();
  const today = parseISO(todayISO());
  const rules = await db
    .select()
    .from(schema.recurringRules)
    .where(eq(schema.recurringRules.active, true));

  let inserted = 0;

  for (const rule of rules) {
    let nextRun = rule.nextRunDate;
    let produced = 0;
    while (
      parseISO(nextRun) <= today &&
      produced < MAX_OCCURRENCES_PER_RULE &&
      !isPastEnd(nextRun, rule.endDate)
    ) {
      const now = new Date();
      await db.insert(schema.expenses).values({
        amount: rule.amount,
        categoryId: rule.categoryId,
        paymentMethodId: rule.paymentMethodId,
        date: nextRun,
        note: rule.note,
        attachmentPath: null,
        recurringId: rule.id,
        createdAt: now,
        updatedAt: now,
      });
      produced += 1;
      nextRun = advance(nextRun, rule.frequency, rule.intervalCount);
    }
    inserted += produced;

    if (nextRun !== rule.nextRunDate) {
      await db
        .update(schema.recurringRules)
        .set({ nextRunDate: nextRun, ...(isPastEnd(nextRun, rule.endDate) && { active: false }) })
        .where(eq(schema.recurringRules.id, rule.id));
    }
  }

  if (inserted > 0) await notifyRecurringMaterialized(inserted).catch(() => undefined);
  return inserted;
}

export function nextRunFromStart(startDate: string, frequency: Frequency, interval: number): string {
  const today = parseISO(todayISO());
  let cur = startDate;
  while (parseISO(cur) < today) cur = advance(cur, frequency, interval);
  return cur;
}
