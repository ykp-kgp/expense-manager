import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { format } from 'date-fns';
import { listExpenses } from './queries';

function csvEscape(value: string | number | null | undefined): string {
  if (value == null) return '';
  let s = String(value);
  // Neutralize CSV/spreadsheet formula injection (CWE-1236): a cell starting
  // with = + - @ or a control char can be executed as a formula by Excel /
  // Google Sheets / LibreOffice. Prefix a single quote so it renders as text.
  if (/^[=+\-@\t\r]/.test(s)) {
    s = `'${s}`;
  }
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

async function writeExport(ext: 'csv' | 'json', contents: string): Promise<string> {
  const path = `${FileSystem.cacheDirectory}expenses-${format(new Date(), 'yyyyMMdd-HHmm')}.${ext}`;
  await FileSystem.writeAsStringAsync(path, contents, { encoding: FileSystem.EncodingType.UTF8 });
  return path;
}

export async function exportExpensesCsv(): Promise<string> {
  const rows = await listExpenses();
  const lines = rows.map((r) =>
    [r.date, r.amount, r.categoryName, r.paymentMethodName, r.note].map(csvEscape).join(',')
  );
  return writeExport('csv', ['Date,Amount,Category,Payment Method,Note', ...lines].join('\n'));
}

export async function exportExpensesJson(): Promise<string> {
  return writeExport('json', JSON.stringify(await listExpenses(), null, 2));
}

export async function shareFile(path: string, mime: string) {
  const ok = await Sharing.isAvailableAsync();
  if (!ok) throw new Error('Sharing not available on this device');
  await Sharing.shareAsync(path, { mimeType: mime, dialogTitle: 'Share export' });
}
