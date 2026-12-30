import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import {
  isDriveConnected,
  connectDrive,
  disconnectDrive,
  backupNow,
  restoreFromDrive,
  getLastBackupAt,
} from '@/lib/drive';
import {
  canUseBiometricForBackup,
  getBackupPinWithBiometric,
  rememberBackupPin,
} from '@/lib/auth';
import { useDb } from '@/lib/db-context';
import { showAlert, showConfirm } from '@/lib/dialog';
import { errorMessage, formatDate } from '@/lib/format';
import {
  AppDialog,
  AppText,
  Button,
  Card,
  ErrorState,
  FieldError,
  Screen,
  SkeletonRows,
  TextField,
} from '@/components/ui';
import { usePalette } from '@/theme';
import { radius, size, spacing } from '@/theme/tokens';

const BACKUP_DATE_FORMAT = 'd MMM yyyy, HH:mm';

export default function BackupScreen() {
  const p = usePalette();
  const { bump } = useDb();
  const [connected, setConnected] = useState(false);
  const [lastBackup, setLastBackup] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [pinDialog, setPinDialog] = useState<null | 'backup' | 'restore'>(null);
  const [pinInput, setPinInput] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [bioReady, setBioReady] = useState(false);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');

  const refresh = async () => {
    setConnected(await isDriveConnected());
    setLastBackup(await getLastBackupAt());
    setBioReady(await canUseBiometricForBackup());
  };

  const loadStatus = () => {
    setStatus('loading');
    refresh().then(
      () => setStatus('ready'),
      () => setStatus('error')
    );
  };

  useEffect(loadStatus, []);

  const handleConnect = async () => {
    setBusy(true);
    setError(null);
    try {
      if (await connectDrive()) await refresh();
    } catch (e) {
      setError(errorMessage(e, 'Failed to connect Drive.'));
    } finally {
      setBusy(false);
    }
  };

  const handleDisconnect = () => {
    showConfirm(
      'Disconnect Drive?',
      "Your backup file in Drive will remain. You can delete it from Drive's app data manager if desired.",
      {
        label: 'Disconnect',
        destructive: true,
        onPress: async () => {
          await disconnectDrive();
          refresh();
        },
      }
    );
  };

  // Open a PIN dialog, and immediately offer biometrics when they're set up so
  // the user rarely has to type the PIN at all.
  const startAction = (kind: 'backup' | 'restore') => {
    setError(null);
    setPinInput('');
    setPinDialog(kind);
    if (bioReady) void tryBiometric(kind);
  };

  const tryBiometric = async (kind: 'backup' | 'restore') => {
    const pin = await getBackupPinWithBiometric();
    if (pin) await runOp(kind, pin);
    // On cancel/failure we leave the dialog open for manual PIN entry.
  };

  const runOp = async (kind: 'backup' | 'restore', pin: string) => {
    setError(null);
    setBusy(true);
    try {
      if (kind === 'backup') {
        await backupNow(pin);
        await refresh();
        showAlert('Backup uploaded');
      } else {
        const r = await restoreFromDrive(pin);
        bump();
        showAlert(
          'Restore complete',
          `${r.expenseCount} expenses restored from backup taken ${formatDate(r.exportedAt, BACKUP_DATE_FORMAT)}.`
        );
      }
      // The op succeeded, so this PIN is correct — remember it for biometrics
      // next time (no-op unless biometrics are enabled).
      await rememberBackupPin(pin);
      setBioReady(await canUseBiometricForBackup());
      setPinDialog(null);
      setPinInput('');
    } catch (e) {
      setError(errorMessage(e, 'Operation failed.'));
    } finally {
      setBusy(false);
    }
  };

  const submitPin = () => {
    if (pinDialog) void runOp(pinDialog, pinInput);
  };

  // The dialog shows its own copy of the error while it is open.
  const inlineError = pinDialog === null ? error : null;

  return (
    <Screen contentStyle={styles.content}>
      <View style={[styles.banner, { backgroundColor: p.accentSoft }]}>
        <MaterialCommunityIcons name="shield-lock-outline" size={size.icon} color={p.accentText} />
        <AppText tone="secondary" style={styles.flex}>
          Backups are end-to-end encrypted with a key derived from your PIN. Only you can decrypt them. They are
          stored in a hidden app folder of your own Google Drive.
        </AppText>
      </View>

      <View style={styles.group}>
        <AppText variant="heading" accessibilityRole="header">Google Drive</AppText>
        {status === 'loading' ? (
          <SkeletonRows count={1} />
        ) : status === 'error' ? (
          <Card>
            <ErrorState title="Could not check your backup" onRetry={loadStatus} />
          </Card>
        ) : (
          <Card style={styles.card}>
            <View style={styles.statusRow}>
              <View style={styles.flex}>
                <AppText weight="600">{connected ? 'Connected' : 'Not connected'}</AppText>
                {lastBackup ? (
                  <AppText variant="caption" tone="secondary" tabular>
                    Last backup {formatDate(lastBackup, BACKUP_DATE_FORMAT)}
                  </AppText>
                ) : null}
              </View>
              <MaterialCommunityIcons
                name={connected ? 'check-circle' : 'cloud-off-outline'}
                size={size.icon}
                color={connected ? p.success : p.textTertiary}
              />
            </View>

            {connected ? (
              <>
                <View style={styles.actions}>
                  <Button
                    label="Back up now"
                    onPress={() => startAction('backup')}
                    disabled={busy}
                    style={styles.flex}
                  />
                  <Button
                    variant="secondary"
                    label="Restore"
                    onPress={() => startAction('restore')}
                    disabled={busy}
                    style={styles.flex}
                  />
                </View>
                <Button variant="destructive" label="Disconnect" onPress={handleDisconnect} />
              </>
            ) : (
              <Button label="Connect Google Drive" onPress={handleConnect} loading={busy} />
            )}
            <FieldError message={inlineError} />
          </Card>
        )}
      </View>

      <View style={styles.group}>
        <AppText variant="heading" accessibilityRole="header">How backup works</AppText>
        <Card style={styles.card}>
          <Step n="1" text="The app creates a snapshot of your expenses." />
          <Step n="2" text="The snapshot is encrypted with a key derived from your PIN." />
          <Step n="3" text="The encrypted file is uploaded to your Google Drive's hidden app data folder." />
          <AppText tone="secondary">
            To restore on a new device, install the app, set the same PIN, then connect Drive and tap Restore.
          </AppText>
          <AppText tone="secondary">
            Receipt photos are not included. They stay only on this device.
          </AppText>
          <AppText tone="secondary">
            Tip: a 6-digit PIN makes your encrypted backup much harder to crack than a 4-digit one. If you forget
            your PIN the backup cannot be recovered — that is what keeps it private.
          </AppText>
        </Card>
      </View>

      <AppDialog
        visible={pinDialog !== null}
        onDismiss={() => {
          if (!busy) {
            setPinDialog(null);
            setPinInput('');
            setError(null);
          }
        }}
        dismissable={!busy}
        title="Enter your PIN"
        actions={
          <>
            <Button variant="ghost" label="Cancel" onPress={() => setPinDialog(null)} disabled={busy} />
            <Button
              label={pinDialog === 'backup' ? 'Back up' : 'Restore'}
              onPress={submitPin}
              loading={busy}
              disabled={pinInput.length < 4}
            />
          </>
        }
      >
        <AppText tone="secondary">
          {pinDialog === 'backup'
            ? 'Your PIN encrypts the backup before it leaves your device.'
            : 'Enter the PIN that was used when the backup was created.'}
        </AppText>
        <TextField
          label="PIN"
          keyboardType="number-pad"
          secureTextEntry
          value={pinInput}
          onChangeText={setPinInput}
          maxLength={6}
          autoFocus={!bioReady}
          error={error}
        />
        {bioReady ? (
          <Button
            variant="ghost"
            icon="fingerprint"
            label="Use fingerprint / face"
            onPress={() => pinDialog && tryBiometric(pinDialog)}
            disabled={busy}
          />
        ) : null}
      </AppDialog>
    </Screen>
  );
}

function Step({ n, text }: { n: string; text: string }) {
  const p = usePalette();
  return (
    <View style={styles.step}>
      <View style={[styles.stepNum, { backgroundColor: p.fill }]}>
        <AppText variant="caption" weight="600" tabular maxFontSizeMultiplier={1.4}>{n}</AppText>
      </View>
      <AppText tone="secondary" style={styles.flex}>{text}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { gap: spacing.md },
  banner: { flexDirection: 'row', gap: spacing.sm, padding: spacing.sm, borderRadius: radius.card },
  group: { gap: spacing.xs },
  card: { gap: spacing.sm },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  actions: { flexDirection: 'row', gap: spacing.xs },
  step: { flexDirection: 'row', gap: spacing.sm },
  stepNum: {
    width: spacing.md,
    height: spacing.md,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
