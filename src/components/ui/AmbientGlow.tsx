import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { usePalette } from '@/theme';

const HEIGHT = 384;

/**
 * Soft accent light behind the top of a screen. Drawn once as a static vector,
 * so it costs nothing while content scrolls over it.
 */
export const AmbientGlow = memo(function AmbientGlow() {
  const { glow } = usePalette();
  const color = glow.slice(0, 7);
  const peak = parseInt(glow.slice(7, 9), 16) / 255;
  return (
    <View pointerEvents="none" style={styles.wrap}>
      <Svg width="100%" height={HEIGHT}>
        <Defs>
          <RadialGradient id="ambient" cx="50%" cy="30%" rx="75%" ry="70%">
            <Stop offset="0" stopColor={color} stopOpacity={peak} />
            <Stop offset="1" stopColor={color} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#ambient)" />
      </Svg>
    </View>
  );
});

const styles = StyleSheet.create({
  wrap: { ...StyleSheet.absoluteFill, bottom: undefined, height: HEIGHT },
});
