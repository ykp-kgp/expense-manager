import { useCallback, useEffect, useState } from 'react';
import { View, StyleSheet, Pressable } from 'react-native';
import { Button, TextInput } from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { addMonths, format, subMonths } from 'date-fns';
import { useDb } from '@/lib/db-context';
import { useSettings } from '@/lib/settings-context';
import {
  budgetProgressForMonth,
  upsertBudget,
  deleteBudget,
  type BudgetProgress,
} from '@/lib/queries';
import { CURRENCY_SYMBOLS, formatCurrency, monthKey } from '@/lib/format';
import { AppText, Screen, Section, AppDialog } from '@/components/ui';
import { useAppTheme } from '@/theme';
import { radius, spacing } from '@/theme/tokens';

const ICON_TILE = 29;
const TEXT_INSET = ICON_TILE + spacing.md; // name/track start, past the icon tile

export default function BudgetsScreen() {
  const { ios } = useAppTheme();
  const p = ios.palette;
  const { categories, ready, version, bump } = useDb();
  const { settings } = useSettings();
  const [month, setMonth] = useState(new Date());
  const [budgets, setBudgets] = useState<BudgetProgress[]>([]);
  const [editing, setEditing] = useState<{ categoryId: number | null; name: string } | null>(null);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setBudgets(await budgetProgressForMonth(monthKey(month)));
  }, [month]);

  useEffect(() => {
    if (ready) load();
  }, [ready, version, load]);

  const open = (categoryId: number | null, name: string) => {
    const existing = budgets.find((b) => b.categoryId === categoryId);
    setDraft(existing ? String(existing.amount) : '');
    setError(null);
    setEditing({ categoryId, name });
  };

  const save = async () => {
    if (!editing) return;
    const trimmed = draft.trim();
    // Empty or zero clears the budget; any other non-numeric input is rejected
    // so a typo can't silently delete an existing budget.
    if (trimmed !== '') {
      const amount = Number(trimmed);
      if (!Number.isFinite(amount) || amount < 0) {
        setError('Enter a valid amount.');
        return;
      }
    }
    const amount = parseFloat(trimmed);
    if (isNaN(amount) || amount <= 0) {
      const existing = budgets.find((b) => b.categoryId === editing.categoryId);
      if (existing) await deleteBudget(existing.id);
    } else {
      await upsertBudget({ categoryId: editing.categoryId, month: monthKey(month), amount });
    }
    setEditing(null);
    setDraft('');
    setError(null);
    bump();
    load();
  };

  const atCurrentMonth = monthKey(month) === monthKey(new Date());
  const currencySymbol = CURRENCY_SYMBOLS[settings.currency] ?? settings.currency;

  return (
    <Screen scroll>
      {/* Month selector */}
      <View style={styles.monthRow}>
        <StepButton icon="chevron-left" onPress={() => setMonth((m) => subMonths(m, 1))} />
        <AppText variant="title3" weight="700">
          {format(month, 'MMMM yyyy')}
        </AppText>
        <StepButton
          icon="chevron-right"
          disabled={atCurrentMonth}
          onPress={() => setMonth((m) => addMonths(m, 1))}
        />
      </View>

      <Section header="Overall">
        <BudgetRow
          name="Overall"
          icon="wallet-outline"
          currency={settings.currency}
          existing={budgets.find((b) => b.categoryId === null) ?? null}
          onPress={() => open(null, 'Overall')}
        />
      </Section>

      <Section header="Per category">
        {categories.map((c) => (
          <BudgetRow
            key={c.id}
            name={c.name}
            icon={(c.icon as keyof typeof MaterialCommunityIcons.glyphMap) ?? 'tag-outline'}
            color={c.color}
            currency={settings.currency}
            existing={budgets.find((b) => b.categoryId === c.id) ?? null}
            onPress={() => open(c.id, c.name)}
          />
        ))}
      </Section>

      <AppDialog
        visible={!!editing}
        onDismiss={() => setEditing(null)}
        title={editing ? `${editing.name} budget` : undefined}
        actions={
          <>
            <Button onPress={() => setEditing(null)}>Cancel</Button>
            <Button mode="contained" onPress={save}>
              Save
            </Button>
          </>
        }
      >
        <AppText variant="footnote" tone="secondary" style={styles.dialogHint}>
          Set a monthly limit for {editing?.name.toLowerCase()}. Leave empty or enter 0 to remove it.
        </AppText>
        <TextInput
          mode="outlined"
          label="Monthly limit"
          keyboardType="decimal-pad"
          value={draft}
          onChangeText={(t) => {
            setDraft(t);
            if (error) setError(null);
          }}
          autoFocus
          left={<TextInput.Affix text={currencySymbol} />}
          error={!!error}
        />
        {error ? (
          <AppText variant="footnote" tone="negative" style={styles.dialogError}>
            {error}
          </AppText>
        ) : null}
      </AppDialog>
    </Screen>
  );
}

