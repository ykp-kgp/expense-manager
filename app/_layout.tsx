import 'react-native-gesture-handler';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { ActivityIndicator, AppState, StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AppThemeProvider, useIsDark, usePalette } from '@/theme';
import { typography } from '@/theme/tokens';
import { DbProvider, useDb } from '@/lib/db-context';
import { SettingsProvider } from '@/lib/settings-context';
import { AuthProvider, useAuth } from '@/lib/auth-context';
import { materializeRecurring } from '@/lib/recurring';
import { ensureAndroidChannel } from '@/lib/notifications';
import { DialogHost } from '@/components/DialogHost';
import { PrivacyOverlay } from '@/components/PrivacyOverlay';
import { ErrorState } from '@/components/ui';

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={styles.flex}>
      <SafeAreaProvider>
        <DbProvider>
          <SettingsProvider>
            <AuthProvider>
              <AppThemeProvider>
                <RootGate />
                <DialogHost />
                <PrivacyOverlay />
              </AppThemeProvider>
            </AuthProvider>
          </SettingsProvider>
        </DbProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

function RootGate() {
  const p = usePalette();
  const isDark = useIsDark();
  const { ready: dbReady, error: dbError, retry: retryDb, bump } = useDb();
  const { isReady, pinSet, unlocked } = useAuth();
  const router = useRouter();
  const segments = useSegments();

  // Log due recurring expenses on launch and on every return to the foreground,
  // which also catches day/month rollovers while the app was backgrounded.
  useEffect(() => {
    if (!dbReady) return;
    const materialize = () =>
      materializeRecurring()
        .then((n) => {
          if (n > 0) bump();
        })
        .catch(() => undefined);
    ensureAndroidChannel().catch(() => undefined);
    materialize();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') materialize();
    });
    return () => sub.remove();
  }, [dbReady, bump]);

  useEffect(() => {
    if (!dbReady || !isReady) return;
    const [group, screen] = segments as readonly string[];
    const authScreen = !pinSet ? 'onboarding' : !unlocked ? 'lock' : null;
    if (authScreen) {
      if (group !== '(auth)' || screen !== authScreen) router.replace(`/(auth)/${authScreen}`);
    } else if (group === '(auth)') {
      router.replace('/(tabs)');
    }
  }, [dbReady, isReady, pinSet, unlocked, segments, router]);

  if (!dbReady || !isReady) {
    return (
      <View style={[styles.flex, styles.center, { backgroundColor: p.background }]}>
        {dbError ? (
          <ErrorState
            title="Could not open your expenses"
            text="The database on this device did not open."
            onRetry={retryDb}
          />
        ) : (
          <ActivityIndicator size="large" color={p.accentText} accessibilityLabel="Loading" />
        )}
      </View>
    );
  }

  return (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerShown: false,
          headerStyle: { backgroundColor: p.background },
          headerShadowVisible: false,
          headerTintColor: p.text,
          headerTitleStyle: {
            color: p.text,
            fontSize: typography.heading.fontSize,
            fontWeight: typography.heading.fontWeight,
          },
          contentStyle: { backgroundColor: p.background },
          animation: 'fade_from_bottom',
        }}
      >
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="(auth)" />
        <Stack.Screen
          name="modal/add-expense"
          options={{ presentation: 'modal', headerShown: true, title: 'Add Expense' }}
        />
        <Stack.Screen
          name="settings/budgets"
          options={{ headerShown: true, title: 'Budgets' }}
        />
        <Stack.Screen
          name="settings/recurring"
          options={{ headerShown: true, title: 'Recurring Expenses' }}
        />
        <Stack.Screen
          name="settings/recurring-edit"
          options={{ headerShown: true, title: 'Recurring' }}
        />
        <Stack.Screen
          name="settings/backup"
          options={{ headerShown: true, title: 'Backup & Restore' }}
        />
        <Stack.Screen
          name="settings/categories"
          options={{ headerShown: true, title: 'Categories' }}
        />
        <Stack.Screen
          name="settings/about"
          options={{ headerShown: true, title: 'About & Privacy' }}
        />
      </Stack>
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center' },
});
