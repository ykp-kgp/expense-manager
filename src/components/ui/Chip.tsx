import type { ReactNode } from 'react';
import { StyleSheet } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { haptic } from '@/lib/haptics';
import { useIsDark, usePalette } from '@/theme';
import { categoryColor } from '@/theme/color';
import { radius, size, spacing } from '@/theme/tokens';
import { AppText } from './Text';
import { PressableScale } from './Motion';
import type { IconName } from './icons';

/**
 * Compact option. Selection fills with the accent rather than the item's own
 * color, so the label stays readable whatever color the category has.
 */
export function Chip({
  label,
  icon,
  iconColor,
  detail,
  selected,
  role = 'radio',
  trailing,
  onPress,
}: {
  label: string;
  icon?: IconName;
  iconColor?: string;
  /** Secondary text after the label. */
  detail?: string;
  selected: boolean;
  /** `button` for chips that open a menu instead of selecting. */
  role?: 'radio' | 'button';
  trailing?: (color: string) => ReactNode;
  onPress: () => void;
}) {
  const p = usePalette();
  const isDark = useIsDark();
  const color = selected ? p.onAccent : p.text;
  const muted = selected ? p.onAccent : p.textSecondary;
  return (
    <PressableScale
      feedback={false}
      onPress={() => {
        haptic('select');
        onPress();
      }}
      accessibilityRole={role}
      accessibilityState={role === 'radio' ? { checked: selected } : { selected }}
      style={[
        styles.chip,
        {
          backgroundColor: selected ? p.accent : p.fill,
          borderColor: selected ? p.accent : p.glassBorder,
        },
      ]}
    >
      {icon ? (
        <MaterialCommunityIcons
          name={icon}
          size={size.icon}
          color={selected || !iconColor ? muted : categoryColor(iconColor, isDark)}
        />
      ) : null}
      <AppText weight="500" color={color} numberOfLines={1} style={styles.label}>{label}</AppText>
      {detail ? <AppText color={muted}>{detail}</AppText> : null}
      {trailing?.(muted)}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: size.touch,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.control,
    borderWidth: size.border,
  },
  label: { flexShrink: 1 },
});
