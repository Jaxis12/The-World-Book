// Small helpers for drawing a mini on a page: its colours, how big to draw it, and how much filament it takes.
import * as T from './themes.js';
import { BAR, PIXEL_MM, POLE, LAYERS, RANK, palette } from './mini.js';

export const pal = (theme = T.defaultTheme()) => palette(theme, T.outline());
export function flatScale(a, target) { return Math.max(2, Math.floor(target / Math.max(a.w, a.h))); }
export function isoScale(a, target) { return Math.max(1.5, Math.min(9, target / (Math.max(a.w, a.h) * PIXEL_MM + BAR + POLE.h))); }
// grams of filament per slot: (pixels in that layer x pixel area x thickness) + pole, both halves
export function filament(a, back, copies) {
  const P2 = PIXEL_MM * PIXEL_MM, PLA = 1.24 / 1000;
  return LAYERS.map((L, k) => {
    let px = 0;
    for (const rows of [a.front, back]) for (const r of rows) for (const ch of r) if (ch !== '.' && RANK[ch] >= k) px++;
    const pole = k === 0 ? 2 * (POLE.w * POLE.h + a.w * PIXEL_MM * BAR) * 2 : 0;
    return (px * P2 * (L.z1 - L.z0) + pole) * PLA * copies;
  });
}
