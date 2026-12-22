// Small helpers for drawing a mini on a page: its colours, how big to draw it, and how much filament it takes.
import * as T from './themes.js';
import { BAR, PIXEL_MM, POLE, palette } from './mini.js';

export const pal = (theme = T.defaultTheme()) => palette(theme, T.outline());
export function flatScale(a, target) { return Math.max(2, Math.floor(target / Math.max(a.w, a.h))); }
export function isoScale(a, target) { return Math.max(1.5, Math.min(9, target / (Math.max(a.w, a.h) * PIXEL_MM + BAR + POLE.h))); }
export { filament } from './mini.js';
