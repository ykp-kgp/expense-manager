import { View, StyleSheet, Pressable } from 'react-native';
import type { ExpenseWithRefs } from '@/lib/queries';
import { formatCurrency, formatDate } from '@/lib/format';
import { useAppTheme } from '@/theme';
import { spacing } from '@/theme/tokens';
import { AppText, TintedIconTile, type IconName } from '@/components/ui';

export function ExpenseRow({
  item,
  currency,
  onPress,
  onLongPress,
  selected,
  showDate = false,
}: {
  item: ExpenseWithRefs;
  currency: string;
  onPress?: () => void;
  onLongPress?: () => void;
  selected?: boolean;
  showDate?: boolean;
}) {
  const { ios } = useAppTheme();
  const p = ios.palette;
  const color = item.categoryColor ?? p.tint;
  const subtitle =
    [item.note || item.paymentMethodName, showDate ? formatDate(item.date, 'd MMM') : null]
      .filter(Boolean)
      .join('  •  ');

  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      android_ripple={{ color: p.fill }}
      style={({ pressed }) => [
        styles.row,
        selected ? { backgroundColor: p.selection } : null,
        pressed && onPress ? { backgroundColor: p.fill } : null,
      ]}
    >
      <TintedIconTile icon={item.categoryIcon as IconName} color={color} />
      <View style={styles.text}>
        <AppText variant="body" weight="600" numberOfLines={1}>
          {item.categoryName}
        </AppText>
        {subtitle ? (
          <AppText variant="footnote" tone="secondary" numberOfLines={1}>
            {subtitle}
          </AppText>
        ) : null}
      </View>
      <AppText variant="headline" numberOfLines={1}>
        {formatCurrency(item.amount, currency)}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md - 1,
    gap: spacing.md,
    minHeight: 56,
  },
  text: { flex: 1, gap: 1 },
});
