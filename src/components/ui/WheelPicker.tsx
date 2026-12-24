import { useRef } from 'react';
import {
  Animated,
  FlatList,
  StyleSheet,
  Text,
  View,
  type ListRenderItemInfo,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';

type Props = {
  data: string[];
  /** Index to center on first mount (the wheel is otherwise uncontrolled). */
  initialIndex: number;
  onChange: (index: number) => void;
  itemHeight?: number;
  /** Odd number of rows visible; the middle row is the selection. */
  visibleCount?: number;
  width?: number;
  fontSize?: number;
  /** Selected-row text color; neighbours fade toward the surface via opacity. */
  color?: string;
  accessibilityLabel?: string;
};

// Animated.FlatList is loosely typed; alias back to FlatList for prop typing.
const AnimatedFlatList = Animated.FlatList as unknown as typeof FlatList;

/**
 * Samsung-Clock-style scrolling wheel built on a snapping `FlatList`. The
 * centered row shows `color` at full strength; neighbours fade (lower opacity,
 * so they read as muted against any surface) and shrink. Native-driver friendly
 * (opacity + transform only). Uncontrolled: it reports the settled index via
 * `onChange`.
 */
export function WheelPicker({
  data,
  initialIndex,
  onChange,
  itemHeight = 54,
  visibleCount = 5,
  width = 78,
  fontSize = 34,
  color = '#FFFFFF',
  accessibilityLabel,
}: Props) {
  const half = Math.floor(visibleCount / 2);
  const scrollY = useRef(new Animated.Value(initialIndex * itemHeight)).current;
  const lastIndex = useRef(initialIndex);

  const settle = (offsetY: number) => {
    const idx = Math.max(0, Math.min(data.length - 1, Math.round(offsetY / itemHeight)));
    if (idx !== lastIndex.current) {
      lastIndex.current = idx;
      onChange(idx);
    }
  };

  return (
    <View
      style={{ height: itemHeight * visibleCount, width }}
      accessibilityRole="adjustable"
      accessibilityLabel={accessibilityLabel}
    >
      <AnimatedFlatList
        data={data}
        keyExtractor={(_, i) => String(i)}
        showsVerticalScrollIndicator={false}
        snapToInterval={itemHeight}
        decelerationRate="fast"
        bounces={false}
        initialScrollIndex={initialIndex}
        getItemLayout={(_, index) => ({ length: itemHeight, offset: itemHeight * index, index })}
        contentContainerStyle={{ paddingVertical: itemHeight * half }}
        scrollEventThrottle={16}
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], {
          useNativeDriver: true,
        })}
        onMomentumScrollEnd={(e: NativeSyntheticEvent<NativeScrollEvent>) =>
          settle(e.nativeEvent.contentOffset.y)
        }
        onScrollEndDrag={(e: NativeSyntheticEvent<NativeScrollEvent>) =>
          settle(e.nativeEvent.contentOffset.y)
        }
        renderItem={({ item, index }: ListRenderItemInfo<string>) => {
          const inputRange = [
            (index - 2) * itemHeight,
            (index - 1) * itemHeight,
            index * itemHeight,
            (index + 1) * itemHeight,
            (index + 2) * itemHeight,
          ];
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
            <Animated.View
              style={[styles.item, { height: itemHeight, opacity, transform: [{ scale }] }]}
            >
              <Text style={[styles.text, { fontSize, color }]}>{item}</Text>
            </Animated.View>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  item: { alignItems: 'center', justifyContent: 'center' },
  text: { fontWeight: '600', fontVariant: ['tabular-nums'] },
});
