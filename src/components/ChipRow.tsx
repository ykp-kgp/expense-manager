import type { ReactNode } from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { Chip, type IconName } from '@/components/ui';
import { CURRENCY_SYMBOLS } from '@/lib/format';
import { spacing } from '@/theme/tokens';

/** Edge-to-edge strip of chips; place it outside any horizontal padding. */
function ChipRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <ScrollView
      horizontal
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      style={styles.scroll}
      contentContainerStyle={styles.row}
    >
      {children}
    </ScrollView>
  );
}

/** Single-select chips for categories and payment methods. */
export function IconChips({
  label,
  items,
  selectedId,
  onSelect,
}: {
  label: string;
  items: Array<{ id: number; name: string; icon: string; color?: string }>;
  selectedId: number | null;
  onSelect: (id: number) => void;
}) {
  return (
    <ChipRow label={label}>
      {items.map(({ id, name, icon, color }) => (
        <Chip
          key={id}
          label={name}
          icon={icon as IconName}
          iconColor={color}
          selected={id === selectedId}
          onPress={() => onSelect(id)}
        />
      ))}
    </ChipRow>
  );
}

export function CurrencyChips({
  value,
  onChange,
}: {
  value: string;
  onChange: (code: string) => void;
}) {
  return (
    <ChipRow label="Currency">
      {Object.entries(CURRENCY_SYMBOLS).map(([code, symbol]) => (
        <Chip
          key={code}
          label={code}
          detail={symbol.trim() === code ? undefined : symbol}
          selected={code === value}
          onPress={() => onChange(code)}
        />
      ))}
    </ChipRow>
  );
}

const styles = StyleSheet.create({
  scroll: { flexGrow: 0 },
  row: { gap: spacing.xs, paddingHorizontal: spacing.sm },
});
