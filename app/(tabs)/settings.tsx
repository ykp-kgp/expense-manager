import { useState } from 'react';
import { StyleSheet, View, Alert } from 'react-native';
import { Switch } from 'react-native-paper';
import { useRouter } from 'expo-router';
import { useSettings, type ThemePref } from '@/lib/settings-context';
import {
  CURRENCY_SYMBOLS,
  parseHHMM,
  formatTimeLabel,
  errorMessage,
  plural,
} from '@/lib/format';
import {
  cancelDailyReminder,
  scheduleDailyReminder,
  ensureNotificationPermission,
} from '@/lib/notifications';
import { setBiometricEnabled, isBiometricAvailable } from '@/lib/auth';
import { useAuth } from '@/lib/auth-context';
import { useHour12 } from '@/lib/hooks';
import { exportExpensesCsv, exportExpensesJson, shareFile } from '@/lib/export';
import { Screen, Section, Row, LargeTitle, Segmented } from '@/components/ui';
import { ChangePinDialog } from '@/components/ChangePinDialog';
import { OptionDialog } from '@/components/OptionDialog';
import { ReminderTimePicker } from '@/components/ReminderTimePicker';
import { useAppTheme } from '@/theme';
import { spacing } from '@/theme/tokens';

const CURRENCY_OPTIONS = Object.entries(CURRENCY_SYMBOLS).map(([code, symbol]) => ({
  value: code,
  label: `${code} (${symbol})`,
}));
const AUTO_LOCK_OPTIONS = [1, 2, 5, 15, 60].map((m) => ({ value: String(m), label: plural(m, 'minute') }));

