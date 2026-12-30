import { Text as RNText, type TextProps } from 'react-native';
import { usePalette } from '@/theme';
import { typography, type Palette, type TypeVariant } from '@/theme/tokens';

type Tone = 'primary' | 'secondary' | 'tertiary' | 'accent' | 'success' | 'warning' | 'error';

const TONE: Record<Tone, keyof Palette> = {
  primary: 'text',
  secondary: 'textSecondary',
  tertiary: 'textTertiary',
  accent: 'accentText',
  success: 'success',
  warning: 'warning',
  error: 'error',
};

type AppTextProps = TextProps & {
  variant?: TypeVariant;
  tone?: Tone;
  /** Explicit color overrides `tone`. */
  color?: string;
  weight?: '400' | '500' | '600' | '700';
  /** Fixed-width digits, so amounts and timers don't jitter. */
  tabular?: boolean;
  center?: boolean;
};

export function AppText({
  variant = 'body',
  tone = 'primary',
  color,
  weight,
  tabular,
  center,
  style,
  ...rest
}: AppTextProps) {
  const p = usePalette();
  return (
    <RNText
      {...rest}
      style={[
        typography[variant],
        { color: color ?? p[TONE[tone]] },
        weight ? { fontWeight: weight } : null,
        tabular ? { fontVariant: ['tabular-nums'] } : null,
        center ? { textAlign: 'center' } : null,
        style,
      ]}
    />
  );
}
