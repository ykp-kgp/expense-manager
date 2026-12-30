import { StyleSheet, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useIsDark, usePalette } from '@/theme';
import { categoryColor, wash } from '@/theme/color';
import { radius, size, spacing } from '@/theme/tokens';
import { AppText } from './Text';
import { PressableScale } from './Motion';
import type { IconName } from './icons';

/** Small label above a group or field. */
export function Label({ children, style }: { children: string; style?: StyleProp<TextStyle> }) {
  return (
    <AppText variant="caption" tone="secondary" weight="600" style={style}>
      {children}
    </AppText>
  );
}

/** Where row text starts when the row leads with an icon tile. */
export const ROW_TEXT_INSET = spacing.sm + size.tile + spacing.sm;

/** Hairline between rows, optionally inset to line up with the row text. */
export function Separator({ inset, style }: { inset?: number; style?: StyleProp<ViewStyle> }) {
  const p = usePalette();
  return <View style={[styles.separator, { marginLeft: inset, backgroundColor: p.separator }, style]} />;
}

/** Rounded square holding an icon. Neutral unless given a category color. */
export function IconTile({ icon, color }: { icon: IconName; color?: string | null }) {
  const p = usePalette();
  const isDark = useIsDark();
  const tint = color ? categoryColor(color, isDark) : null;
  return (
    <View style={[styles.tile, { backgroundColor: tint ? wash(tint) : p.fill }]}>
      <MaterialCommunityIcons name={icon} size={size.icon} color={tint ?? p.textSecondary} />
    </View>
  );
}

/** Fills up to 100%; anything over the limit turns the bar to the error color. */
export function ProgressBar({
  ratio,
  color,
  style,
}: {
  ratio: number;
  color?: string | null;
  style?: StyleProp<ViewStyle>;
}) {
  const p = usePalette();
  const isDark = useIsDark();
  const over = ratio > 1;
  const fill = over ? p.error : color ? categoryColor(color, isDark) : p.accentText;
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(Math.min(ratio, 1) * 100) }}
      style={[styles.track, { backgroundColor: p.fill }, style]}
    >
      <View style={[styles.bar, { width: `${Math.min(ratio, 1) * 100}%`, backgroundColor: fill }]} />
    </View>
  );
}

/** "Add expense" button shown beside a screen title. */
export function AddButton({ onPress }: { onPress: () => void }) {
  const p = usePalette();
  return (
    <PressableScale
      onPress={onPress}
      accessibilityLabel="Add expense"
      style={[styles.add, { backgroundColor: p.accent }]}
    >
      <MaterialCommunityIcons name="plus" size={size.icon} color={p.onAccent} />
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  separator: { height: StyleSheet.hairlineWidth },
  tile: {
    width: size.tile,
    height: size.tile,
    borderRadius: radius.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  track: { height: spacing.xs, borderRadius: radius.pill, overflow: 'hidden' },
  bar: { height: spacing.xs, borderRadius: radius.pill },
  add: {
    width: size.touch,
    height: size.touch,
    borderRadius: radius.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
