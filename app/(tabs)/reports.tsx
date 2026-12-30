import { useCallback, useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { addMonths, format, subMonths } from 'date-fns';
import { PieChart, BarChart } from 'react-native-gifted-charts';
import { useReducedMotion } from 'react-native-reanimated';
import { useLoadState } from '@/lib/hooks';
import { useSettings } from '@/lib/settings-context';
import {
  monthTotal,
  totalsByCategoryForMonth,
  totalsForLastNMonths,
  type CategoryTotal,
  type MonthTotal,
} from '@/lib/queries';
import { formatCurrency, monthKey } from '@/lib/format';
import { MonthStepper } from '@/components/MonthStepper';
import {
  AppText,
  Card,
  EmptyState,
  ErrorState,
  LargeTitle,
  Reveal,
  Screen,
  Separator,
  Skeleton,
  SkeletonRows,
} from '@/components/ui';
import { useIsDark, usePalette } from '@/theme';
import { categoryColor } from '@/theme/color';
import { motion, radius, size, spacing, typography } from '@/theme/tokens';

const MONTHS = 6;
const BAR_WIDTH = 24;

/** Short form for chart labels, where a full amount would not fit. */
function compact(n: number): string {
  if (n >= 1_000_000) return `${+(n / 1_000_000).toFixed(1)}M`;
  if (n >= 10_000) return `${+(n / 1_000).toFixed(1)}k`;
  return String(Math.round(n));
}

export default function Reports() {
  const p = usePalette();
  const isDark = useIsDark();
  const reduced = useReducedMotion();
  const { width } = useWindowDimensions();
  const { settings } = useSettings();
  const [month, setMonth] = useState<Date>(new Date());
  const [total, setTotal] = useState(0);
  const [byCat, setByCat] = useState<CategoryTotal[]>([]);
  const [last6, setLast6] = useState<MonthTotal[]>([]);

  const load = useCallback(async () => {
    const [t, c, b] = await Promise.all([
      monthTotal(month),
      totalsByCategoryForMonth(month),
      totalsForLastNMonths(MONTHS),
    ]);
    setTotal(t);
    setByCat(c.filter((x) => x.total > 0));
    setLast6(b);
  }, [month]);

  const { status, retry } = useLoadState(load);

  const atCurrentMonth = monthKey(month) === monthKey();

  // Everything inside the card's border and padding.
  const chartWidth = Math.min(width, size.maxContent) - spacing.sm * 4;
  const pieRadius = Math.round(chartWidth * 0.32);
  const pieData = byCat.map((c) => ({ value: c.total, color: categoryColor(c.color, isDark), text: '' }));

  const hasTrend = last6.some((m) => m.total > 0);
  const maxBar = Math.max(...last6.map((x) => x.total), 1);
  const barGap = Math.max(spacing.xs, (chartWidth - size.touch) / MONTHS - BAR_WIDTH);
  const barData = last6.map((m, i) => ({
    value: m.total,
    label: m.month,
    // The accent marks the current month; earlier ones recede.
    frontColor: i === last6.length - 1 ? p.accentText : p.textTertiary,
    topLabelComponent: () =>
      m.total > 0 ? (
        <AppText variant="caption" tone="secondary" tabular numberOfLines={1} style={styles.barLabel}>
          {compact(m.total)}
        </AppText>
      ) : null,
  }));
  const axisText = {
    color: p.textSecondary,
    fontSize: typography.caption.fontSize,
    fontWeight: typography.caption.fontWeight,
  };

  return (
    <Screen padded={false}>
      <LargeTitle title="Insights" />
      <View style={styles.body}>
        {/* Month switcher + total */}
        <Card>
          <MonthStepper
            atCurrentMonth={atCurrentMonth}
            onPrevious={() => setMonth((m) => subMonths(m, 1))}
            onNext={() => setMonth((m) => addMonths(m, 1))}
          >
            <AppText tone="secondary">{format(month, 'MMMM yyyy')}</AppText>
            {status === 'loading' ? (
              <Skeleton width="64%" height={spacing.lg} />
            ) : (
              <AppText variant="display" tabular numberOfLines={1} adjustsFontSizeToFit>
                {status === 'ready' ? formatCurrency(total, settings.currency) : '—'}
              </AppText>
            )}
          </MonthStepper>
        </Card>

        {status === 'loading' ? (
          <SkeletonRows count={6} />
        ) : status === 'error' ? (
          <Card>
            <ErrorState title="Could not load your insights" onRetry={retry} />
          </Card>
        ) : (
          <Reveal style={styles.groups}>
            <View style={styles.group}>
              <AppText variant="heading" accessibilityRole="header">By category</AppText>
              <Card>
                {pieData.length === 0 ? (
                  <EmptyState
                    icon="chart-arc"
                    title="No expenses this month"
                    text="Pick another month, or log an expense to see where it goes."
                  />
                ) : (
                  <View style={styles.pie}>
                    <PieChart
                      data={pieData}
                      radius={pieRadius}
                      innerRadius={Math.round(pieRadius * 0.72)}
                      innerCircleColor={p.surface1}
                      centerLabelComponent={() => (
                        <View style={[styles.pieCenter, { width: pieRadius * 1.2 }]}>
                          <AppText variant="caption" tone="secondary">Total</AppText>
                          <AppText weight="600" tabular numberOfLines={1} adjustsFontSizeToFit>
                            {formatCurrency(total, settings.currency)}
                          </AppText>
                        </View>
                      )}
                    />
                    <View style={styles.legend}>
                      {byCat.map((c, i) => (
                        <View key={c.categoryId}>
                          {i > 0 ? <Separator inset={spacing.md} /> : null}
                          <View style={styles.legendRow}>
                            <View style={[styles.dot, { backgroundColor: pieData[i].color }]} />
                            <AppText style={styles.legendName} numberOfLines={1}>{c.name}</AppText>
                            <AppText weight="600" tabular>{formatCurrency(c.total, settings.currency)}</AppText>
                          </View>
                        </View>
                      ))}
                    </View>
                  </View>
                )}
              </Card>
            </View>

            <View style={styles.group}>
              <AppText variant="heading" accessibilityRole="header">Last 6 months</AppText>
              <Card>
                {hasTrend ? (
                  <View
                    accessible
                    accessibilityLabel={last6
                      .map((m) => `${m.month}: ${formatCurrency(m.total, settings.currency)}`)
                      .join(', ')}
                  >
                    <BarChart
                      data={barData}
                      width={chartWidth - size.touch}
                      barWidth={BAR_WIDTH}
                      spacing={barGap}
                      initialSpacing={barGap / 2}
                      endSpacing={0}
                      barBorderRadius={spacing.xs}
                      yAxisLabelWidth={size.touch}
                      yAxisThickness={0}
                      xAxisThickness={0}
                      rulesColor={p.separator}
                      noOfSections={4}
                      maxValue={Math.ceil(maxBar * 1.2)}
                      formatYLabel={(v) => compact(Number(v))}
                      isAnimated={!reduced}
                      animationDuration={motion.slow}
                      disableScroll
                      yAxisTextStyle={axisText}
                      xAxisLabelTextStyle={[axisText, styles.axisLabel]}
                    />
                  </View>
                ) : (
                  <EmptyState
                    icon="chart-bar"
                    title="No trend yet"
                    text="Monthly totals appear once you log an expense."
                  />
                )}
              </Card>
            </View>
          </Reveal>
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: spacing.sm, gap: spacing.md },
  groups: { gap: spacing.md },
  group: { gap: spacing.xs },
  pie: { alignItems: 'center', gap: spacing.sm },
  pieCenter: { alignItems: 'center' },
  legend: { width: '100%' },
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xs },
  legendName: { flex: 1 },
  dot: { width: spacing.xs, height: spacing.xs, borderRadius: radius.pill },
  barLabel: { width: size.touch, textAlign: 'center' },
  axisLabel: { textAlign: 'center' },
});
