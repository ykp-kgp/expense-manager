import { Fragment, isValidElement, type ReactNode } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions } from 'react-native';
import { Dialog, Portal } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { radius, spacing } from '@/theme/tokens';

type Props = {
  visible: boolean;
  onDismiss: () => void;
  title?: string;
  children: ReactNode;
  /** Rendered inside `Dialog.Actions` (e.g. Cancel / Save buttons). */
  actions?: ReactNode;
  /**
   * When true the body is placed in an independently scrollable area. Use for
   * option lists (currency, auto-lock) so a long list never pushes the title
   * or actions off-screen.
   */
  scrollable?: boolean;
  dismissable?: boolean;
};

/**
 * Shared dialog built on react-native-paper's `Dialog`. Paper's `Modal` applies
 * no height ceiling and its `Dialog.Content` does not scroll, so tall content
 * overflows the viewport (clipped title/actions, spilling toward the tab bar).
 * This wrapper bounds the dialog to the available safe-area height on any
 * device size (no hardcoded dimensions) and optionally scrolls its body, while
 * leaving all theming, backdrop dimming and dismiss behaviour to Paper.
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
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  // Cap the dialog to the space between the safe-area insets so it stays fully
  // on screen and clear of the status bar and navigation bar.
  const maxHeight = Math.max(240, (height - insets.top - insets.bottom) * 0.85);

  // Paper's `Dialog.Actions` clones each child to inject `compact`/`uppercase`.
  // If callers pass a single <>…</> fragment it would clone the Fragment itself
  // ("Invalid prop `compact` supplied to React.Fragment"), so unwrap it into its
  // children first.
  const actionNodes =
    isValidElement(actions) && actions.type === Fragment
      ? (actions.props as { children?: ReactNode }).children
      : actions;

  return (
    <Portal>
      <Dialog
        visible={visible}
        onDismiss={onDismiss}
        dismissable={dismissable}
        style={[styles.dialog, { maxHeight }]}
      >
        {title ? <Dialog.Title>{title}</Dialog.Title> : null}
        {scrollable ? (
          <Dialog.ScrollArea style={styles.scrollArea}>
            <ScrollView
              contentContainerStyle={styles.scrollContent}
              keyboardShouldPersistTaps="handled"
            >
              {children}
            </ScrollView>
          </Dialog.ScrollArea>
        ) : (
          <Dialog.Content>{children}</Dialog.Content>
        )}
        {actions ? <Dialog.Actions>{actionNodes}</Dialog.Actions> : null}
      </Dialog>
    </Portal>
  );
}

const styles = StyleSheet.create({
  // maxWidth keeps the dialog from stretching edge-to-edge on tablets/large
  // screens; Paper centres it horizontally via its own margins.
  dialog: { borderRadius: radius.xl, alignSelf: 'center', maxWidth: 480 },
  scrollArea: { paddingHorizontal: 0 },
  scrollContent: { paddingHorizontal: spacing.xl, paddingVertical: spacing.xs },
});
