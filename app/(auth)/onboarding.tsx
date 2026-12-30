import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppMark } from '@/components/AppMark';
import { CurrencyChips } from '@/components/ChipRow';
import { PinKeypad } from '@/components/PinKeypad';
import { PinDots } from '@/components/PinDots';
import { setPin, setBiometricEnabled, isBiometricAvailable, rememberBackupPin } from '@/lib/auth';
import { useAuth } from '@/lib/auth-context';
import { useSettings } from '@/lib/settings-context';
import {
  scheduleDailyReminder,
  ensureNotificationPermission,
  notificationsSupported,
} from '@/lib/notifications';
import { toHHMM } from '@/lib/format';
import { AmbientGlow, AppText, Button, Label, Reveal, Row, Section, Segmented } from '@/components/ui';
import { usePalette } from '@/theme';
import { spacing, typography } from '@/theme/tokens';

type Step = 'welcome' | 'pin' | 'confirm' | 'preferences';

export default function Onboarding() {
  const p = usePalette();
  const { refresh, markUnlocked } = useAuth();
  const { updateMany } = useSettings();
  const [step, setStep] = useState<Step>('welcome');
  const [pin, setPinValue] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [currency, setCurrency] = useState('INR');
  const [enableBiometric, setEnableBiometric] = useState(true);
  const [enableReminder, setEnableReminder] = useState(true);
  const [reminderHour, setReminderHour] = useState(21);
  const [busy, setBusy] = useState(false);

  const handleDigit = (d: string) => {
    setError(null);
    if (step === 'pin') {
      if (pin.length < 6) setPinValue(pin + d);
    } else if (step === 'confirm') {
      if (confirm.length < 6) setConfirm(confirm + d);
    }
  };

  const handleBack = () => {
    if (step === 'pin') setPinValue((v) => v.slice(0, -1));
    if (step === 'confirm') setConfirm((c) => c.slice(0, -1));
  };

  const submitPinStep = () => {
    if (pin.length < 4) {
      setError('PIN must be at least 4 digits.');
      return;
    }
    setStep('confirm');
  };

  const submitConfirmStep = () => {
    if (pin !== confirm) {
      setError('PINs do not match. Try again.');
      setConfirm('');
      return;
    }
    setError(null);
    setStep('preferences');
  };

  const finish = async () => {
    setBusy(true);
    try {
      const time = toHHMM(reminderHour, 0);
      const [, bioAvail] = await Promise.all([setPin(pin), isBiometricAvailable()]);
      const bioOn = enableBiometric && bioAvail;
      await Promise.all([
        updateMany({ currency, biometricEnabled: bioOn, reminderEnabled: enableReminder, reminderTime: time }),
        setBiometricEnabled(bioOn),
      ]);
      // Allow biometric-unlocked Drive backups without re-typing the PIN.
      if (bioOn) await rememberBackupPin(pin);
      await refresh();
      markUnlocked();
      if (enableReminder && notificationsSupported()) {
        void ensureNotificationPermission().then((ok) => {
          if (ok) return scheduleDailyReminder(reminderHour, 0);
        });
      }
    } catch {
      setError('Could not save your PIN. Please try again.');
      setStep('confirm');
      setConfirm('');
    } finally {
      setBusy(false);
    }
  };

  const onPinStep = step === 'pin' || step === 'confirm';
  const entered = step === 'pin' ? pin.length : confirm.length;

  return (
    <SafeAreaView style={[styles.flex, { backgroundColor: p.background }]}>
      <AmbientGlow />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {step === 'welcome' ? (
          <Reveal key="welcome" style={styles.welcome}>
            <AppMark />
            <AppText variant="display" center accessibilityRole="header">
              Welcome
            </AppText>
            <AppText tone="secondary" center>
              Track your spending privately. Everything stays on your device unless you choose to back it up.
            </AppText>
          </Reveal>
        ) : null}

        {onPinStep ? (
          <Reveal key={step} style={styles.pinStep}>
            <AppText variant="display" center accessibilityRole="header">
              {step === 'pin' ? 'Create a Passcode' : 'Confirm Passcode'}
            </AppText>
            <AppText tone="secondary" center>
              You'll use this 4–6 digit passcode to unlock the app.
            </AppText>
            <PinDots length={6} filled={entered} error={!!error} />
            <View style={styles.statusWrap} accessibilityLiveRegion="polite">
              {error ? (
                <AppText tone="error" center>
                  {error}
                </AppText>
              ) : null}
            </View>
            <PinKeypad onDigit={handleDigit} onBackspace={handleBack} />
          </Reveal>
        ) : null}

        {step === 'preferences' ? (
          <Reveal key="preferences" style={styles.prefs}>
            <AppText variant="display" center accessibilityRole="header">
              Preferences
            </AppText>
            <View style={styles.field}>
              <Label style={styles.inset}>Currency</Label>
              <CurrencyChips value={currency} onChange={setCurrency} />
            </View>

            <Section style={styles.inset}>
              <Row
                title="Biometric unlock"
                icon="fingerprint"
                toggle={{ value: enableBiometric, onValueChange: setEnableBiometric }}
              />
              <Row
                title="Daily reminder to log expenses"
                icon="bell-outline"
                toggle={{ value: enableReminder, onValueChange: setEnableReminder }}
              />
            </Section>

            {enableReminder ? (
              <View style={[styles.field, styles.inset]}>
                <Label>Reminder time</Label>
                <Segmented
                  options={[
                    { value: '9', label: '9 AM' },
                    { value: '13', label: '1 PM' },
                    { value: '18', label: '6 PM' },
                    { value: '21', label: '9 PM' },
                  ]}
                  value={String(reminderHour)}
                  onChange={(v) => setReminderHour(parseInt(v, 10))}
                />
              </View>
            ) : null}
          </Reveal>
        ) : null}
      </ScrollView>

      <View style={styles.footer}>
        {onPinStep ? (
          <Button
            label="Continue"
            onPress={step === 'pin' ? submitPinStep : submitConfirmStep}
            disabled={entered < 4}
          />
        ) : (
          <Button
            label={step === 'welcome' ? 'Get Started' : 'Finish'}
            onPress={step === 'welcome' ? () => setStep('pin') : finish}
            loading={busy}
          />
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { flexGrow: 1, paddingVertical: spacing.md },
  welcome: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  pinStep: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
  },
  // Reserves one line so the keypad doesn't jump when a message appears.
  statusWrap: { minHeight: typography.body.lineHeight, justifyContent: 'center' },
  prefs: { gap: spacing.md },
  field: { gap: spacing.xs },
  inset: { marginHorizontal: spacing.sm },
  footer: { padding: spacing.sm },
});
