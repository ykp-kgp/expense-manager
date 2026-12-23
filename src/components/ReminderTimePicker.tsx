import { useEffect, useMemo, useState } from 'react';
import { AppState, Modal, Pressable, StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText } from '@/components/ui';
import { WheelPicker } from '@/components/ui/WheelPicker';
import { useAppTheme } from '@/theme';
import { radius, spacing } from '@/theme/tokens';
import { parseHHMM, systemUsesHour12, toHHMM } from '@/lib/format';

const ITEM_H = 52;
const VISIBLE = 5;

const pad2 = (n: number) => String(n).padStart(2, '0');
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
    <Modal visible={visible} animationType="slide" statusBarTranslucent onRequestClose={onCancel}>
      {visible ? <PickerBody initialTime={initialTime} onCancel={onCancel} onSave={onSave} /> : null}
    </Modal>
  );
}

function PickerBody({ initialTime, onCancel, onSave }: Omit<Props, 'visible'>) {
  const insets = useSafeAreaInsets();
  const { ios } = useAppTheme();
  const p = ios.palette;
  const seed = parseHHMM(initialTime);

  const [hour12, setHour12] = useState(systemUsesHour12);
  const [hour, setHour] = useState(seed.hour); // canonical 0..23
  const [minute, setMinute] = useState(seed.minute);

  // Re-detect the clock format when returning to the foreground, so toggling
  // the system's 24-hour setting is reflected without reopening the app.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') setHour12(systemUsesHour12());
    });
    return () => sub.remove();
  }, []);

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
      <StatusBar style={ios.isDark ? 'light' : 'dark'} />
      <View style={styles.header}>
        <AppText variant="title2" weight="700">
          Reminder time
        </AppText>
        <AppText variant="subhead" tone="secondary" style={styles.subtitle}>
          Daily notification to log your expenses
        </AppText>
      </View>

      <View style={[styles.wheels, { height: ITEM_H * VISIBLE }]}>
        {/* single subtle selection band (no stray divider lines) */}
        <View
          pointerEvents="none"
          style={[
            styles.selection,
            { top: ITEM_H * 2, height: ITEM_H, backgroundColor: p.fill },
          ]}
        />
        <WheelPicker
          key={`hour-${hour12}`}
          data={hours}
          initialIndex={hourIndex}
          onChange={onHour}
          itemHeight={ITEM_H}
          visibleCount={VISIBLE}
          color={p.label}
          accessibilityLabel="Hour"
        />
        <AppText variant="largeTitle" weight="600" style={styles.colon}>
          :
        </AppText>
        <WheelPicker
          data={minutes}
          initialIndex={minute}
          onChange={setMinute}
          itemHeight={ITEM_H}
          visibleCount={VISIBLE}
          color={p.label}
          accessibilityLabel="Minute"
        />
        {hour12 ? (
          <WheelPicker
            key={`period-${period}`}
            data={['AM', 'PM']}
            initialIndex={period === 'AM' ? 0 : 1}
            onChange={onPeriod}
            itemHeight={ITEM_H}
            visibleCount={VISIBLE}
            width={66}
            fontSize={22}
            color={p.label}
            accessibilityLabel="AM or PM"
          />
        ) : null}
      </View>

      <View style={styles.spacer} />

      <View style={styles.actions}>
        <Pressable
          style={[styles.btn, { backgroundColor: p.fill }]}
          onPress={onCancel}
          android_ripple={{ color: p.separator }}
          accessibilityRole="button"
        >
          <AppText variant="headline" weight="600">
            Cancel
          </AppText>
        </Pressable>
        <Pressable
          style={[styles.btn, { backgroundColor: p.tint }]}
          onPress={() => onSave(toHHMM(hour, minute))}
          android_ripple={{ color: 'rgba(255,255,255,0.2)' }}
          accessibilityRole="button"
        >
          <AppText variant="headline" weight="700" color={p.onTint}>
            Save
          </AppText>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: { paddingHorizontal: spacing.xl, paddingTop: spacing.xxl, paddingBottom: spacing.xs },
  subtitle: { marginTop: spacing.xs },
  wheels: {
    marginTop: spacing.xxl,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  selection: {
    position: 'absolute',
    left: spacing.xl,
    right: spacing.xl,
    borderRadius: radius.md,
  },
  colon: { marginHorizontal: spacing.xs },
  spacer: { flex: 1 },
  actions: {
    flexDirection: 'row',
    gap: spacing.md,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
  },
  btn: {
    flex: 1,
    minHeight: 50,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
