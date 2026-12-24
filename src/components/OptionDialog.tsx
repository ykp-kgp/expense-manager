import { RadioButton } from 'react-native-paper';
import { AppDialog } from '@/components/ui';

/** Single-choice dialog that closes as soon as an option is picked. */
export function OptionDialog({
  visible,
  title,
  options,
  value,
  onSelect,
  onClose,
}: {
  visible: boolean;
  title: string;
  options: Array<{ value: string; label: string }>;
  value: string;
  onSelect: (value: string) => void;
  onClose: () => void;
}) {
  return (
    <AppDialog visible={visible} onDismiss={onClose} title={title} scrollable>
      <RadioButton.Group
        value={value}
        onValueChange={(v) => {
          onSelect(v);
          onClose();
        }}
      >
        {options.map((o) => (
          <RadioButton.Item key={o.value} label={o.label} value={o.value} />
        ))}
      </RadioButton.Group>
    </AppDialog>
  );
}
