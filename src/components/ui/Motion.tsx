import type { ReactNode } from 'react';
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  FadeInDown,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { haptic } from '@/lib/haptics';
import { motion } from '@/theme/tokens';

export const easing = Easing.bezier(...motion.easing);

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

type PressableScaleProps = Omit<PressableProps, 'style' | 'children'> & {
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
  /** Tap feedback on press. Off for controls that already fire their own. */
  feedback?: boolean;
};

/** Pressable that shrinks slightly under the finger. For buttons and cards. */
export function PressableScale({
  style,
  feedback = true,
  onPress,
  onPressIn,
  onPressOut,
  ...rest
}: PressableScaleProps) {
  const reduced = useReducedMotion();
  const scale = useSharedValue(1);
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  return (
    <AnimatedPressable
      accessibilityRole="button"
      {...rest}
      onPressIn={(e) => {
        if (!reduced) scale.value = withSpring(motion.pressScale, motion.pressSpring);
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        if (!reduced) scale.value = withSpring(1, motion.pressSpring);
        onPressOut?.(e);
      }}
      onPress={
        onPress
          ? (e) => {
              if (feedback) haptic('press');
              onPress(e);
            }
          : undefined
      }
      style={[style, animated]}
    />
  );
}

const reveal = FadeInDown.duration(motion.base)
  .easing(easing)
  .withInitialValues({ opacity: 0, transform: [{ translateY: motion.shift }] });

/** Fades content in with a small upward slide. Skipped under reduced motion. */
export function Reveal({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <Animated.View entering={reveal} style={style}>
      {children}
    </Animated.View>
  );
}
