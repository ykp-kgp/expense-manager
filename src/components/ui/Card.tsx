import { StyleSheet, View, type ViewProps } from 'react-native';
import { usePalette } from '@/theme';
import { radius, size, spacing } from '@/theme/tokens';

type Props = ViewProps & {
  /** Translucent fill, for the one card that sits over the ambient glow. */
  glass?: boolean;
  /** Off for cards made of full-width rows. */
  padded?: boolean;
};

/** Flat surface with a hairline edge. */
export function Card({ glass = false, padded = true, style, ...rest }: Props) {
  const p = usePalette();
  return (
    <View
      {...rest}
      style={[
        styles.card,
        padded && styles.padded,
        { backgroundColor: glass ? p.glassFill : p.surface1, borderColor: p.glassBorder },
        style,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.card, borderWidth: size.border, overflow: 'hidden' },
  padded: { padding: spacing.sm },
});
