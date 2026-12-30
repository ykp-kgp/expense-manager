import { useCallback, useState, type ReactNode } from 'react';
import { Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { format } from 'date-fns';
import { useLoadState } from '@/lib/hooks';
import { useSettings } from '@/lib/settings-context';
import {
  listExpenses,
  monthTotal,
  previousMonthTotal,
  budgetProgressForMonth,
  type ExpenseWithRefs,
  type BudgetProgress,
} from '@/lib/queries';
import { ExpenseRow } from '@/components/ExpenseRow';
import { formatCurrency, monthKey } from '@/lib/format';
import {
  AddButton,
  AppText,
  Card,
  EmptyState,
  ErrorState,
  Label,
  LargeTitle,
  ProgressBar,
  Reveal,
  ROW_TEXT_INSET,
  Screen,
  Separator,
  Skeleton,
  SkeletonRows,
} from '@/components/ui';
import { usePalette } from '@/theme';
import { size, spacing } from '@/theme/tokens';

export default function Dashboard() {
  const p = usePalette();
  const router = useRouter();
  const { settings } = useSettings();
  const [recent, setRecent] = useState<ExpenseWithRefs[]>([]);
  const [thisMonth, setThisMonth] = useState(0);
  const [lastMonth, setLastMonth] = useState(0);
  const [budgets, setBudgets] = useState<BudgetProgress[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    const [r, t, pm, b] = await Promise.all([
      listExpenses({ limit: 5 }),
      monthTotal(),
      previousMonthTotal(),
      budgetProgressForMonth(monthKey()),
    ]);
    setRecent(r);
    setThisMonth(t);
    setLastMonth(pm);
    setBudgets(b);
  }, []);

  const { status, reload, retry } = useLoadState(load);

  const onRefresh = async () => {
    setRefreshing(true);
    await reload();
    setRefreshing(false);
  };

  const addExpense = () => router.push('/modal/add-expense');
  const delta = thisMonth - lastMonth;
  const deltaPct = lastMonth > 0 ? Math.round((delta / lastMonth) * 100) : null;

  return (
    <Screen
      glow
      padded={false}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
    >
      <LargeTitle
        title="Summary"
        subtitle={format(new Date(), 'MMMM yyyy')}
        trailing={<AddButton onPress={addExpense} />}
      />

      {status === 'loading' ? (
        <View style={styles.body}>
          <Card glass style={styles.hero}>
            <Skeleton width="40%" height={spacing.sm} />
            <Skeleton width="64%" height={spacing.lg} />
            <Skeleton width="48%" height={spacing.sm} />
          </Card>
          <SkeletonRows count={5} />
        </View>
      ) : status === 'error' ? (
        <View style={styles.body}>
          <Card>
            <ErrorState title="Could not load your summary" onRetry={retry} />
          </Card>
        </View>
      ) : (
        <Reveal style={styles.body}>
          {/* Signature: one bold number carries the screen. */}
          <Card glass style={styles.hero}>
            <Label>Spent this month</Label>
            <AppText variant="display" tabular numberOfLines={1} adjustsFontSizeToFit>
              {formatCurrency(thisMonth, settings.currency)}
            </AppText>
            {deltaPct != null ? (
              <View style={styles.deltaRow}>
                <MaterialCommunityIcons
                  name={delta >= 0 ? 'arrow-up' : 'arrow-down'}
                  size={size.iconSm}
                  color={delta >= 0 ? p.error : p.success}
                />
                <AppText weight="600" tabular tone={delta >= 0 ? 'error' : 'success'}>
                  {Math.abs(deltaPct)}%
                </AppText>
                <AppText tone="secondary">vs last month</AppText>
              </View>
            ) : (
              <AppText tone="secondary">No spending last month to compare</AppText>
            )}
          </Card>

          {budgets.length > 0 ? (
            <Group title="Budgets" action="Manage" onAction={() => router.push('/settings/budgets')}>
              <Card padded={false}>
                {budgets.slice(0, 4).map((b, i) => {
                  const over = b.spent > b.amount;
                  return (
                    <View key={b.id}>
                      {i > 0 ? <Separator inset={spacing.sm} /> : null}
                      <View style={styles.budgetItem}>
                        <View style={styles.budgetTop}>
                          <AppText weight="500">{b.categoryName ?? 'Overall'}</AppText>
                          <AppText variant="caption" tabular tone={over ? 'error' : 'secondary'}>
                            {over ? 'Over budget: ' : ''}
                            {formatCurrency(b.spent, settings.currency)} / {formatCurrency(b.amount, settings.currency)}
                          </AppText>
                        </View>
                        <ProgressBar
                          ratio={b.amount > 0 ? b.spent / b.amount : 0}
                          color={b.categoryColor}
                        />
                      </View>
                    </View>
                  );
                })}
              </Card>
            </Group>
          ) : null}

          <Group title="Recent" action="See All" onAction={() => router.push('/(tabs)/transactions')}>
            <Card padded={false}>
              {recent.length === 0 ? (
                <EmptyState
                  icon="tray-arrow-down"
                  title="No expenses yet"
                  text="Your latest spending will show up here."
                  action={{ label: 'Add expense', onPress: addExpense }}
                />
              ) : (
                recent.map((r, i) => (
                  <View key={r.id}>
                    {i > 0 ? <Separator inset={ROW_TEXT_INSET} /> : null}
                    <ExpenseRow
                      item={r}
                      currency={settings.currency}
                      onPress={() => router.push(`/modal/add-expense?id=${r.id}`)}
                      showDate
                    />
                  </View>
                ))
              )}
            </Card>
          </Group>
        </Reveal>
      )}
    </Screen>
  );
}

function Group({
  title,
  action,
  onAction,
  children,
}: {
  title: string;
  action: string;
  onAction: () => void;
  children: ReactNode;
}) {
  return (
    <View>
      <View style={styles.groupHeader}>
        <AppText variant="heading" accessibilityRole="header" style={styles.groupTitle}>{title}</AppText>
        <Pressable
          onPress={onAction}
          accessibilityRole="button"
          accessibilityLabel={`${action}, ${title}`}
          style={({ pressed }) => [styles.groupAction, pressed && styles.pressed]}
        >
          <AppText weight="500" tone="accent">{action}</AppText>
        </Pressable>
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: spacing.sm, gap: spacing.md },
  hero: { padding: spacing.md, gap: spacing.xs },
  deltaRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.micro },

  groupHeader: { flexDirection: 'row', alignItems: 'center' },
  groupTitle: { flex: 1 },
  groupAction: { minHeight: size.touch, minWidth: size.touch, justifyContent: 'center', alignItems: 'flex-end' },
  pressed: { opacity: 0.6 },

  budgetItem: { padding: spacing.sm, gap: spacing.xs },
  budgetTop: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    columnGap: spacing.xs,
  },
});
