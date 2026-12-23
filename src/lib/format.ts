import { format, parseISO } from 'date-fns';

export const CURRENCY_SYMBOLS: Record<string, string> = {
  INR: '\u20B9',
  USD: '$',
  EUR: '\u20AC',
  GBP: '\u00A3',
  AUD: 'A$',
  CAD: 'C$',
  JPY: '\u00A5',
  SGD: 'S$',
  AED: 'AED ',
};

export function formatCurrency(amount: number, currency = 'INR'): string {
  const symbol = CURRENCY_SYMBOLS[currency] ?? currency + ' ';
  const fixed = Math.abs(amount).toFixed(2);
  const [whole, decimal] = fixed.split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const sign = amount < 0 ? '-' : '';
  return `${sign}${symbol}${grouped}.${decimal}`;
}

export function formatDate(iso: string, pattern = 'd MMM yyyy'): string {
  try {
    return format(parseISO(iso), pattern);
  } catch {
    return iso;
  }
}

export function todayISO(): string {
  return format(new Date(), 'yyyy-MM-dd');
}

/** Parse an "HH:MM" (24-hour) string into clamped hour/minute numbers. */
export function parseHHMM(value: string): { hour: number; minute: number } {
  const [h, m] = (value ?? '').split(':');
  const hour = Math.min(23, Math.max(0, parseInt(h, 10) || 0));
  const minute = Math.min(59, Math.max(0, parseInt(m, 10) || 0));
  return { hour, minute };
}

/** Serialize hour/minute to the canonical "HH:MM" (24-hour) storage string. */
export function toHHMM(hour: number, minute: number): string {
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

/**
 * Whether the device's locale presents time in 12-hour form. Uses Intl when
 * available and falls back to inspecting a formatted time string.
 */
export function systemUsesHour12(): boolean {
  try {
    const parts = new Intl.DateTimeFormat(undefined, { hour: 'numeric' }).formatToParts(
      new Date(2020, 0, 1, 13)
    );
    if (parts.some((part) => part.type === 'dayPeriod')) return true;
    const resolved = new Intl.DateTimeFormat(undefined, { hour: 'numeric' }).resolvedOptions();
    if (typeof resolved.hour12 === 'boolean') return resolved.hour12;
  } catch {
    // fall through to the string-based check
  }
  try {
    return /\b(am|pm)\b/i.test(new Date(2020, 0, 1, 13, 0, 0).toLocaleTimeString());
  } catch {
    return false;
  }
}

/** Format an hour/minute for display, honoring the given 12/24-hour preference. */
export function formatTimeLabel(hour: number, minute: number, hour12: boolean): string {
  const mm = String(minute).padStart(2, '0');
  if (!hour12) return `${String(hour).padStart(2, '0')}:${mm}`;
  const h12 = ((hour + 11) % 12) + 1;
  const period = hour < 12 ? 'AM' : 'PM';
  return `${h12}:${mm} ${period}`;
}

export function monthKey(date: Date | string = new Date()): string {
  const d = typeof date === 'string' ? parseISO(date) : date;
  return format(d, 'yyyy-MM');
}
