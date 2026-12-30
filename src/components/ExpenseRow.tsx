import { Pressable, StyleSheet, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { AppText, IconTile, type IconName } from '@/components/ui';
import type { ExpenseWithRefs } from '@/lib/queries';
import { formatCurrency, formatDate } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { usePalette } from '@/theme';
import { radius, size, spacing } from '@/theme/tokens';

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
  const p = usePalette();
  const subtitle =
    [item.note || item.paymentMethodName, showDate ? formatDate(item.date, 'd MMM') : null]
      .filter(Boolean)
      .join('  •  ');

  return (
    <Pressable
      onPress={onPress}
      onLongPress={
        onLongPress
          ? () => {
              haptic('longPress');
              onLongPress();
            }
          : undefined
      }
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      style={({ pressed }) => [
        styles.row,
        selected ? { backgroundColor: p.accentSoft } : null,
        pressed && onPress ? { backgroundColor: p.fillPressed } : null,
      ]}
    >
      {selected ? (
        <View style={[styles.check, { backgroundColor: p.accent }]}>
          <MaterialCommunityIcons name="check" size={size.icon} color={p.onAccent} />
        </View>
      ) : (
        <IconTile icon={item.categoryIcon as IconName} color={item.categoryColor} />
      )}
      <View style={styles.text}>
        <AppText weight="500" numberOfLines={1}>
          {item.categoryName}
        </AppText>
        {subtitle ? (
          <AppText variant="caption" tone="secondary" numberOfLines={1}>
            {subtitle}
          </AppText>
        ) : null}
      </View>
      <AppText weight="600" tabular numberOfLines={1}>
        {formatCurrency(item.amount, currency)}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: size.touch + spacing.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  check: {
    width: size.tile,
    height: size.tile,
    borderRadius: radius.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { flex: 1 },
});
