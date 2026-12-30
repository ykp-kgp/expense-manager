import { useSyncExternalStore } from 'react';
import { AppDialog, AppText, Button } from '@/components/ui';
import { currentDialog, dismissDialog, subscribeDialogs } from '@/lib/dialog';

/** Shows dialogs raised with `showAlert` and `showConfirm`, one at a time. */
export function DialogHost() {
  const dialog = useSyncExternalStore(subscribeDialogs, currentDialog);
  if (!dialog) return null;

  const { id, title, message, confirm } = dialog;
  const dismiss = () => dismissDialog(id);
  return (
    <AppDialog
      key={id}
      visible
      onDismiss={dismiss}
      title={title}
      actions={
        confirm ? (
          <>
            <Button variant="ghost" label="Cancel" onPress={dismiss} />
            <Button
              variant={confirm.destructive ? 'destructive' : 'primary'}
              label={confirm.label}
              onPress={() => {
                dismiss();
                confirm.onPress();
              }}
            />
          </>
        ) : (
          <Button label="OK" onPress={dismiss} />
        )
      }
    >
      {message ? <AppText tone="secondary">{message}</AppText> : null}
    </AppDialog>
  );
}
