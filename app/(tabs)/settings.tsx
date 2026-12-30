import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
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
import { showAlert } from '@/lib/dialog';
import { useHour12 } from '@/lib/hooks';
import { exportExpensesCsv, exportExpensesJson, shareFile } from '@/lib/export';
import { LargeTitle, Row, Screen, Section, Segmented, Separator } from '@/components/ui';
import { ChangePinDialog } from '@/components/ChangePinDialog';
import { OptionSheet } from '@/components/OptionSheet';
import { ReminderTimePicker } from '@/components/ReminderTimePicker';
import { spacing } from '@/theme/tokens';

const CURRENCY_OPTIONS = Object.entries(CURRENCY_SYMBOLS).map(([code, symbol]) => ({
  value: code,
  label: `${code} (${symbol})`,
}));
const AUTO_LOCK_OPTIONS = [1, 2, 5, 15, 60].map((m) => ({ value: String(m), label: plural(m, 'minute') }));

export default function Settings() {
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
        showAlert('Permission denied', 'Enable notifications in system settings.');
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
        showAlert(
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
      showAlert('Export failed', errorMessage(e));
    }
  };

  return (
    <Screen padded={false}>
      <LargeTitle title="Settings" />
      <View style={styles.body}>
        <Section header="Appearance">
          <ThemeRow value={settings.theme} onChange={(v) => update('theme', v)} />
          <Row
            title="Currency"
            value={settings.currency}
            icon="currency-usd"
            onPress={() => setCurrencyOpen(true)}
          />
        </Section>

        <Section header="Security">
          <Row
            title="Biometric unlock"
            icon="fingerprint"
            toggle={{ value: settings.biometricEnabled, onValueChange: toggleBiometric }}
          />
          <Row
            title="Change PIN"
            icon="lock-reset"
            onPress={() => setPinOpen(true)}
          />
          <Row
            title="Auto-lock"
            value={`${settings.autoLockMinutes} min`}
            icon="timer-outline"
            onPress={() => setAutoLockOpen(true)}
          />
          <Row title="Lock now" icon="lock" chevron={false} onPress={lock} />
        </Section>

        <Section header="Reminders">
          <Row
            title="Daily reminder"
            subtitle={settings.reminderEnabled ? `Every day at ${reminderLabel}` : 'Off'}
            icon="bell-outline"
            toggle={{ value: settings.reminderEnabled, onValueChange: toggleReminder }}
          />
          <Row
            title="Reminder time"
            value={reminderLabel}
            icon="clock-outline"
            onPress={() => setReminderOpen(true)}
            disabled={!settings.reminderEnabled}
          />
        </Section>

        <Section header="Money">
          <Row
            title="Budgets"
            icon="chart-donut"
            onPress={() => router.push('/settings/budgets')}
          />
          <Row
            title="Recurring expenses"
            icon="repeat"
            onPress={() => router.push('/settings/recurring')}
          />
          <Row
            title="Categories"
            icon="tag-multiple-outline"
            onPress={() => router.push('/settings/categories')}
          />
        </Section>

        <Section header="Data" footer="Back up an encrypted copy to your own Google Drive. Your data never leaves your control.">
          <Row
            title="Export to CSV"
            icon="file-delimited-outline"
            onPress={() => runExport(exportExpensesCsv, 'text/csv')}
          />
          <Row
            title="Export to JSON"
            icon="code-json"
            onPress={() => runExport(exportExpensesJson, 'application/json')}
          />
          <Row
            title="Backup & Restore"
            icon="cloud-outline"
            onPress={() => router.push('/settings/backup')}
          />
        </Section>

        <Section>
          <Row
            title="About & Privacy"
            icon="information-outline"
            onPress={() => router.push('/settings/about')}
          />
        </Section>
      </View>

      <OptionSheet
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

      <OptionSheet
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

function ThemeRow({
  value,
  onChange,
  isLast,
}: {
  value: ThemePref;
  onChange: (value: ThemePref) => void;
  /** Injected by `Section`. */
  isLast?: boolean;
}) {
  return (
    <View>
      <View style={styles.segmentRow}>
        <Segmented<ThemePref>
          options={[
            { value: 'light', label: 'Light' },
            { value: 'system', label: 'System' },
            { value: 'dark', label: 'Dark' },
          ]}
          value={value}
          onChange={onChange}
        />
      </View>
      {isLast ? null : <Separator />}
    </View>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: spacing.sm, gap: spacing.md },
  segmentRow: { padding: spacing.sm },
});
