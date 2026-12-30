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
  typography,
  type Palette,
  type TypeVariant,
} from '@/theme/tokens';

/** Paper theme that also carries our own palette. */
type AppTheme = MD3Theme & { palette: Palette };

const font = (variant: TypeVariant) => ({ ...typography[variant], fontFamily: 'System' });

// Paper's 15 font slots collapse onto our four sizes.
const fonts = configureFonts({
  config: {
    displayLarge: font('display'),
    displayMedium: font('display'),
    displaySmall: font('display'),
    headlineLarge: font('display'),
    headlineMedium: font('display'),
    headlineSmall: font('heading'),
    titleLarge: font('heading'),
    titleMedium: font('body'),
    titleSmall: font('body'),
    bodyLarge: font('body'),
    bodyMedium: font('body'),
    bodySmall: font('caption'),
    labelLarge: font('body'),
    labelMedium: font('caption'),
    labelSmall: font('caption'),
  },
});

function buildPaperTheme(isDark: boolean): AppTheme {
  const p = isDark ? darkPalette : lightPalette;
  const base = isDark ? MD3DarkTheme : MD3LightTheme;
  return {
    ...base,
    roundness: radius.control,
    fonts,
    colors: {
      ...base.colors,
      primary: p.accentText,
      onPrimary: isDark ? p.background : p.onAccent,
      primaryContainer: p.accentSoft,
      onPrimaryContainer: p.accentText,
      secondary: p.accentText,
      onSecondary: isDark ? p.background : p.onAccent,
      secondaryContainer: p.accentSoft,
      onSecondaryContainer: p.text,
      background: p.background,
      onBackground: p.text,
      surface: p.surface1,
      onSurface: p.text,
      surfaceVariant: p.surface2,
      onSurfaceVariant: p.textSecondary,
      surfaceDisabled: p.fill,
      onSurfaceDisabled: p.textTertiary,
      outline: p.glassBorder,
      outlineVariant: p.separator,
      error: p.error,
      backdrop: p.scrim,
      elevation: {
        level0: 'transparent',
        level1: p.surface1,
        level2: p.surface2,
        level3: p.elevatedSurface,
        level4: p.elevatedSurface,
        level5: p.elevatedSurface,
      },
    },
    palette: p,
  };
}

/** Navigation theme sharing the same semantic colors. */
function buildNavTheme(isDark: boolean) {
  const p = isDark ? darkPalette : lightPalette;
  const base = isDark ? NavigationDarkTheme : NavigationDefaultTheme;
  return {
    ...base,
    dark: isDark,
    colors: {
      ...base.colors,
      primary: p.accentText,
      background: p.background,
      card: p.background,
      text: p.text,
      border: p.separator,
      notification: p.error,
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

/** Semantic colors for the active appearance. */
export function usePalette(): Palette {
  return useTheme<AppTheme>().palette;
}

export function useIsDark(): boolean {
  return useTheme<AppTheme>().dark;
}
