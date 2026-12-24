import { Pressable, StyleSheet, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useAppTheme } from '@/theme';
import { radius, spacing } from '@/theme/tokens';
import { AppText } from './Text';
import type { IconName } from './icons';

/** Small uppercase label above a group or field. */
export function Eyebrow({ children, style }: { children: string; style?: StyleProp<TextStyle> }) {
  return (
    <AppText variant="footnote" tone="secondary" style={[styles.eyebrow, style]}>
      {children.toUpperCase()}
    </AppText>
  );
}

/** Hairline between rows, optionally inset to line up with the row text. */
export function Separator({ inset, style }: { inset?: number; style?: StyleProp<ViewStyle> }) {
  const p = useAppTheme().ios.palette;
  return <View style={[styles.separator, { marginLeft: inset, backgroundColor: p.separator }, style]} />;
}

export function EmptyState({
  icon,
  iconSize = 28,
  text,
  style,
}: {
  icon: IconName;
  iconSize?: number;
  text: string;
  style?: StyleProp<ViewStyle>;
}) {
  const p = useAppTheme().ios.palette;
  return (
    <View style={[styles.empty, style]}>
      <MaterialCommunityIcons name={icon} size={iconSize} color={p.tertiaryLabel} />
      <AppText variant="subhead" tone="secondary" style={styles.emptyText}>{text}</AppText>
    </View>
  );
}

export const ICON_TILE_SIZE = 29;

/** Rounded square holding an icon. Defaults to the settings-row look. */
export function IconTile({
  icon,
  background,
  color,
  size = ICON_TILE_SIZE,
  iconSize = 17,
}: {
  icon: IconName;
  background: string;
  color?: string;
  size?: number;
  iconSize?: number;
}) {
  const p = useAppTheme().ios.palette;
  return (
    <View style={[styles.tile, { width: size, height: size, backgroundColor: background }]}>
      <MaterialCommunityIcons name={icon} size={iconSize} color={color ?? p.onTint} />
    </View>
  );
}

/** Icon on a pale wash of its own colour, as used in expense rows. */
export function TintedIconTile({ icon, color }: { icon: IconName; color: string }) {
  return <IconTile icon={icon} background={color + '1F'} color={color} size={36} iconSize={19} />;
}

/** `ratio` is clamped to a full bar. */
export function ProgressBar({
  ratio,
  color,
  style,
}: {
  ratio: number;
  color: string;
  style?: StyleProp<ViewStyle>;
}) {
  const p = useAppTheme().ios.palette;
  return (
    <View style={[styles.track, { backgroundColor: p.fill }, style]}>
      <View style={[styles.fill, { width: `${Math.min(ratio, 1) * 100}%`, backgroundColor: color }]} />
    </View>
  );
}

/** Round previous/next button. */
export function StepButton({
  icon,
  size,
  onPress,
  disabled,
}: {
  icon: 'chevron-left' | 'chevron-right';
  size: number;
  onPress: () => void;
  disabled?: boolean;
}) {
  const p = useAppTheme().ios.palette;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={8}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.centered,
        { width: size, height: size, borderRadius: size / 2, backgroundColor: p.fill },
        pressed && !disabled ? { opacity: 0.6 } : null,
      ]}
    >
      <MaterialCommunityIcons name={icon} size={22} color={disabled ? p.tertiaryLabel : p.tint} />
    </Pressable>
  );
}

/** "Add expense" plus button shown beside a screen title. */
export function AddButton({ onPress }: { onPress: () => void }) {
  const p = useAppTheme().ios.palette;
  return (
    <Pressable
      onPress={onPress}
      hitSlop={10}
      accessibilityLabel="Add expense"
      accessibilityRole="button"
      style={({ pressed }) => [styles.centered, styles.add, pressed && { opacity: 0.5 }]}
    >
      <MaterialCommunityIcons name="plus" size={26} color={p.tint} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  eyebrow: { letterSpacing: 0.5 },
  separator: { height: StyleSheet.hairlineWidth },
  empty: { alignItems: 'center', gap: spacing.sm },
  emptyText: { textAlign: 'center' },
  tile: { borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
  track: { height: 6, borderRadius: 3, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3 },
  centered: { alignItems: 'center', justifyContent: 'center' },
  add: { width: 44, height: 44 },
});
