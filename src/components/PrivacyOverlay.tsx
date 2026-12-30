import { useEffect, useState } from 'react';
import { AppState, StyleSheet, View, type AppStateStatus } from 'react-native';
import Constants from 'expo-constants';
import { AppText } from '@/components/ui';
import { usePalette } from '@/theme';
import { spacing } from '@/theme/tokens';
import { AppMark } from './AppMark';

/**
 * Covers the app with an opaque screen whenever the app is not in the
 * foreground (backgrounded or inactive, e.g. the iOS/Android app switcher or an
 * incoming call), so sensitive financial data isn't exposed in app previews.
 */
export function PrivacyOverlay() {
  const p = usePalette();
  const [obscured, setObscured] = useState(false);

  useEffect(() => {
    const handleChange = (state: AppStateStatus) => {
      setObscured(state !== 'active');
    };
    const subscription = AppState.addEventListener('change', handleChange);
    return () => subscription.remove();
  }, []);

  if (!obscured) return null;

  return (
    <View style={[StyleSheet.absoluteFill, styles.overlay, { backgroundColor: p.background }]}>
      <AppMark />
      <AppText variant="heading">{Constants.expoConfig?.name ?? 'Expense Manager'}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    zIndex: 9999,
    elevation: 9999,
  },
});
