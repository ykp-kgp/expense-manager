import { useState, type Ref } from 'react';
import { StyleSheet, TextInput, View, type StyleProp, type TextInputProps, type ViewStyle } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { usePalette } from '@/theme';
import { radius, size, spacing, typography } from '@/theme/tokens';
import { AppText } from './Text';
import { Label } from './Primitives';

type Props = Omit<TextInputProps, 'style'> & {
  label: string;
  error?: string | null;
  /** Fixed text before the value, such as a currency symbol. */
  prefix?: string;
  ref?: Ref<TextInput>;
  style?: StyleProp<ViewStyle>;
};

/** Labelled input with a focus ring and an inline error. */
export function TextField({ label, error, prefix, style, onFocus, onBlur, multiline, ref, ...rest }: Props) {
  const p = usePalette();
  const [focused, setFocused] = useState(false);
  const borderColor = error ? p.error : focused ? p.accentText : p.glassBorder;
  return (
    <View style={[styles.wrap, style]}>
      <Label>{label}</Label>
      <View style={[styles.field, { backgroundColor: focused ? p.surface1 : p.fill, borderColor }]}>
        {prefix ? <AppText tone="secondary">{prefix}</AppText> : null}
        <TextInput
          {...rest}
          ref={ref}
          multiline={multiline}
          accessibilityLabel={label}
          placeholderTextColor={p.textSecondary}
          selectionColor={p.accentText}
          cursorColor={p.accentText}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          style={[styles.input, multiline && styles.multiline, { color: p.text }]}
        />
      </View>
      <FieldError message={error} />
    </View>
  );
}

/** Inline validation message, announced when it appears. */
export function FieldError({ message, center }: { message?: string | null; center?: boolean }) {
  const p = usePalette();
  if (!message) return null;
  return (
    <View accessibilityLiveRegion="polite" style={[styles.error, center && styles.center]}>
      <MaterialCommunityIcons name="alert-circle-outline" size={size.iconSm} color={p.error} />
      <AppText variant="caption" tone="error" style={styles.errorText}>{message}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.xs },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: size.touch,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.control,
    borderWidth: size.border,
  },
  // No lineHeight: Android clips single-line inputs that set one.
  input: {
    flex: 1,
    minHeight: size.touch,
    padding: 0,
    fontSize: typography.body.fontSize,
    letterSpacing: typography.body.letterSpacing,
  },
  multiline: { paddingVertical: spacing.sm, textAlignVertical: 'top' },
  error: { flexDirection: 'row', alignItems: 'center', gap: spacing.micro },
  center: { justifyContent: 'center' },
  errorText: { flexShrink: 1 },
});