export default function Settings() {
  const { ios } = useAppTheme();
  const p = ios.palette;
  const router = useRouter();
  const { settings, update } = useSettings();
  const { lock } = useAuth();
  const [currencyOpen, setCurrencyOpen] = useState(false);
  const [reminderOpen, setReminderOpen] = useState(false);
  const [pinOpen, setPinOpen] = useState(false);
  const [autoLockOpen, setAutoLockOpen] = useState(false);

  // Presentation follows the device's clock format; storage is always 24h.
  const hour12 = useHour12();
  const reminder = parseHHMM(settings.reminderTime);
  const reminderLabel = formatTimeLabel(reminder.hour, reminder.minute, hour12);

  const toggleReminder = async (enabled: boolean) => {
    if (enabled) {
      const ok = await ensureNotificationPermission();
      if (!ok) {
        Alert.alert('Permission denied', 'Enable notifications in system settings.');
        return;
      }
      await scheduleDailyReminder(reminder.hour, reminder.minute);
    } else {
      await cancelDailyReminder();
    }
    await update('reminderEnabled', enabled);
  };

  const toggleBiometric = async (enabled: boolean) => {
    if (enabled) {
      const ok = await isBiometricAvailable();
      if (!ok) {
        Alert.alert(
          'Biometrics unavailable',
          'Set up fingerprint or face unlock in your device settings first.'
        );
        return;
      }
    }
    await setBiometricEnabled(enabled);
    await update('biometricEnabled', enabled);
  };

  const saveReminderTime = async (hhmm: string) => {
    await update('reminderTime', hhmm);
    if (settings.reminderEnabled) {
      const { hour, minute } = parseHHMM(hhmm);
      await scheduleDailyReminder(hour, minute);
    }
    setReminderOpen(false);
  };

  const runExport = async (create: () => Promise<string>, mime: string) => {
    try {
      await shareFile(await create(), mime);
    } catch (e) {
      Alert.alert('Export failed', errorMessage(e));
    }
  };

  const iosSwitch = (value: boolean, onValueChange: (v: boolean) => void) => (
    <Switch value={value} onValueChange={onValueChange} color={p.toggleOn} />
  );

  return (
    <Screen scroll padded={false}>
      <LargeTitle title="Settings" />
      <View style={styles.body}>
        <Section header="Appearance">
          <View style={styles.segmentRow}>
            <Segmented
              options={[
                { value: 'light', label: 'Light' },
                { value: 'system', label: 'System' },
                { value: 'dark', label: 'Dark' },
              ]}
              value={settings.theme}
              onChange={(v) => update('theme', v as ThemePref)}
            />
          </View>
          <Row
            title="Currency"
            value={settings.currency}
            icon="currency-usd"
            iconBackground={p.toggleOn}
            accessory="chevron"
            onPress={() => setCurrencyOpen(true)}
          />
        </Section>

        <Section header="Security">
          <Row
            title="Biometric unlock"
            icon="fingerprint"
            iconBackground={p.tint}
            accessory={iosSwitch(settings.biometricEnabled, toggleBiometric)}
          />
          <Row
            title="Change PIN"
            icon="lock-reset"
            iconBackground="#8E8E93"
            accessory="chevron"
            onPress={() => setPinOpen(true)}
          />
          <Row
            title="Auto-lock"
            value={`${settings.autoLockMinutes} min`}
            icon="timer-outline"
            iconBackground="#FF9500"
            accessory="chevron"
            onPress={() => setAutoLockOpen(true)}
          />
          <Row title="Lock now" icon="lock" iconBackground="#FF3B30" onPress={lock} />
        </Section>

        <Section header="Reminders">
          <Row
            title="Daily reminder"
            subtitle={settings.reminderEnabled ? `Every day at ${reminderLabel}` : 'Off'}
            icon="bell-outline"
            iconBackground="#FF3B30"
            accessory={iosSwitch(settings.reminderEnabled, toggleReminder)}
          />
          <Row
            title="Reminder time"
            value={reminderLabel}
            icon="clock-outline"
            iconBackground="#5856D6"
            accessory="chevron"
            onPress={() => setReminderOpen(true)}
            disabled={!settings.reminderEnabled}
          />
        </Section>

        <Section header="Money">
          <Row
            title="Budgets"
            icon="chart-donut"
            iconBackground={p.toggleOn}
            accessory="chevron"
            onPress={() => router.push('/settings/budgets')}
          />
          <Row
            title="Recurring expenses"
            icon="repeat"
            iconBackground="#5856D6"
            accessory="chevron"
            onPress={() => router.push('/settings/recurring')}
          />
          <Row
            title="Categories"
            icon="tag-multiple-outline"
            iconBackground="#FF9500"
            accessory="chevron"
            onPress={() => router.push('/settings/categories')}
          />
        </Section>

        <Section header="Data" footer="Back up an encrypted copy to your own Google Drive. Your data never leaves your control.">
          <Row
            title="Export to CSV"
            icon="file-delimited-outline"
            iconBackground="#34C759"
            accessory="chevron"
            onPress={() => runExport(exportExpensesCsv, 'text/csv')}
          />
          <Row
            title="Export to JSON"
            icon="code-json"
            iconBackground="#8E8E93"
            accessory="chevron"
            onPress={() => runExport(exportExpensesJson, 'application/json')}
          />
          <Row
            title="Backup & Restore"
            icon="cloud-outline"
            iconBackground={p.tint}
            accessory="chevron"
            onPress={() => router.push('/settings/backup')}
          />
        </Section>

        <Section>
          <Row
            title="About & Privacy"
            icon="information-outline"
            iconBackground="#8E8E93"
            accessory="chevron"
            onPress={() => router.push('/settings/about')}
          />
        </Section>
      </View>

      <OptionDialog
        visible={currencyOpen}
        title="Currency"
        options={CURRENCY_OPTIONS}
        value={settings.currency}
        onSelect={(v) => update('currency', v)}
        onClose={() => setCurrencyOpen(false)}
      />

      <ReminderTimePicker
        visible={reminderOpen}
        initialTime={settings.reminderTime}
        onCancel={() => setReminderOpen(false)}
        onSave={saveReminderTime}
      />

      <OptionDialog
        visible={autoLockOpen}
        title="Auto-lock after"
        options={AUTO_LOCK_OPTIONS}
        value={String(settings.autoLockMinutes)}
        onSelect={(v) => update('autoLockMinutes', parseInt(v, 10))}
        onClose={() => setAutoLockOpen(false)}
      />

      <ChangePinDialog visible={pinOpen} onClose={() => setPinOpen(false)} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: spacing.lg, paddingTop: spacing.md },
  segmentRow: { padding: spacing.md },
});
