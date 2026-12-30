import type { ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, {
  SlideInDown,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { usePalette } from '@/theme';
import { motion, radius, size, spacing } from '@/theme/tokens';
import { AppText } from './Text';
import { IconButton } from './Button';
import { easing } from './Motion';

const DISMISS_DISTANCE = 96;
const DISMISS_VELOCITY = 800;

type Props = { visible: boolean; title: string; onClose: () => void; children: ReactNode };

/** Sheet for picking from a list. Closes by drag, scrim, back or the X. */
export function BottomSheet({ visible, title, onClose, children }: Props) {
  return (
    <Modal
      visible={visible}
      transparent
      statusBarTranslucent
      navigationBarTranslucent
      animationType="fade"
      onRequestClose={onClose}
    >
      {/* Gestures need their own root inside a Modal window. */}
      <GestureHandlerRootView style={styles.root}>
        <SheetBody title={title} onClose={onClose}>{children}</SheetBody>
      </GestureHandlerRootView>
    </Modal>
  );
}

function SheetBody({ title, onClose, children }: Omit<Props, 'visible'>) {
  const p = usePalette();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const drag = useSharedValue(0);
  const dragStyle = useAnimatedStyle(() => ({ transform: [{ translateY: drag.value }] }));

  const pan = Gesture.Pan()
    .runOnJS(true)
    .onUpdate((e) => {
      drag.value = Math.max(0, e.translationY);
    })
    .onEnd((e) => {
      if (e.translationY > DISMISS_DISTANCE || e.velocityY > DISMISS_VELOCITY) onClose();
      else drag.value = withTiming(0, { duration: motion.fast, easing });
    });

  return (
    <>
      <Pressable
        style={[StyleSheet.absoluteFill, { backgroundColor: p.scrim }]}
        onPress={onClose}
        accessible={false}
      />
      <Animated.View entering={SlideInDown.duration(motion.slow).easing(easing)} style={styles.slide}>
        <Animated.View
          style={[
            styles.sheet,
            {
              maxHeight: height * 0.8,
              paddingBottom: insets.bottom + spacing.xs,
              backgroundColor: p.elevatedSurface,
              borderColor: p.glassBorder,
            },
            dragStyle,
          ]}
        >
          <GestureDetector gesture={pan}>
            <View collapsable={false}>
              <View style={[styles.grabber, { backgroundColor: p.textTertiary }]} />
              <View style={styles.header}>
                <AppText variant="heading" accessibilityRole="header" style={styles.title}>{title}</AppText>
                <IconButton icon="close" label="Close" color={p.textSecondary} onPress={onClose} />
              </View>
            </View>
          </GestureDetector>
          {children}
        </Animated.View>
      </Animated.View>
    </>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'flex-end' },
  slide: { width: '100%', maxWidth: size.maxContent, alignSelf: 'center' },
  sheet: {
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
    borderWidth: size.border,
    borderBottomWidth: 0,
  },
  grabber: {
    width: spacing.lg,
    height: spacing.micro,
    borderRadius: radius.pill,
    alignSelf: 'center',
    marginTop: spacing.xs,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: spacing.md,
    paddingRight: spacing.xs,
    paddingVertical: spacing.xs,
  },
  title: { flex: 1 },
});
