import { useState } from 'react';
import { Platform, Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import { parseISO } from 'date-fns';
import { AppText } from '@/components/ui';
import { formatDate, toISODate } from '@/lib/format';
import { useAppTheme } from '@/theme';
import { radius, spacing } from '@/theme/tokens';

/** Row showing a "yyyy-MM-dd" date that opens the native date picker. */
export function DateField({
  label,
  value,
  onChange,
  maximumDate,
  style,
}: {
  label: string;
  value: string;
  onChange: (iso: string) => void;
  maximumDate?: Date;
  style?: StyleProp<ViewStyle>;
}) {
  const p = useAppTheme().ios.palette;
  const [open, setOpen] = useState(false);
  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        style={[styles.row, { backgroundColor: p.groupedCard }, style]}
      >
        <MaterialCommunityIcons name="calendar" size={20} color={p.tint} />
        <AppText variant="body" style={{ flex: 1 }}>{label}</AppText>
        <AppText variant="body" tone="secondary">{formatDate(value)}</AppText>
      </Pressable>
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
    </>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    minHeight: 50,
    borderRadius: radius.md,
  },
});
