import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { addMonths, format, subMonths } from 'date-fns';
import { useDb } from '@/lib/db-context';
import { useLoadState } from '@/lib/hooks';
import { useSettings } from '@/lib/settings-context';
import {
  budgetProgressForMonth,
  upsertBudget,
  deleteBudget,
  type BudgetProgress,
} from '@/lib/queries';
import { CURRENCY_SYMBOLS, formatCurrency, monthKey } from '@/lib/format';
import { MonthStepper } from '@/components/MonthStepper';
import {
  AppDialog,
  AppText,
  Button,
  Card,
  ErrorState,
  IconTile,
  ProgressBar,
  Reveal,
  ROW_TEXT_INSET,
  Screen,
  Section,
  Separator,
  SkeletonRows,
  TextField,
  type IconName,
} from '@/components/ui';
import { usePalette } from '@/theme';
import { size, spacing } from '@/theme/tokens';

export default function BudgetsScreen() {
  const { categories, bump } = useDb();
  const { settings } = useSettings();
  const [month, setMonth] = useState(new Date());
  const [budgets, setBudgets] = useState<BudgetProgress[]>([]);
  const [editing, setEditing] = useState<{ categoryId: number | null; name: string } | null>(null);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setBudgets(await budgetProgressForMonth(monthKey(month)));
  }, [month]);

  const { status, retry } = useLoadState(load);

  const open = (categoryId: number | null, name: string) => {
    const existing = budgets.find((b) => b.categoryId === categoryId);
    setDraft(existing ? String(existing.amount) : '');
    setError(null);
    setEditing({ categoryId, name });
  };

  const save = async () => {
    if (!editing) return;
    // Empty or zero clears the budget; any other non-numeric input is rejected
    // so a typo can't silently delete an existing budget.
    const amount = Number(draft.trim());
    if (!Number.isFinite(amount) || amount < 0) {
      setError('Enter a valid amount.');
      return;
    }
    try {
      if (amount > 0) {
        await upsertBudget({ categoryId: editing.categoryId, month: monthKey(month), amount });
      } else {
        const existing = budgets.find((b) => b.categoryId === editing.categoryId);
        if (existing) await deleteBudget(existing.id);
      }
    } catch {
      setError('Could not save this budget. Please try again.');
      return;
    }
    setEditing(null);
    setDraft('');
    setError(null);
    bump(); // reloads the list through `version`
  };

  const atCurrentMonth = monthKey(month) === monthKey();
  const currencySymbol = CURRENCY_SYMBOLS[settings.currency] ?? settings.currency;

  return (
    <Screen contentStyle={styles.content}>
      <MonthStepper
        atCurrentMonth={atCurrentMonth}
        onPrevious={() => setMonth((m) => subMonths(m, 1))}
        onNext={() => setMonth((m) => addMonths(m, 1))}
      >
        <AppText variant="heading" center accessibilityLiveRegion="polite">
          {format(month, 'MMMM yyyy')}
        </AppText>
      </MonthStepper>

      {status === 'loading' ? (
        <SkeletonRows count={6} />
      ) : status === 'error' ? (
        <Card>
          <ErrorState title="Could not load your budgets" onRetry={retry} />
        </Card>
      ) : (
        <Reveal style={styles.content}>
          <Section header="All spending">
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
                icon={(c.icon as IconName) ?? 'tag-outline'}
                color={c.color}
                currency={settings.currency}
                existing={budgets.find((b) => b.categoryId === c.id) ?? null}
                onPress={() => open(c.id, c.name)}
              />
            ))}
          </Section>
        </Reveal>
      )}

      <AppDialog
        visible={!!editing}
        onDismiss={() => setEditing(null)}
        title={editing ? `${editing.name} budget` : undefined}
        actions={
          <>
            <Button variant="ghost" label="Cancel" onPress={() => setEditing(null)} />
            <Button label="Save" onPress={save} />
          </>
        }
      >
        <AppText tone="secondary">
          Set a monthly limit for {editing?.name.toLowerCase()}. Leave empty or enter 0 to remove it.
        </AppText>
        <TextField
          label="Monthly limit"
          keyboardType="decimal-pad"
          value={draft}
          onChangeText={(t) => {
            setDraft(t);
            if (error) setError(null);
          }}
          autoFocus
          prefix={currencySymbol.trim()}
          error={error}
        />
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
  icon: IconName;
  color?: string;
  currency: string;
  existing: BudgetProgress | null;
  onPress: () => void;
  /** Injected by `Section`. */
  isLast?: boolean;
}) {
  const p = usePalette();
  const ratio = existing && existing.amount > 0 ? existing.spent / existing.amount : 0;
  const over = !!existing && existing.spent > existing.amount;

  return (
    <View>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        style={({ pressed }) => [styles.row, pressed && { backgroundColor: p.fillPressed }]}
      >
        <View style={styles.rowLine}>
          <IconTile icon={icon} color={color} />
          <View style={styles.flex}>
            <AppText weight="500">{name}</AppText>
            <AppText variant="caption" tabular tone={over ? 'error' : 'secondary'}>
              {existing
                ? `${formatCurrency(existing.spent, currency)} of ${formatCurrency(existing.amount, currency)}`
                : 'Not set'}
            </AppText>
          </View>
          {existing ? (
            <AppText weight="600" tabular tone={over ? 'error' : 'secondary'}>
              {`${Math.round(ratio * 100)}%`}
            </AppText>
          ) : null}
          <MaterialCommunityIcons name="chevron-right" size={size.icon} color={p.textTertiary} />
        </View>
        {existing ? <ProgressBar ratio={ratio} color={color} style={styles.track} /> : null}
      </Pressable>
      {!isLast ? <Separator inset={ROW_TEXT_INSET} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { gap: spacing.md },
  row: {
    justifyContent: 'center',
    gap: spacing.xs,
    minHeight: size.touch + spacing.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  rowLine: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  // Starts under the name, past the icon tile.
  track: { marginLeft: size.tile + spacing.sm },
});
