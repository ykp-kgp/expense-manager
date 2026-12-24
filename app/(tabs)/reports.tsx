import { useCallback, useState } from 'react';
import { View, StyleSheet, Dimensions } from 'react-native';
import { addMonths, format, subMonths } from 'date-fns';
import { PieChart, BarChart } from 'react-native-gifted-charts';
import { useReloadOnFocus } from '@/lib/hooks';
import { useSettings } from '@/lib/settings-context';
import {
  monthTotal,
  totalsByCategoryForMonth,
  totalsForLastNMonths,
  type CategoryTotal,
  type MonthTotal,
} from '@/lib/queries';
import { formatCurrency, monthKey } from '@/lib/format';
import { AppText, EmptyState, Eyebrow, LargeTitle, Screen, Separator, StepButton } from '@/components/ui';
import { useAppTheme } from '@/theme';
import { radius, spacing } from '@/theme/tokens';

const SCREEN_WIDTH = Dimensions.get('window').width;

export default function Reports() {
  const { ios } = useAppTheme();
  const p = ios.palette;
  const { settings } = useSettings();
  const [month, setMonth] = useState<Date>(new Date());
  const [total, setTotal] = useState(0);
  const [byCat, setByCat] = useState<CategoryTotal[]>([]);
  const [last6, setLast6] = useState<MonthTotal[]>([]);

  const load = useCallback(async () => {
    const [t, c, b] = await Promise.all([
      monthTotal(month),
      totalsByCategoryForMonth(month),
      totalsForLastNMonths(6),
    ]);
    setTotal(t);
    setByCat(c.filter((x) => x.total > 0));
    setLast6(b);
  }, [month]);

  useReloadOnFocus(load);

  const pieData = byCat.map((c) => ({ value: c.total, color: c.color, text: '' }));
  const maxBar = Math.max(...last6.map((x) => x.total), 1);
  const barData = last6.map((m) => ({
    value: m.total,
    label: m.month,
    frontColor: p.tint,
    topLabelComponent: () =>
      m.total > 0 ? (
        <AppText variant="caption2" tone="secondary" style={{ marginBottom: 2 }}>
          {Math.round(m.total)}
        </AppText>
      ) : null,
  }));
  const atCurrentMonth = monthKey(month) === monthKey();

  return (
    <Screen scroll padded={false}>
      <LargeTitle title="Insights" />
      <View style={styles.body}>
        {/* Month switcher + total */}
        <View style={[styles.card, { backgroundColor: p.groupedCard }]}>
          <View style={styles.monthRow}>
            <StepButton icon="chevron-left" size={36} onPress={() => setMonth((m) => subMonths(m, 1))} />
            <View style={styles.monthCenter}>
              <AppText variant="subhead" tone="secondary">{format(month, 'MMMM yyyy')}</AppText>
              <AppText variant="title1" weight="700" style={{ marginTop: 2 }}>
                {formatCurrency(total, settings.currency)}
              </AppText>
            </View>
            <StepButton
              icon="chevron-right"
              size={36}
              disabled={atCurrentMonth}
              onPress={() => setMonth((m) => addMonths(m, 1))}
            />
          </View>
        </View>

        {/* By category */}
        <View style={styles.group}>
          <Eyebrow style={styles.groupTitle}>By category</Eyebrow>
          <View style={[styles.card, { backgroundColor: p.groupedCard }]}>
            {pieData.length === 0 ? (
              <EmptyState
                icon="chart-arc"
                text="No expenses this month yet."
                style={{ paddingVertical: spacing.xl }}
              />
            ) : (
              <View style={{ alignItems: 'center' }}>
                <PieChart
                  data={pieData}
                  radius={SCREEN_WIDTH / 4.5}
                  innerRadius={SCREEN_WIDTH / 7}
                  innerCircleColor={p.groupedCard}
                  centerLabelComponent={() => (
                    <View style={{ alignItems: 'center' }}>
                      <AppText variant="caption1" tone="secondary">Total</AppText>
                      <AppText variant="headline">{formatCurrency(total, settings.currency)}</AppText>
                    </View>
                  )}
                />
                <View style={styles.legend}>
                  {byCat.map((c, i) => (
                    <View key={c.categoryId}>
                      <View style={styles.legendRow}>
                        <View style={[styles.dot, { backgroundColor: c.color }]} />
                        <AppText variant="body" style={{ flex: 1 }} numberOfLines={1}>{c.name}</AppText>
                        <AppText variant="body" weight="600">{formatCurrency(c.total, settings.currency)}</AppText>
                      </View>
                      {i < byCat.length - 1 ? <Separator inset={22} /> : null}
                    </View>
                  ))}
                </View>
              </View>
            )}
          </View>
        </View>

        {/* Trend */}
        <View style={styles.group}>
          <Eyebrow style={styles.groupTitle}>Last 6 months</Eyebrow>
          <View style={[styles.card, { backgroundColor: p.groupedCard }]}>
            <BarChart
              data={barData}
              barWidth={26}
              spacing={18}
              barBorderRadius={6}
              yAxisThickness={0}
              xAxisThickness={0}
              noOfSections={4}
              maxValue={Math.ceil(maxBar * 1.1)}
              isAnimated
              disableScroll
              yAxisTextStyle={{ color: p.secondaryLabel, fontSize: 10 }}
              xAxisLabelTextStyle={{ color: p.secondaryLabel, fontSize: 11 }}
            />
          </View>
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: spacing.lg, paddingTop: spacing.md, gap: spacing.xxl },
  card: { borderRadius: radius.lg, padding: spacing.lg },
  monthRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  monthCenter: { alignItems: 'center', flex: 1 },
  group: { gap: spacing.sm },
  groupTitle: { marginLeft: spacing.xs },
  legend: { marginTop: spacing.lg, width: '100%' },
  legendRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: spacing.sm, gap: spacing.md },
  dot: { width: 10, height: 10, borderRadius: 5 },
});
