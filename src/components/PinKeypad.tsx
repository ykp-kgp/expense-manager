import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { AppText, PressableScale } from '@/components/ui';
import { usePalette } from '@/theme';
import { radius, size, spacing } from '@/theme/tokens';

type Props = {
  onDigit: (d: string) => void;
  onBackspace: () => void;
  onBiometric?: () => void;
  showBiometric?: boolean;
  disabled?: boolean;
};

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

export function PinKeypad({ onDigit, onBackspace, onBiometric, showBiometric, disabled }: Props) {
  const p = usePalette();
  const digit = (k: string) => (
    <PadButton key={k} label={k} filled onPress={() => onDigit(k)} disabled={disabled}>
      {/* Keys have a fixed size, so digits stop growing before they clip. */}
      <AppText variant="display" weight="500" maxFontSizeMultiplier={1.5}>{k}</AppText>
    </PadButton>
  );
  return (
    <View style={styles.grid}>
      {KEYS.map(digit)}
      {showBiometric && onBiometric ? (
        <PadButton label="Unlock with biometrics" onPress={onBiometric} disabled={disabled}>
          <MaterialCommunityIcons name="fingerprint" size={size.iconLg} color={p.accentText} />
        </PadButton>
      ) : (
        <View style={styles.key} />
      )}
      {digit('0')}
      <PadButton label="Delete digit" onPress={onBackspace} disabled={disabled}>
        <MaterialCommunityIcons name="backspace-outline" size={size.icon} color={p.text} />
      </PadButton>
    </View>
  );
}

function PadButton({
  children,
  label,
  onPress,
  filled,
  disabled = false,
}: {
  children: ReactNode;
  label: string;
  onPress: () => void;
  filled?: boolean;
  disabled?: boolean;
}) {
  const p = usePalette();
  return (
    <PressableScale
      onPress={onPress}
      disabled={disabled}
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      style={[styles.key, filled && { backgroundColor: p.fill }, disabled && styles.disabled]}
    >
      {children}
    </PressableScale>
  );
}

const GAP = spacing.sm;

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: spacing.md,
    rowGap: GAP,
    width: size.key * 3 + spacing.md * 2,
    alignSelf: 'center',
  },
  key: {
    width: size.key,
    height: size.key,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabled: { opacity: 0.4 },
});
