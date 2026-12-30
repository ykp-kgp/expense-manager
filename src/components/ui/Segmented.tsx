import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useDerivedValue, withTiming } from 'react-native-reanimated';
import { haptic } from '@/lib/haptics';
import { usePalette } from '@/theme';
import { motion, radius, size, spacing } from '@/theme/tokens';
import { AppText } from './Text';
import { easing } from './Motion';

type SegmentOption<T extends string> = { value: T; label: string };

/** Single choice from a few short options, with a sliding selection. */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: SegmentOption<T>[];
  value: T;
  onChange: (v: T) => void;
}) {
  const p = usePalette();
  const [width, setWidth] = useState(0);
  const segment = width / options.length;
  const index = Math.max(0, options.findIndex((o) => o.value === value));
  const offset = useDerivedValue(() =>
    withTiming(index * segment, { duration: motion.fast, easing })
  );
  const indicator = useAnimatedStyle(() => ({ transform: [{ translateX: offset.value }] }));

  return (
    <View style={[styles.track, { backgroundColor: p.fill }]}>
      <View style={styles.inner} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        {width > 0 ? (
          <Animated.View
            style={[
              styles.indicator,
              { width: segment, backgroundColor: p.elevatedSurface, borderColor: p.glassBorder },
              indicator,
            ]}
          />
        ) : null}
        {options.map((opt) => {
          const active = opt.value === value;
          return (
            <Pressable
              key={opt.value}
              onPress={() => {
                if (!active) haptic('select');
                onChange(opt.value);
              }}
              accessibilityRole="radio"
              accessibilityState={{ checked: active }}
              style={styles.segment}
            >
              <AppText
                variant="caption"
                weight={active ? '600' : '500'}
                tone={active ? 'primary' : 'secondary'}
                numberOfLines={1}
              >
                {opt.label}
              </AppText>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // Inner radius + padding equals the outer radius, so the corners nest.
  track: { padding: spacing.micro, borderRadius: radius.card },
  inner: { flexDirection: 'row' },
  indicator: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    borderRadius: radius.control,
    borderWidth: size.border,
  },
  segment: { flex: 1, minHeight: size.touch, alignItems: 'center', justifyContent: 'center' },
});
