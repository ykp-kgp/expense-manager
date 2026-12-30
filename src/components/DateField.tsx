import { useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import { parseISO } from 'date-fns';
import { AppText, Label, PressableScale } from '@/components/ui';
import { formatDate, toISODate } from '@/lib/format';
import { usePalette } from '@/theme';
import { radius, size, spacing } from '@/theme/tokens';

/** Field showing a "yyyy-MM-dd" date that opens the native date picker. */
export function DateField({
  label,
  value,
  onChange,
  maximumDate,
}: {
  label: string;
  value: string;
  onChange: (iso: string) => void;
  maximumDate?: Date;
}) {
  const p = usePalette();
  const [open, setOpen] = useState(false);
  return (
    <View style={styles.wrap}>
      <Label>{label}</Label>
      <PressableScale
        onPress={() => setOpen(true)}
        accessibilityLabel={`${label}, ${formatDate(value)}`}
        accessibilityHint="Opens the date picker"
        style={[styles.field, { backgroundColor: p.fill, borderColor: p.glassBorder }]}
      >
        <AppText tabular style={styles.value}>{formatDate(value)}</AppText>
        <MaterialCommunityIcons name="calendar" size={size.icon} color={p.textSecondary} />
      </PressableScale>
      {open ? (
        <DateTimePicker
          value={parseISO(value)}
          mode="date"
          maximumDate={maximumDate}
          onChange={(_, d) => {
            setOpen(Platform.OS === 'ios');
            if (d) onChange(toISODate(d));
          }}
        />
      ) : null}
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
  value: { flex: 1 },
});
