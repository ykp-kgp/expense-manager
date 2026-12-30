import { Children, cloneElement, isValidElement, type ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { haptic } from '@/lib/haptics';
import { usePalette } from '@/theme';
import { size, spacing } from '@/theme/tokens';
import { AppText } from './Text';
import { Card } from './Card';
import { IconTile, Label, ROW_TEXT_INSET, Separator } from './Primitives';
import { ToggleMark } from './Toggle';
import type { IconName } from './icons';

/** Card of rows split by hairlines, with an optional header and footer. */
export function Section({
  header,
  footer,
  children,
  style,
}: {
  header?: string;
  footer?: string;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const items = Children.toArray(children).filter((c) => isValidElement<{ isLast?: boolean }>(c));
  return (
    <View style={[styles.section, style]}>
      {header ? <Label style={styles.caption}>{header}</Label> : null}
      <Card padded={false}>
        {items.map((child, i) => cloneElement(child, { isLast: i === items.length - 1, key: i }))}
      </Card>
      {footer ? (
        <AppText variant="caption" tone="secondary" style={styles.caption}>{footer}</AppText>
      ) : null}
    </View>
  );
}

type RowProps = {
  title: string;
  subtitle?: string;
  value?: string;
  icon?: IconName;
  /** Tints the icon tile; rows are neutral without it. */
  iconColor?: string;
  onPress?: () => void;
  /** Turns the whole row into a switch. */
  toggle?: { value: boolean; onValueChange: (value: boolean) => void };
  /** Chevron for rows that open something. On by default when pressable. */
  chevron?: boolean;
  disabled?: boolean;
  /** Injected by `Section`. */
  isLast?: boolean;
};

export function Row({
  title,
  subtitle,
  value,
  icon,
  iconColor,
  onPress,
  toggle,
  chevron = !!onPress,
  disabled = false,
  isLast,
}: RowProps) {
  const p = usePalette();
  const press = toggle
    ? () => {
        haptic('select');
        toggle.onValueChange(!toggle.value);
      }
    : onPress;

  return (
    <View>
      <Pressable
        onPress={press}
        disabled={disabled || !press}
        accessibilityRole={toggle ? 'switch' : press ? 'button' : undefined}
        accessibilityState={{ disabled, ...(toggle ? { checked: toggle.value } : null) }}
        style={({ pressed }) => [
          styles.row,
          pressed && { backgroundColor: p.fillPressed },
          disabled && styles.disabled,
        ]}
      >
        {icon ? <IconTile icon={icon} color={iconColor} /> : null}
        <View style={styles.text}>
          <AppText weight="500">{title}</AppText>
          {subtitle ? <AppText variant="caption" tone="secondary">{subtitle}</AppText> : null}
        </View>
        {value ? (
          <AppText tone="secondary" tabular numberOfLines={1} style={styles.value}>{value}</AppText>
        ) : null}
        {toggle ? <ToggleMark value={toggle.value} /> : null}
        {chevron ? (
          <MaterialCommunityIcons name="chevron-right" size={size.icon} color={p.textTertiary} />
        ) : null}
      </Pressable>
      {isLast ? null : <Separator inset={icon ? ROW_TEXT_INSET : spacing.sm} />}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.xs },
  caption: { marginHorizontal: spacing.sm },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: size.touch + spacing.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  disabled: { opacity: 0.4 },
  text: { flex: 1 },
  value: { maxWidth: '40%', textAlign: 'right' },
});
