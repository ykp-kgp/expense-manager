import { useState } from 'react';
import { Alert } from 'react-native';
import { Button, TextInput } from 'react-native-paper';
import { AppDialog, AppText } from '@/components/ui';
import { rememberBackupPin, setPin, verifyPin } from '@/lib/auth';
import { spacing } from '@/theme/tokens';

/** Keep mounted while hidden, so typed digits survive closing and reopening. */
export function ChangePinDialog({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    setError(null);
    if (!(await verifyPin(currentPin))) {
      setError('Current PIN is incorrect.');
      return;
    }
    if (!/^\d{4,6}$/.test(newPin)) {
      setError('New PIN must be 4–6 digits.');
      return;
    }
    await setPin(newPin);
    // Keep the biometric backup shortcut in sync with the new PIN (no-op when
    // biometrics are off).
    await rememberBackupPin(newPin);
    onClose();
    setCurrentPin('');
    setNewPin('');
    Alert.alert('PIN updated');
  };

  return (
    <AppDialog
      visible={visible}
      onDismiss={onClose}
      title="Change PIN"
      actions={
        <>
          <Button onPress={onClose}>Cancel</Button>
          <Button mode="contained" onPress={save}>Save</Button>
        </>
      }
    >
      <TextInput
        label="Current PIN"
        mode="outlined"
        keyboardType="number-pad"
        secureTextEntry
        value={currentPin}
        onChangeText={setCurrentPin}
        maxLength={6}
        style={{ marginBottom: spacing.sm }}
      />
      <TextInput
        label="New PIN (4-6 digits)"
        mode="outlined"
        keyboardType="number-pad"
        secureTextEntry
        value={newPin}
        onChangeText={setNewPin}
        maxLength={6}
      />
      {error ? (
        <AppText variant="footnote" tone="negative" style={{ marginTop: spacing.sm }}>
          {error}
        </AppText>
      ) : null}
    </AppDialog>
  );
}
