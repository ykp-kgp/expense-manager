import { StyleSheet, Pressable, ScrollView } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { AppText, type IconName } from '@/components/ui';
import { useAppTheme } from '@/theme';

/** Horizontal single-select chips. Items without a `color` use the app tint. */
export function IconChips({
  items,
  selectedId,
  onSelect,
}: {
  items: Array<{ id: number; name: string; icon: string; color?: string }>;
  selectedId: number | null;
  onSelect: (id: number) => void;
}) {
  const p = useAppTheme().ios.palette;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
      {items.map(({ id, name, icon, color = p.tint }) => {
        const selected = id === selectedId;
        return (
          <Pressable
            key={id}
            onPress={() => onSelect(id)}
            style={[styles.chip, { backgroundColor: selected ? color : p.fill }]}
          >
            <MaterialCommunityIcons name={icon as IconName} size={18} color={selected ? p.onTint : color} />
            <AppText variant="subhead" weight="600" color={selected ? p.onTint : p.label}>
              {name}
            </AppText>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: { paddingHorizontal: 16, paddingVertical: 4, gap: 8 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
  },
});
