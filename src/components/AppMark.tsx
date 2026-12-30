import { StyleSheet, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import type { IconName } from '@/components/ui';
import { usePalette } from '@/theme';
import { radius, size } from '@/theme/tokens';

/** Accent tile that identifies the app on lock, welcome and about screens. */
export function AppMark({ icon = 'wallet-outline' }: { icon?: IconName }) {
  const p = usePalette();
  return (
    <View style={[styles.mark, { backgroundColor: p.accent }]}>
      <MaterialCommunityIcons name={icon} size={size.iconLg} color={p.onAccent} />
    </View>
  );
}

const styles = StyleSheet.create({
  mark: {
    width: size.hero,
    height: size.hero,
    borderRadius: radius.sheet,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
