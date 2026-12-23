import { useEffect, useMemo, useState } from 'react';
import { AppState, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WheelPicker } from '@/components/ui/WheelPicker';
import { parseHHMM, systemUsesHour12, toHHMM } from '@/lib/format';

const ACCENT = '#0A84FF';
const ITEM_H = 54;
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
 * Samsung-Clock-inspired, full-screen dark time picker with scrolling wheels.
 * Display format follows the device's 12/24-hour preference (re-checked on
 * foreground); storage stays canonical 24-hour "HH:MM".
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
  const seed = parseHHMM(initialTime);

  const [hour12, setHour12] = useState(systemUsesHour12);
  const [hour, setHour] = useState(seed.hour); // canonical 0..23
  const [minute, setMinute] = useState(seed.minute);

  // Re-detect the clock format when returning to the foreground, so toggling
  // Android's 24-hour setting is reflected without reopening the app.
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
    <View style={[styles.root, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      <View style={styles.header}>
        <Text style={styles.title}>Reminder time</Text>
        <Text style={styles.subtitle}>Daily notification to log your expenses</Text>
      </View>

      <View style={styles.wheels}>
        <View pointerEvents="none" style={[styles.centerGuide, { top: ITEM_H * 2, height: ITEM_H }]} />
        <WheelPicker
          key={`hour-${hour12}`}
          data={hours}
          initialIndex={hourIndex}
          onChange={onHour}
          itemHeight={ITEM_H}
          visibleCount={VISIBLE}
          accessibilityLabel="Hour"
        />
        <Text style={styles.colon}>:</Text>
        <WheelPicker
          data={minutes}
          initialIndex={minute}
          onChange={setMinute}
          itemHeight={ITEM_H}
          visibleCount={VISIBLE}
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
            accessibilityLabel="AM or PM"
          />
        ) : null}
      </View>

      <View style={styles.actions}>
        <Pressable style={styles.btn} onPress={onCancel} android_ripple={{ color: '#222' }}>
          <Text style={styles.btnText}>Cancel</Text>
        </Pressable>
        <View style={styles.actionDivider} />
        <Pressable
          style={styles.btn}
          onPress={() => onSave(toHHMM(hour, minute))}
          android_ripple={{ color: '#13344f' }}
        >
          <Text style={[styles.btnText, styles.saveText]}>Save</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000000' },
  header: { paddingHorizontal: 24, paddingTop: 24, paddingBottom: 8, alignItems: 'center' },
  title: { color: '#FFFFFF', fontSize: 20, fontWeight: '700' },
  subtitle: { color: '#8E8E93', fontSize: 13, marginTop: 4 },
  wheels: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  centerGuide: {
    position: 'absolute',
    left: 24,
    right: 24,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: '#2A2A2C',
  },
  colon: { color: '#FFFFFF', fontSize: 34, fontWeight: '600', marginHorizontal: 6 },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#1C1C1E',
  },
  actionDivider: { width: StyleSheet.hairlineWidth, height: '60%', backgroundColor: '#1C1C1E' },
  btn: { flex: 1, paddingVertical: 18, alignItems: 'center', justifyContent: 'center' },
  btnText: { color: '#FFFFFF', fontSize: 17 },
  saveText: { color: ACCENT, fontWeight: '700' },
});
