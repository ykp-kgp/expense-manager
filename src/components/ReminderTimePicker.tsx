import { useMemo, useState } from 'react';
import { Modal, StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText, Button, WHEEL_ROWS, WheelPicker } from '@/components/ui';
import { useIsDark, usePalette } from '@/theme';
import { radius, size, spacing } from '@/theme/tokens';
import { pad2, parseHHMM, toHHMM } from '@/lib/format';
import { useHour12 } from '@/lib/hooks';

const to12 = (h24: number) => ({ h12: ((h24 + 11) % 12) + 1, period: (h24 < 12 ? 'AM' : 'PM') as 'AM' | 'PM' });
// 12:00 AM -> 0, 12:00 PM -> 12, 1 PM -> 13, 11:59 PM -> 23
const from12 = (h12: number, period: 'AM' | 'PM') => (period === 'AM' ? h12 % 12 : (h12 % 12) + 12);

type Props = {
  visible: boolean;
  /** Current reminder time as canonical 24-hour "HH:MM". */
  initialTime: string;
  onCancel: () => void;
  onSave: (hhmm: string) => void;
};

/**
 * Clock-style time picker with scrolling wheels. Theme-aware (follows the app's
 * light/dark/system appearance). Display format follows the device's 12/24-hour
 * preference (re-checked on foreground); storage stays canonical 24-hour "HH:MM".
 */
export function ReminderTimePicker({ visible, initialTime, onCancel, onSave }: Props) {
  return (
    <Modal visible={visible} animationType="slide" statusBarTranslucent navigationBarTranslucent onRequestClose={onCancel}>
      {visible ? <PickerBody initialTime={initialTime} onCancel={onCancel} onSave={onSave} /> : null}
    </Modal>
  );
}

function PickerBody({ initialTime, onCancel, onSave }: Omit<Props, 'visible'>) {
  const insets = useSafeAreaInsets();
  const p = usePalette();
  const isDark = useIsDark();
  const seed = parseHHMM(initialTime);

  const hour12 = useHour12();
  const [hour, setHour] = useState(seed.hour); // canonical 0..23
  const [minute, setMinute] = useState(seed.minute);

  const { h12, period } = to12(hour);

  const hours = useMemo(
    () =>
      hour12
        ? Array.from({ length: 12 }, (_, i) => String(i + 1))
        : Array.from({ length: 24 }, (_, i) => pad2(i)),
    [hour12]
  );
  const minutes = useMemo(() => Array.from({ length: 60 }, (_, i) => pad2(i)), []);

  const hourIndex = hour12 ? h12 - 1 : hour;

  const onHour = (idx: number) => setHour(hour12 ? from12(idx + 1, period) : idx);
  const onPeriod = (idx: number) => setHour(from12(h12, idx === 0 ? 'AM' : 'PM'));

  return (
    <View
      style={[
        styles.root,
        { backgroundColor: p.background, paddingTop: insets.top, paddingBottom: insets.bottom },
      ]}
    >
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <View style={styles.content}>
        <View>
          <AppText variant="display" accessibilityRole="header">Reminder time</AppText>
          <AppText tone="secondary">Daily notification to log your expenses</AppText>
        </View>

        <View style={styles.wheels}>
          <View pointerEvents="none" style={[styles.selection, { backgroundColor: p.fill }]} />
          <WheelPicker
            key={`hour-${hour12}`}
            data={hours}
            initialIndex={hourIndex}
            onChange={onHour}
            accessibilityLabel="Hour"
          />
          <AppText variant="display" weight="600">:</AppText>
          <WheelPicker
            data={minutes}
            initialIndex={minute}
            onChange={setMinute}
            accessibilityLabel="Minute"
          />
          {hour12 ? (
            <WheelPicker
              key={`period-${period}`}
              data={['AM', 'PM']}
              initialIndex={period === 'AM' ? 0 : 1}
              onChange={onPeriod}
              accessibilityLabel="AM or PM"
            />
          ) : null}
        </View>
      </View>

      <View style={styles.actions}>
        <Button variant="secondary" label="Cancel" onPress={onCancel} style={styles.action} />
        <Button label="Save" onPress={() => onSave(toHHMM(hour, minute))} style={styles.action} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { flex: 1, gap: spacing.lg, paddingHorizontal: spacing.sm, paddingTop: spacing.md },
  wheels: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: size.wheelRow * WHEEL_ROWS,
  },
  selection: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: size.wheelRow * Math.floor(WHEEL_ROWS / 2),
    height: size.wheelRow,
    borderRadius: radius.control,
  },
  actions: { flexDirection: 'row', gap: spacing.xs, padding: spacing.sm },
  action: { flex: 1 },
});
