import test from 'node:test';
import assert from 'node:assert/strict';
import { categoryColor, composite, contrast, wash } from '@/theme/color';
import { darkPalette, lightPalette } from '@/theme/tokens';
import { PREDEFINED_CATEGORIES } from '@/db/seeds';

const AA_TEXT = 4.5;
const AA_GRAPHIC = 3;

for (const [name, p] of [['light', lightPalette], ['dark', darkPalette]]) {
  const glow = composite(p.glow, p.background);
  const opaque = {
    background: p.background,
    surface1: p.surface1,
    surface2: p.surface2,
    elevatedSurface: p.elevatedSurface,
    glow,
    glassOnGlow: composite(p.glassFill, glow),
    glassOnBackground: composite(p.glassFill, p.background),
  };
  const check = (label, fg, bg, min) => {
    const ratio = contrast(fg, bg);
    assert.ok(ratio >= min, `${name}: ${label} is ${ratio.toFixed(2)}:1, needs ${min}:1`);
  };

  test(`${name}: text meets AA on every surface`, () => {
    for (const role of ['text', 'textSecondary', 'accentText', 'success', 'warning', 'error']) {
      for (const [surface, bg] of Object.entries(opaque)) check(`${role} on ${surface}`, p[role], bg, AA_TEXT);
    }
  });

  test(`${name}: text meets AA on control fills`, () => {
    for (const surface of ['background', 'surface1', 'elevatedSurface']) {
      const on = (fill) => composite(p[fill], p[surface]);
      for (const role of ['text', 'textSecondary']) {
        check(`${role} on fill/${surface}`, p[role], on('fill'), AA_TEXT);
        check(`${role} on fillPressed/${surface}`, p[role], on('fillPressed'), AA_TEXT);
        check(`${role} on accentSoft/${surface}`, p[role], on('accentSoft'), AA_TEXT);
      }
      check(`accentText on fill/${surface}`, p.accentText, on('fill'), AA_TEXT);
      check(`accentText on accentSoft/${surface}`, p.accentText, on('accentSoft'), AA_TEXT);
      check(`error on errorSoft/${surface}`, p.error, on('errorSoft'), AA_TEXT);
    }
    check('onAccent on accent', p.onAccent, p.accent, AA_TEXT);
  });

  test(`${name}: tab bar labels stay legible over any content`, () => {
    // Worst case: pure black or white scrolling behind the translucent bar.
    for (const behind of ['#000000', '#FFFFFF']) {
      for (const fill of ['navFill', 'navFillSolid']) {
        const bar = composite(p[fill], behind);
        check(`accentText on ${fill} over ${behind}`, p.accentText, bar, AA_GRAPHIC);
        check(`textSecondary on ${fill} over ${behind}`, p.textSecondary, bar, AA_GRAPHIC);
      }
    }
    // Realistic case: the app's own surfaces.
    for (const behind of [p.background, p.surface1]) {
      check('textSecondary on navFill', p.textSecondary, composite(p.navFill, behind), AA_TEXT);
      check('accentText on navFill', p.accentText, composite(p.navFill, behind), AA_TEXT);
    }
  });

  test(`${name}: labels on photos meet AA`, () => {
    check('onMedia on plate over white', p.onMedia, composite(p.mediaPlate, '#FFFFFF'), AA_TEXT);
  });

  test(`${name}: category colors and chart bars reach 3:1`, () => {
    for (const c of PREDEFINED_CATEGORIES) {
      const color = categoryColor(c.color, p === darkPalette);
      for (const surface of [p.surface1, p.surface2, p.elevatedSurface]) {
        check(`${c.name}`, color, surface, AA_GRAPHIC);
        check(`${c.name} on wash`, color, composite(wash(color), surface), AA_GRAPHIC);
      }
    }
    check('inactive chart bar', p.textTertiary, p.surface1, AA_GRAPHIC);
  });
}
