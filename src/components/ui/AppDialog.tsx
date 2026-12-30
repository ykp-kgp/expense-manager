import type { ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { usePalette } from '@/theme';
import { radius, size, spacing } from '@/theme/tokens';
import { AppText } from './Text';
import { Reveal } from './Motion';

type Props = {
  visible: boolean;
  onDismiss: () => void;
  title?: string;
  children?: ReactNode;
  /** Rendered in the bottom action row (e.g. Cancel / Save buttons). */
  actions?: ReactNode;
  dismissable?: boolean;
};

/**
 * Centred dialog that wraps its content and only scrolls once it runs out of
 * room. Built on React Native's `Modal` because Paper's `Dialog` had no height
 * ceiling and left a gap below short content.
 */
export function AppDialog({ visible, onDismiss, title, children, actions, dismissable = true }: Props) {
  const p = usePalette();
  const insets = useSafeAreaInsets();
  const requestDismiss = () => {
    if (dismissable) onDismiss();
  };

  return (
    <Modal
      visible={visible}
      transparent
      statusBarTranslucent
      navigationBarTranslucent
      animationType="fade"
      onRequestClose={requestDismiss}
    >
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <View
          style={[
            styles.stage,
            { paddingTop: insets.top + spacing.md, paddingBottom: insets.bottom + spacing.md },
          ]}
        >
          <Pressable
            style={[StyleSheet.absoluteFill, { backgroundColor: p.scrim }]}
            onPress={requestDismiss}
            accessible={false}
          />
          <Reveal
            style={[styles.card, { backgroundColor: p.elevatedSurface, borderColor: p.glassBorder }]}
          >
            {title ? (
              <AppText variant="heading" accessibilityRole="header">{title}</AppText>
            ) : null}
            {children ? (
              <ScrollView
                style={styles.body}
                contentContainerStyle={styles.bodyContent}
                keyboardShouldPersistTaps="handled"
                bounces={false}
                showsVerticalScrollIndicator={false}
              >
                {children}
              </ScrollView>
            ) : null}
            {actions ? <View style={styles.actions}>{actions}</View> : null}
          </Reveal>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  stage: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.md },
  card: {
    width: '100%',
    maxWidth: size.maxContent,
    flexShrink: 1,
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.sheet,
    borderWidth: size.border,
  },
  body: { flexGrow: 0, flexShrink: 1 },
  bodyContent: { gap: spacing.sm },
  actions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: spacing.xs },
});
