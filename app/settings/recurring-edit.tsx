import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { IconChips } from '@/components/ChipRow';
import { DateField } from '@/components/DateField';
import { useDb } from '@/lib/db-context';
import { useSettings } from '@/lib/settings-context';
import type { Frequency } from '@/db/schema';
import { createRecurringRule, updateRecurringRule, listRecurringRules } from '@/lib/queries';
import { materializeRecurring, nextRunFromStart } from '@/lib/recurring';
import { showAlert } from '@/lib/dialog';
import { CURRENCY_SYMBOLS, todayISO } from '@/lib/format';
import {
  Button,
  Card,
  ErrorState,
  Label,
  Screen,
  Segmented,
  SkeletonRows,
  TextField,
} from '@/components/ui';
import { spacing } from '@/theme/tokens';

export default function RecurringEdit() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string }>();
  const editingId = params.id ? parseInt(params.id, 10) : null;
  const { categories, paymentMethods, bump } = useDb();
  const { settings } = useSettings();

  const [amount, setAmount] = useState('');
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [paymentMethodId, setPaymentMethodId] = useState<number | null>(null);
  const [frequency, setFrequency] = useState<Frequency>('monthly');
  const [interval, setInterval] = useState('1');
  const [startDate, setStartDate] = useState(todayISO());
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [amountError, setAmountError] = useState<string | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>(editingId ? 'loading' : 'ready');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (categoryId == null && categories.length) setCategoryId(categories[0].id);
    if (paymentMethodId == null && paymentMethods.length) setPaymentMethodId(paymentMethods[0].id);
  }, [categories, paymentMethods, categoryId, paymentMethodId]);

  useEffect(() => {
    (async () => {
      if (!editingId) return;
      setStatus('loading');
      const all = await listRecurringRules();
      const r = all.find((x) => x.id === editingId);
      if (!r) return setStatus('ready');
      setAmount(String(r.amount));
      setCategoryId(r.category_id);
      setPaymentMethodId(r.payment_method_id);
      setFrequency(r.frequency);
      setInterval(String(r.interval_count));
      setStartDate(r.start_date);
      setNote(r.note ?? '');
      setStatus('ready');
    })().catch(() => setStatus('error'));
  }, [editingId, attempt]);

  const save = async () => {
    const amt = parseFloat(amount);
    if (!amt) setAmountError('Enter an amount greater than 0.');
    if (!amt || !categoryId || !paymentMethodId) return;
    setBusy(true);
    try {
      const intv = Math.max(1, parseInt(interval, 10) || 1);
      const next = nextRunFromStart(startDate, frequency, intv);
      const payload = {
        amount: amt,
        categoryId,
        paymentMethodId,
        frequency,
        intervalCount: intv,
        startDate,
        nextRunDate: next,
        note: note || null,
      };
      if (editingId) await updateRecurringRule(editingId, payload);
      else await createRecurringRule({ ...payload, active: true, createdAt: new Date() });
      // Materialize immediately so any occurrence due on/before today is logged
      // right away instead of waiting for the next cold app launch.
      await materializeRecurring().catch(() => undefined);
      bump();
      router.back();
    } catch {
      showAlert('Could not save recurring expense', 'Please try again.');
    } finally {
      setBusy(false);
    }
  };

  if (status !== 'ready') {
    return (
      <Screen>
        {status === 'error' ? (
          <Card>
            <ErrorState title="Could not load this rule" onRetry={() => setAttempt((n) => n + 1)} />
          </Card>
        ) : (
          <SkeletonRows count={5} />
        )}
      </Screen>
    );
  }

  return (
    <Screen
      padded={false}
      contentStyle={styles.content}
      footer={<Button label={editingId ? 'Update' : 'Save'} onPress={save} loading={busy} />}
    >
      <TextField
        label="Amount"
        prefix={(CURRENCY_SYMBOLS[settings.currency] ?? settings.currency).trim()}
        keyboardType="numeric"
        value={amount}
        onChangeText={(t) => {
          setAmount(t);
          setAmountError(null);
        }}
        error={amountError}
        style={styles.inset}
      />

      <View style={styles.field}>
        <Label style={styles.inset}>Category</Label>
        <IconChips label="Category" items={categories} selectedId={categoryId} onSelect={setCategoryId} />
      </View>

      <View style={styles.field}>
        <Label style={styles.inset}>Payment method</Label>
        <IconChips
          label="Payment method"
          items={paymentMethods}
          selectedId={paymentMethodId}
          onSelect={setPaymentMethodId}
        />
      </View>

      <View style={[styles.form, styles.inset]}>
        <View style={styles.field}>
          <Label>Frequency</Label>
          <Segmented<Frequency>
            options={[
              { value: 'daily', label: 'Daily' },
              { value: 'weekly', label: 'Weekly' },
              { value: 'monthly', label: 'Monthly' },
              { value: 'yearly', label: 'Yearly' },
            ]}
            value={frequency}
            onChange={setFrequency}
          />
        </View>
        <TextField
          label="Repeat every (interval)"
          keyboardType="numeric"
          value={interval}
          onChangeText={setInterval}
        />
        <DateField label="Start date" value={startDate} onChange={setStartDate} />
        <TextField label="Note (optional)" value={note} onChangeText={setNote} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.md, paddingVertical: spacing.sm },
  inset: { marginHorizontal: spacing.sm },
  field: { gap: spacing.xs },
  form: { gap: spacing.md },
});
