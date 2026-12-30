import { useRef, useState } from 'react';
import {
  Animated,
  FlatList,
  StyleSheet,
  View,
  type AccessibilityActionEvent,
  type ListRenderItemInfo,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { haptic } from '@/lib/haptics';
import { size } from '@/theme/tokens';
import { AppText } from './Text';

type Props = {
  data: string[];
  /** Index to center on first mount (the wheel is otherwise uncontrolled). */
  initialIndex: number;
  onChange: (index: number) => void;
  accessibilityLabel: string;
};

/** Odd number of rows visible; the middle row is the selection. */
export const WHEEL_ROWS = 5;
const ITEM = size.wheelRow;

// Animated.FlatList is loosely typed; alias back to FlatList for prop typing.
const AnimatedFlatList = Animated.FlatList as unknown as typeof FlatList;

/**
 * Clock-style scrolling wheel built on a snapping `FlatList`. The centered row
 * is at full strength; neighbours fade and shrink. Native-driver friendly
 * (opacity + transform only). Uncontrolled: it reports the settled index via
 * `onChange`.
 */
export function WheelPicker({ data, initialIndex, onChange, accessibilityLabel }: Props) {
  const list = useRef<FlatList<string>>(null);
  const scrollY = useRef(new Animated.Value(initialIndex * ITEM)).current;
  const [index, setIndex] = useState(initialIndex);

  const select = (next: number) => {
    const clamped = Math.max(0, Math.min(data.length - 1, next));
    if (clamped === index) return;
    setIndex(clamped);
    haptic('select');
    onChange(clamped);
  };

  const settle = (e: NativeSyntheticEvent<NativeScrollEvent>) =>
    select(Math.round(e.nativeEvent.contentOffset.y / ITEM));

  // Lets TalkBack users step the wheel with volume keys or swipes.
  const onAccessibilityAction = (e: AccessibilityActionEvent) => {
    const next = index + (e.nativeEvent.actionName === 'increment' ? 1 : -1);
    if (next < 0 || next >= data.length) return;
    list.current?.scrollToOffset({ offset: next * ITEM, animated: false });
    select(next);
  };

  return (
    <View
      style={styles.wheel}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ text: data[index] }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={onAccessibilityAction}
    >
      <AnimatedFlatList
        ref={list}
        data={data}
        keyExtractor={(_, i) => String(i)}
        showsVerticalScrollIndicator={false}
        snapToInterval={ITEM}
        decelerationRate="fast"
        bounces={false}
        initialScrollIndex={initialIndex}
        getItemLayout={(_, i) => ({ length: ITEM, offset: ITEM * i, index: i })}
        contentContainerStyle={styles.content}
        scrollEventThrottle={16}
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], {
          useNativeDriver: true,
        })}
        onMomentumScrollEnd={settle}
        onScrollEndDrag={settle}
        renderItem={({ item, index: i }: ListRenderItemInfo<string>) => {
          const inputRange = [-2, -1, 0, 1, 2].map((d) => (i + d) * ITEM);
          const opacity = scrollY.interpolate({
            inputRange,
            outputRange: [0.28, 0.55, 1, 0.55, 0.28],
            extrapolate: 'clamp',
          });
          const scale = scrollY.interpolate({
            inputRange,
            outputRange: [0.66, 0.84, 1, 0.84, 0.66],
            extrapolate: 'clamp',
          });
          return (
            <Animated.View style={[styles.item, { opacity, transform: [{ scale }] }]}>
              {/* Rows have a fixed height, so the digits cannot grow past it. */}
              <AppText variant="display" weight="600" tabular maxFontSizeMultiplier={1.4}>{item}</AppText>
            </Animated.View>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wheel: { height: ITEM * WHEEL_ROWS, width: size.wheelColumn },
  content: { paddingVertical: ITEM * Math.floor(WHEEL_ROWS / 2) },
  item: { height: ITEM, alignItems: 'center', justifyContent: 'center' },
});
