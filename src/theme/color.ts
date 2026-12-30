import { darkPalette, lightPalette } from './tokens';

type RGB = [number, number, number];

function toRgb(hex: string): RGB {
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as RGB;
}

function toHex(rgb: RGB): string {
  return '#' + rgb.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase();
}

function mix(top: RGB, bottom: RGB, alpha: number): RGB {
  return top.map((v, i) => v * alpha + bottom[i] * (1 - alpha)) as RGB;
}

/** Flattens a #RRGGBB or #RRGGBBAA color onto an opaque background. */
export function composite(color: string, background: string): string {
  const alpha = color.length === 9 ? parseInt(color.slice(7, 9), 16) / 255 : 1;
  return toHex(mix(toRgb(color), toRgb(background), alpha));
}

function luminance(hex: string): number {
  const [r, g, b] = toRgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG contrast ratio between two opaque colors. */
export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** Pale wash of an opaque color, used behind category icons. */
export function wash(hex: string): string {
  return hex + '1F';
}

const MIN_GRAPHIC_CONTRAST = 3;
const cache = new Map<string, string>();

/**
 * Display version of a stored category color. Lightens it in dark mode, or
 * darkens it in light mode, until it reads at 3:1 on every surface and on its
 * own wash. The stored value is never changed.
 */
export function categoryColor(hex: string, isDark: boolean): string {
  const key = hex + isDark;
  const cached = cache.get(key);
  if (cached) return cached;

  const p = isDark ? darkPalette : lightPalette;
  const surfaces = [p.surface1, p.surface2, p.elevatedSurface];
  const target: RGB = isDark ? [255, 255, 255] : [0, 0, 0];
  const passes = (color: string) =>
    surfaces.every(
      (s) =>
        contrast(color, s) >= MIN_GRAPHIC_CONTRAST &&
        contrast(color, composite(wash(color), s)) >= MIN_GRAPHIC_CONTRAST
    );

  let result = hex;
  for (let amount = 0.05; amount < 1 && !passes(result); amount += 0.05) {
    result = toHex(mix(target, toRgb(hex), amount));
  }
  cache.set(key, result);
  return result;
}
