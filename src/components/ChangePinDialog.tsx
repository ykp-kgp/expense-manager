import { useState } from 'react';
import { AppDialog, Button, FieldError, TextField } from '@/components/ui';
import { rememberBackupPin, setPin, verifyPin } from '@/lib/auth';
import { showAlert } from '@/lib/dialog';

/** Keep mounted while hidden, so typed digits survive closing and reopening. */
export function ChangePinDialog({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [error, setError] = useState<{ field: 'current' | 'new'; message: string } | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);

  const save = async () => {
    setError(null);
    setFailed(false);
    setBusy(true);
    try {
      if (!(await verifyPin(currentPin))) {
        setError({ field: 'current', message: 'Current PIN is incorrect.' });
        return;
      }
      if (!/^\d{4,6}$/.test(newPin)) {
        setError({ field: 'new', message: 'New PIN must be 4–6 digits.' });
        return;
      }
      await setPin(newPin);
      // Keep the biometric backup shortcut in sync with the new PIN (no-op when
      // biometrics are off).
      await rememberBackupPin(newPin);
      onClose();
      setCurrentPin('');
      setNewPin('');
      showAlert('PIN updated');
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AppDialog
      visible={visible}
      onDismiss={onClose}
      title="Change PIN"
      actions={
        <>
          <Button variant="ghost" label="Cancel" onPress={onClose} />
          <Button label="Save" onPress={save} loading={busy} />
        </>
      }
    >
      <TextField
        label="Current PIN"
        keyboardType="number-pad"
        secureTextEntry
        value={currentPin}
        onChangeText={setCurrentPin}
        maxLength={6}
        error={error?.field === 'current' ? error.message : null}
      />
      <TextField
        label="New PIN (4–6 digits)"
        keyboardType="number-pad"
        secureTextEntry
        value={newPin}
        onChangeText={setNewPin}
        maxLength={6}
        error={error?.field === 'new' ? error.message : null}
      />
      <FieldError message={failed ? 'Could not change your PIN. Please try again.' : null} />
    </AppDialog>
  );
}