function BudgetRow({
  name,
  icon,
  color,
  currency,
  existing,
  onPress,
  isLast,
}: {
  name: string;
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
  color?: string;
  currency: string;
  existing: BudgetProgress | null;
  onPress: () => void;
  /** Injected by `Section`. */
  isLast?: boolean;
}) {
  const { ios } = useAppTheme();
  const p = ios.palette;
  const has = !!existing;
  const ratio = has && existing!.amount > 0 ? existing!.spent / existing!.amount : 0;
  const pct = Math.min(ratio, 1);
  const over = has && existing!.spent > existing!.amount;
  const barColor = over ? p.negative : color ?? p.tint;

  return (
    <View>
      <Pressable
        onPress={onPress}
        android_ripple={{ color: p.fill }}
        style={({ pressed }) => [styles.row, pressed && { backgroundColor: p.fill }]}
      >
        <View style={styles.rowLine}>
          <View style={[styles.iconTile, { backgroundColor: color ?? p.tint }]}>
            <MaterialCommunityIcons name={icon} size={17} color={p.onTint} />
          </View>
          <View style={styles.rowText}>
            <AppText variant="body" weight="600" numberOfLines={1}>
              {name}
            </AppText>
            <AppText
              variant="footnote"
              tone={has ? (over ? 'negative' : 'secondary') : 'tertiary'}
              numberOfLines={1}
            >
              {has
                ? `${formatCurrency(existing!.spent, currency)} of ${formatCurrency(existing!.amount, currency)}`
                : 'Not set'}
            </AppText>
          </View>
          {has ? (
            <AppText
              variant="subhead"
              weight="600"
              color={over ? p.negative : p.secondaryLabel}
              numberOfLines={1}
              style={styles.value}
            >
              {`${Math.round(ratio * 100)}%`}
            </AppText>
          ) : null}
          <MaterialCommunityIcons name="chevron-right" size={20} color={p.tertiaryLabel} />
        </View>
        {has ? (
          <View style={[styles.track, { backgroundColor: p.fill }]}>
            <View style={[styles.fill, { width: `${pct * 100}%`, backgroundColor: barColor }]} />
          </View>
        ) : null}
      </Pressable>
      {!isLast ? (
        <View style={[styles.separator, { backgroundColor: p.separator }]} />
      ) : null}
    </View>
  );
}

function StepButton({
  icon,
  onPress,
  disabled,
}: {
  icon: 'chevron-left' | 'chevron-right';
  onPress: () => void;
  disabled?: boolean;
}) {
  const { ios } = useAppTheme();
  const p = ios.palette;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={8}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.step,
        { backgroundColor: p.fill },
        pressed && !disabled ? { opacity: 0.6 } : null,
      ]}
    >
      <MaterialCommunityIcons name={icon} size={22} color={disabled ? p.tertiaryLabel : p.tint} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  monthRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.sm,
    marginBottom: spacing.md,
  },
  step: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },

  row: { paddingHorizontal: spacing.lg, paddingVertical: spacing.md, gap: spacing.sm },
  rowLine: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 36 },
  iconTile: {
    width: ICON_TILE,
    height: ICON_TILE,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowText: { flex: 1, gap: 1 },
  value: { flexShrink: 0 },
  track: { height: 6, borderRadius: 3, overflow: 'hidden', marginLeft: TEXT_INSET },
  fill: { height: 6, borderRadius: 3 },
  separator: { height: StyleSheet.hairlineWidth, marginLeft: spacing.lg + TEXT_INSET },

  dialogHint: { marginBottom: spacing.md },
  dialogError: { marginTop: spacing.sm },
});
