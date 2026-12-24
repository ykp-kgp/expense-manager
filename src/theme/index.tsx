import {
  MD3DarkTheme,
  MD3LightTheme,
  PaperProvider,
  configureFonts,
  useTheme,
  type MD3Theme,
} from 'react-native-paper';
// As of SDK 56, expo-router vendors react-navigation and these must be imported
// from 'expo-router' rather than '@react-navigation/native'.
import {
  DarkTheme as NavigationDarkTheme,
  DefaultTheme as NavigationDefaultTheme,
  ThemeProvider,
} from 'expo-router';
import { useColorScheme } from 'react-native';
import type { ReactNode } from 'react';
import { useSettings } from '@/lib/settings-context';
import {
  darkPalette,
  lightPalette,
  radius,
  spacing,
  typography,
  type IOSTokens,
  type TypeVariant,
} from '@/theme/tokens';

/** Paper theme extended with our iOS design tokens. */
export type AppTheme = MD3Theme & { ios: IOSTokens };

type FontWeight = (typeof typography)[TypeVariant]['fontWeight'];

const system = (style: (typeof typography)[TypeVariant], fontWeight: FontWeight = style.fontWeight) => ({
  ...style,
  fontFamily: 'System',
  fontWeight,
});

// Map the iOS type scale onto Paper's MD3 font slots so built-in Paper
// components (Button, Dialog, List, TextInput) inherit iOS metrics.
const fontConfig = configureFonts({
  config: {
    displayLarge: system(typography.largeTitle),
    displayMedium: system(typography.title1),
    displaySmall: system(typography.title1),
    headlineLarge: system(typography.title1),
    headlineMedium: system(typography.title2),
    headlineSmall: system(typography.title3),
    titleLarge: system(typography.title3),
    titleMedium: system(typography.headline),
    titleSmall: system(typography.subhead, '600'),
    bodyLarge: system(typography.body),
    bodyMedium: system(typography.callout),
    bodySmall: system(typography.footnote),
    labelLarge: system(typography.headline),
    labelMedium: system(typography.footnote, '600'),
    labelSmall: system(typography.caption1, '600'),
  },
});

function buildPaperTheme(isDark: boolean): AppTheme {
  const palette = isDark ? darkPalette : lightPalette;
  const base = isDark ? MD3DarkTheme : MD3LightTheme;
  // Flatten MD3 elevation surfaces — iOS grouped UI is flat, not shadowed.
  const flatSurface = palette.groupedCard;

  return {
    ...base,
    roundness: radius.md,
    fonts: fontConfig,
    colors: {
      ...base.colors,
      primary: palette.tint,
      onPrimary: palette.onTint,
      primaryContainer: palette.selection,
      onPrimaryContainer: palette.tint,
      secondary: palette.tint,
      onSecondary: palette.onTint,
      secondaryContainer: palette.selection,
      onSecondaryContainer: palette.label,
      background: palette.background,
      onBackground: palette.label,
      surface: palette.groupedCard,
      onSurface: palette.label,
      surfaceVariant: palette.background,
      onSurfaceVariant: palette.secondaryLabel,
      surfaceDisabled: palette.fill,
      outline: palette.separator,
      outlineVariant: palette.separator,
      error: palette.negative,
      onError: palette.onTint,
      elevation: {
        level0: 'transparent',
        level1: flatSurface,
        level2: flatSurface,
        level3: flatSurface,
        level4: flatSurface,
        level5: flatSurface,
      },
    },
    ios: { palette, typography, spacing, radius, isDark },
  };
}

/** Navigation theme sharing the same semantic colors. */
function buildNavTheme(isDark: boolean) {
  const palette = isDark ? darkPalette : lightPalette;
  const base = isDark ? NavigationDarkTheme : NavigationDefaultTheme;
  return {
    ...base,
    dark: isDark,
    colors: {
      ...base.colors,
      primary: palette.tint,
      background: palette.background,
      card: palette.groupedCard,
      text: palette.label,
      border: palette.separator,
      notification: palette.negative,
    },
  };
}

// Built once so consumers only re-render when the scheme actually changes.
const LIGHT = { paper: buildPaperTheme(false), nav: buildNavTheme(false) };
const DARK = { paper: buildPaperTheme(true), nav: buildNavTheme(true) };

export function AppThemeProvider({ children }: { children: ReactNode }) {
  const systemScheme = useColorScheme();
  const { settings } = useSettings();
  const scheme = settings.theme === 'system' ? systemScheme : settings.theme;
  const { paper, nav } = scheme === 'dark' ? DARK : LIGHT;

  return (
    <PaperProvider theme={paper}>
      <ThemeProvider value={nav}>{children}</ThemeProvider>
    </PaperProvider>
  );
}

/** Typed access to Paper colors plus our iOS tokens. */
export function useAppTheme(): AppTheme {
  return useTheme<AppTheme>();
}
