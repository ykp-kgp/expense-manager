import { showConfirm } from './dialog';

/** Ask before a permanent delete. */
export function confirmDelete(title: string, onConfirm: () => void) {
  showConfirm(title, 'This cannot be undone.', {
    label: 'Delete',
    destructive: true,
    onPress: onConfirm,
  });
}
