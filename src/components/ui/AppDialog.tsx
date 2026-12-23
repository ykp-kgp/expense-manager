import type { ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText } from './Text';
import { useAppTheme } from '@/theme';
import { radius, spacing } from '@/theme/tokens';

type Props = {
  visible: boolean;
  onDismiss: () => void;
  title?: string;
  children: ReactNode;
  /** Rendered in the bottom action row (e.g. Cancel / Save buttons). */
  actions?: ReactNode;
  /**
   * When true the body is placed in an independently scrollable area with a
   * height cap. Use for long option lists (currency, auto-lock) so they scroll
   * instead of growing the dialog. Short dialogs should leave this off so the
   * card wraps its content exactly.
   */
  scrollable?: boolean;
  dismissable?: boolean;
};

/**
 * Shared, content-driven dialog. Built directly on React Native's `Modal`
 * rather than Paper's `Dialog`, which applied no height ceiling and did not
 * wrap its content (leaving a large empty region below short content with the
 * actions pushed off-screen). This card:
 *  - wraps its content vertically (no forced/full height, no blank gap),
 *  - caps at the safe-area height and only then scrolls,
 *  - uses a responsive width (~88%, max 480) centred over a dimmed scrim,
 *  - is theme-aware (surface/text/controls come from the app palette),
 *  - keeps the keyboard from covering the input or the action buttons.
 */
export function AppDialog({
  visible,
  onDismiss,
  title,
  children,
  actions,
  scrollable = false,
  dismissable = true,
}: Props) {
  const { ios } = useAppTheme();
  const p = ios.palette;
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  const cardWidth = Math.min(480, width - spacing.xl * 2);
  // Never let the card exceed the usable height; it wraps content below this.
  const cardMaxHeight = height - insets.top - insets.bottom - spacing.xxl * 2;
  // Height cap for the scrollable body (leaves room for title + actions).
  const scrollMaxHeight = cardMaxHeight - 140;

  const requestDismiss = () => {
    if (dismissable) onDismiss();
  };

  return (
    <Modal
      visible={visible}
      transparent
      statusBarTranslucent
      animationType="fade"
      onRequestClose={requestDismiss}
    >
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <Pressable style={styles.scrim} onPress={requestDismiss}>
          {/* Inner Pressable claims touches so taps on the card don't dismiss. */}
          <Pressable
            style={[
              styles.card,
              {
                width: cardWidth,
                maxHeight: cardMaxHeight,
                backgroundColor: p.surface,
                shadowColor: '#000',
              },
            ]}
            onPress={() => {}}
          >
            {title ? (
              <AppText variant="title3" weight="700" style={styles.title}>
                {title}
              </AppText>
            ) : null}

            {scrollable ? (
              <ScrollView
                style={{ maxHeight: scrollMaxHeight }}
                keyboardShouldPersistTaps="handled"
                bounces={false}
                showsVerticalScrollIndicator={false}
              >
                {children}
              </ScrollView>
            ) : (
              <View>{children}</View>
            )}

            {actions ? <View style={styles.actions}>{actions}</View> : null}
          </Pressable>
        </Pressable>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scrim: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  card: {
    borderRadius: radius.xl,
    paddingHorizontal: spacing.xxl,
    paddingTop: spacing.xxl,
    paddingBottom: spacing.lg,
    // Subtle lift to separate the card from the scrim (kept minimal).
    shadowOpacity: 0.18,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 8 },
    elevation: 6,
  },
  title: { marginBottom: spacing.md },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.lg,
  },
});
