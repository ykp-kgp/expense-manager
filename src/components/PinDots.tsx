import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { haptic } from '@/lib/haptics';
import { usePalette } from '@/theme';
import { radius, size, spacing } from '@/theme/tokens';

const SHAKE_STEP = 48;

export function PinDots({
  length,
  filled,
  error,
}: {
  length: number;
  filled: number;
  error?: boolean;
}) {
  const p = usePalette();
  const reduced = useReducedMotion();
  const shift = useSharedValue(0);
  const shake = useAnimatedStyle(() => ({ transform: [{ translateX: shift.value }] }));

  useEffect(() => {
    if (!error) return;
    haptic('error');
    if (reduced) return;
    const to = (x: number) => withTiming(x, { duration: SHAKE_STEP });
    shift.value = withSequence(
      to(-spacing.xs), to(spacing.xs), to(-spacing.micro), to(spacing.micro), to(0)
    );
  }, [error, reduced, shift]);

  const activeColor = error ? p.error : p.text;
  return (
    <Animated.View
      accessible
      accessibilityLabel={`${filled} of ${length} digits entered`}
      style={[styles.row, shake]}
    >
      {Array.from({ length }, (_, i) => (
        <View
          key={i}
          style={[
            styles.dot,
            {
              borderColor: i < filled ? activeColor : p.textTertiary,
              backgroundColor: i < filled ? activeColor : 'transparent',
            },
          ]}
        />
      ))}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'center', gap: spacing.sm, marginVertical: spacing.sm },
  dot: { width: spacing.sm, height: spacing.sm, borderRadius: radius.pill, borderWidth: size.border },
});
