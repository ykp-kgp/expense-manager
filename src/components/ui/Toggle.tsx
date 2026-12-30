import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useDerivedValue, withTiming } from 'react-native-reanimated';
import { haptic } from '@/lib/haptics';
import { usePalette } from '@/theme';
import { motion, radius, size, spacing } from '@/theme/tokens';
import { easing } from './Motion';

const TRACK_WIDTH = 48;
const TRACK_HEIGHT = 32;
const THUMB = 24;
const INSET = (TRACK_HEIGHT - THUMB) / 2 - size.border;
const TRAVEL = TRACK_WIDTH - THUMB - (TRACK_HEIGHT - THUMB);

/** The visual switch. Place it in a row that handles the press itself. */
export function ToggleMark({ value, disabled }: { value: boolean; disabled?: boolean }) {
  const p = usePalette();
  const offset = useDerivedValue(() =>
    withTiming(value ? TRAVEL : 0, { duration: motion.fast, easing })
  );
  const thumb = useAnimatedStyle(() => ({ transform: [{ translateX: offset.value }] }));
  return (
    <View
      style={[
        styles.track,
        {
          backgroundColor: value ? p.accent : p.fill,
          borderColor: value ? p.accent : p.textTertiary,
          opacity: disabled ? 0.4 : 1,
        },
      ]}
    >
      <Animated.View
        style={[styles.thumb, { backgroundColor: value ? p.onAccent : p.textSecondary }, thumb]}
      />
    </View>
  );
}

/** Standalone switch, for rows whose own tap does something else. */
export function Toggle({
  value,
  onValueChange,
  label,
}: {
  value: boolean;
  onValueChange: (value: boolean) => void;
  label: string;
}) {
  return (
    <Pressable
      onPress={() => {
        haptic('select');
        onValueChange(!value);
      }}
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value }}
      style={styles.target}
    >
      <ToggleMark value={value} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  target: { minWidth: size.touch, minHeight: size.touch, justifyContent: 'center', marginLeft: spacing.xs },
  track: {
    width: TRACK_WIDTH,
    height: TRACK_HEIGHT,
    borderRadius: radius.pill,
    borderWidth: size.border,
    padding: INSET,
  },
  thumb: { width: THUMB, height: THUMB, borderRadius: radius.pill },
});
