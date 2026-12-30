import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { usePalette } from '@/theme';
import { radius, size, spacing, typography } from '@/theme/tokens';
import { IconButton } from './Button';

/** Search input with a leading magnifier and an inline clear button. */
export function SearchField({
  value,
  onChangeText,
  placeholder = 'Search',
}: {
  value: string;
  onChangeText: (v: string) => void;
  placeholder?: string;
}) {
  const p = usePalette();
  const [focused, setFocused] = useState(false);
  return (
    <View
      style={[styles.wrap, { backgroundColor: p.fill, borderColor: focused ? p.accentText : p.glassBorder }]}
    >
      <MaterialCommunityIcons name="magnify" size={size.icon} color={p.textSecondary} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        placeholder={placeholder}
        accessibilityLabel={placeholder}
        placeholderTextColor={p.textSecondary}
        selectionColor={p.accentText}
        cursorColor={p.accentText}
        style={[styles.input, { color: p.text }]}
        returnKeyType="search"
      />
      {value.length > 0 ? (
        <IconButton
          icon="close-circle"
          label="Clear search"
          color={p.textSecondary}
          onPress={() => onChangeText('')}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: size.touch,
    paddingLeft: spacing.sm,
    borderRadius: radius.control,
    borderWidth: size.border,
  },
  input: {
    flex: 1,
    minHeight: size.touch,
    padding: 0,
    fontSize: typography.body.fontSize,
    letterSpacing: typography.body.letterSpacing,
  },
});
