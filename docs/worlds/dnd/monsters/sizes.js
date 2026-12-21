// The sizes of creatures, and how big a mini of each size is drawn.

export const SIZES = ['Tiny', 'Small', 'Medium', 'Large', 'Huge', 'Gargantuan'];
export const BASE_IN = { Tiny: 1, Small: 1, Medium: 1, Large: 2, Huge: 3, Gargantuan: 4 };
// keep in step with GEN_WIDTH / GEN_HEIGHT in scripts/wb_common.py
export const GEN_WIDTH = { Tiny: 32, Small: 32, Medium: 32, Large: 64, Huge: 96, Gargantuan: 128 };
export const GEN_HEIGHT = { Tiny: 20, Small: 26, Medium: 32, Large: 64, Huge: 96, Gargantuan: 128 };
export function crNum(c) { return c.cr ?? 0; }
export function linkTo(slug) { return `${location.origin}${location.pathname}#/m/${slug}`; }
