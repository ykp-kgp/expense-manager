import { ActivityIndicator, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { usePalette } from '@/theme';
import { radius, size, spacing, type Palette } from '@/theme/tokens';
import { AppText } from './Text';
import { PressableScale } from './Motion';
import type { IconName } from './icons';

type Variant = 'primary' | 'secondary' | 'ghost' | 'destructive';

const COLORS: Record<Variant, { fill?: keyof Palette; border?: keyof Palette; label: keyof Palette }> = {
  primary: { fill: 'accent', label: 'onAccent' },
  secondary: { fill: 'fill', border: 'glassBorder', label: 'text' },
  ghost: { label: 'accentText' },
  destructive: { fill: 'errorSoft', label: 'error' },
};

export function Button({
  label,
  onPress,
  variant = 'primary',
  icon,
  loading = false,
  disabled = false,
  style,
}: {
  label: string;
  onPress: () => void;
  variant?: Variant;
  icon?: IconName;
  /** Shows a spinner and blocks presses, keeping the label readable. */
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const p = usePalette();
  const { fill, border, label: labelColor } = COLORS[variant];
  const color = p[labelColor];
  const dimmed = disabled && !loading;

  return (
    <PressableScale
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityLabel={label}
      accessibilityState={{ disabled: disabled || loading, busy: loading }}
      style={[
        styles.button,
        {
          backgroundColor: fill ? p[fill] : 'transparent',
          borderColor: border ? p[border] : 'transparent',
        },
        dimmed && styles.dimmed,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={color} />
      ) : icon ? (
        <MaterialCommunityIcons name={icon} size={size.icon} color={color} />
      ) : null}
      <AppText weight="600" color={color} center style={styles.label}>
        {label}
      </AppText>
    </PressableScale>
  );
}

/** Square icon-only control with a full-size touch target. */
export function IconButton({
  icon,
  label,
  onPress,
  color,
  filled = false,
  disabled = false,
  style,
}: {
  icon: IconName;
  /** Read by screen readers; the button shows no text. */
  label: string;
  onPress: () => void;
  color?: string;
  filled?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const p = usePalette();
  return (
    <PressableScale
      onPress={onPress}
      disabled={disabled}
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      style={[styles.icon, filled && { backgroundColor: p.fill }, style]}
    >
      <MaterialCommunityIcons
        name={icon}
        size={size.icon}
        color={disabled ? p.textTertiary : (color ?? p.text)}
      />
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: size.touch,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.card,
    borderWidth: size.border,
  },
  label: { flexShrink: 1 },
  dimmed: { opacity: 0.4 },
  icon: {
    width: size.touch,
    height: size.touch,
    borderRadius: radius.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
