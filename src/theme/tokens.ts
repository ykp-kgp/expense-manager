import type { TextStyle } from 'react-native';

/**
 * Design tokens. Screens and components take every color, distance, radius and
 * type size from here; none of them hardcode their own.
 *
 * Translucent colors are written as #RRGGBBAA so `tests/contrast.test.mjs` can
 * composite them and check every text/surface pair for WCAG AA.
 */

export type Palette = {
  /** Screen canvas. */
  background: string;
  /** Cards and grouped rows. */
  surface1: string;
  /** Wells and raised segments on top of `surface1`. */
  surface2: string;
  /** Dialogs and sheets. */
  elevatedSurface: string;

  /** Translucent card fill, used over the ambient glow. */
  glassFill: string;
  /** Tab bar fill over live blur (API 31+). */
  navFill: string;
  /** Tab bar fill where blur is unavailable. */
  navFillSolid: string;
  /** Hairline edge on cards, sheets and bars. */
  glassBorder: string;
  /** Hairline between rows. */
  separator: string;

  /** Resting fill for chips, tracks and secondary controls. */
  fill: string;
  /** Fill while a row or control is pressed. */
  fillPressed: string;

  text: string;
  textSecondary: string;
  /** Decorative or disabled only: chevrons, inactive bars, placeholders. */
  textTertiary: string;

  /** Fill of primary controls. */
  accent: string;
  onAccent: string;
  /** Accent used as text or icon on a surface. */
  accentText: string;
  /** Pale accent wash behind selected items. */
  accentSoft: string;

  success: string;
  warning: string;
  error: string;
  /** Pale error wash behind destructive actions. */
  errorSoft: string;

  /** Dims the app behind dialogs and sheets. */
  scrim: string;
  /** Peak color of the ambient radial glow. */
  glow: string;
  /** `background` at zero alpha, for edge fades. */
  backgroundClear: string;
  /** Near-black behind the full-screen receipt viewer. */
  mediaBackdrop: string;
  /** Label plate on top of a photo. */
  mediaPlate: string;
  onMedia: string;
  /** Soft shadow under floating elements (`boxShadow`). */
  shadow: string;
};

export const lightPalette: Palette = {
  background: '#F5F5F7',
  surface1: '#FFFFFF',
  surface2: '#EDEDF0',
  elevatedSurface: '#FFFFFF',

  glassFill: '#FFFFFFCC',
  navFill: '#FFFFFFCC',
  navFillSolid: '#FFFFFFF5',
  glassBorder: '#0B0B0D14',
  separator: '#0B0B0D1A',

  fill: '#0B0B0D0D',
  fillPressed: '#0B0B0D1A',

  text: '#0B0B0D',
  textSecondary: '#5C5C66',
  textTertiary: '#85858F',

  accent: '#1450D8',
  onAccent: '#FFFFFF',
  accentText: '#1450D8',
  accentSoft: '#1450D814',

  success: '#12703F',
  warning: '#8A5200',
  error: '#C0211B',
  errorSoft: '#C0211B14',

  scrim: '#0B0B0D80',
  glow: '#1450D81A',
  backgroundClear: '#F5F5F700',
  mediaBackdrop: '#000000EB',
  mediaPlate: '#000000B3',
  onMedia: '#FFFFFF',
  shadow: '0px 8px 24px #0B0B0D1F',
};

export const darkPalette: Palette = {
  background: '#0A0A0B',
  surface1: '#131316',
  surface2: '#1B1B1F',
  elevatedSurface: '#232328',

  glassFill: '#FFFFFF14',
  navFill: '#1B1B1FCC',
  navFillSolid: '#1B1B1FF5',
  glassBorder: '#FFFFFF1F',
  separator: '#FFFFFF1A',

  fill: '#FFFFFF14',
  fillPressed: '#FFFFFF1F',

  text: '#F5F5F7',
  textSecondary: '#ADADB5',
  textTertiary: '#777781',

  accent: '#2F62E8',
  onAccent: '#FFFFFF',
  accentText: '#7FA6FF',
  accentSoft: '#2F62E833',

  success: '#3DD68C',
  warning: '#F5B544',
  error: '#FF7A72',
  errorSoft: '#FF7A7224',

  scrim: '#000000A3',
  glow: '#2F62E81F',
  backgroundClear: '#0A0A0B00',
  mediaBackdrop: '#000000EB',
  mediaPlate: '#000000B3',
  onMedia: '#FFFFFF',
  shadow: '0px 8px 24px #00000066',
};

type TypeStyle = Required<
  Pick<TextStyle, 'fontSize' | 'lineHeight' | 'fontWeight' | 'letterSpacing'>
>;

/** The only four text sizes in the app. Weight and color carry the rest. */
export const typography = {
  display: { fontSize: 28, lineHeight: 34, fontWeight: '700', letterSpacing: -0.5 },
  heading: { fontSize: 20, lineHeight: 26, fontWeight: '600', letterSpacing: -0.2 },
  body: { fontSize: 16, lineHeight: 24, fontWeight: '400', letterSpacing: 0 },
  caption: { fontSize: 12, lineHeight: 16, fontWeight: '500', letterSpacing: 0.2 },
} as const satisfies Record<string, TypeStyle>;

export type TypeVariant = keyof typeof typography;

/** 8dp grid. `micro` is only for tight optical gaps such as icon to label. */
export const spacing = { micro: 4, xs: 8, sm: 16, md: 24, lg: 32, xl: 48 } as const;

export const radius = {
  /** Inputs, chips, icon tiles. */
  control: 12,
  /** Cards and buttons. */
  card: 16,
  /** Sheets, dialogs, floating bar. */
  sheet: 24,
  pill: 999,
} as const;

export const size = {
  /** Smallest allowed touch target. */
  touch: 48,
  border: 1,
  iconSm: 16,
  icon: 24,
  iconLg: 32,
  tile: 40,
  hero: 72,
  key: 72,
  tabBar: 64,
  wheelRow: 56,
  wheelColumn: 80,
  receipt: 192,
  /** Dialogs and charts stop growing here on wide screens. */
  maxContent: 480,
} as const;

export const motion = {
  fast: 150,
  base: 200,
  slow: 300,
  /** FastOutSlowIn control points. */
  easing: [0.4, 0, 0.2, 1],
  pressScale: 0.97,
  pressSpring: { mass: 1, damping: 20, stiffness: 400 },
  /** Vertical travel when content appears. */
  shift: 8,
} as const;
