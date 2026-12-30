import { Pressable, ScrollView, StyleSheet } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { AppText, BottomSheet, IconTile, type IconName } from '@/components/ui';
import { haptic } from '@/lib/haptics';
import { usePalette } from '@/theme';
import { size, spacing } from '@/theme/tokens';

type Option = { value: string; label: string; icon?: IconName; iconColor?: string };

/** Single-choice sheet that closes as soon as an option is picked. */
export function OptionSheet({
  visible,
  title,
  options,
  value,
  onSelect,
  onClose,
}: {
  visible: boolean;
  title: string;
  options: Option[];
  value: string;
  onSelect: (value: string) => void;
  onClose: () => void;
}) {
  const p = usePalette();
  return (
    <BottomSheet visible={visible} title={title} onClose={onClose}>
      <ScrollView accessibilityRole="radiogroup" style={styles.list} showsVerticalScrollIndicator={false}>
        {options.map((o) => {
          const selected = o.value === value;
          return (
            <Pressable
              key={o.value}
              onPress={() => {
                haptic('select');
                onSelect(o.value);
                onClose();
              }}
              accessibilityRole="radio"
              accessibilityState={{ checked: selected }}
              style={({ pressed }) => [styles.row, pressed && { backgroundColor: p.fillPressed }]}
            >
              {o.icon ? <IconTile icon={o.icon} color={o.iconColor} /> : null}
              <AppText weight={selected ? '600' : '400'} style={styles.label}>{o.label}</AppText>
              {selected ? (
                <MaterialCommunityIcons name="check" size={size.icon} color={p.accentText} />
              ) : null}
            </Pressable>
          );
        })}
      </ScrollView>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  list: { flexGrow: 0, flexShrink: 1 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: size.touch + spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  label: { flex: 1 },
});
