import { Alert } from 'react-native';

/** Ask before a permanent delete. */
export function confirmDelete(title: string, onConfirm: () => void) {
  Alert.alert(title, 'This cannot be undone.', [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Delete', style: 'destructive', onPress: onConfirm },
  ]);
}
