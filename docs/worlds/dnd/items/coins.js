// Money. All sums, prices times counts and splits are worked out in whole copper pieces, and only turned into coins to be shown:
// 7135 copper is "71 GP, 3 SP, 5 CP". Never a fraction of a gold piece, never a fraction of a copper.
// Prices in the books and the item library are written in gold pieces (0.02 is 2 CP); cp() turns them into copper on the way in.

/** Copper in one of each coin. */
export const RATE = { pp: 1000, gp: 100, ep: 50, sp: 10, cp: 1 };
/** A price in gold pieces as whole copper: 1.5 → 150. */
export const cp = gp => Math.round((Number(gp) || 0) * 100);
/** Whole copper as the coins it is: 7135 → "71 GP, 3 SP, 5 CP"; 0 → "0 GP". Platinum and electrum are left as gold and silver. */
export const cpText = n => { n = Math.round(Number(n) || 0); if (n < 0) return `−${cpText(-n)}`; const g = Math.floor(n / 100), s = Math.floor((n % 100) / 10), c = n % 10; return [g && `${g.toLocaleString('en')} GP`, s && `${s} SP`, c && `${c} CP`].filter(Boolean).join(', ') || '0 GP'; };
/** An amount in gold pieces as coins: 71.35 → "71 GP, 3 SP, 5 CP". */
export const coins = gp => cpText(cp(gp));
/** n equal shares of some copper, each rounded up to the next whole copper: 100 among 3 is 34 each. */
export const share = (n, among) => (among > 0 ? Math.ceil(Math.max(0, n) / among) : 0);
/** Boxes for each kind of coin, for a dialog. name: what the fields start with. */
export const coinFields = (name = 'c', start = {}) => `<div class="row5 coin-boxes">${Object.keys(RATE).map(k => `<label>${k.toUpperCase()} <input type="number" name="${name}-${k}" min="0" step="1" value="${start[k] || 0}" inputmode="numeric"></label>`).join('')}</div>`;
/** What was typed in those boxes, in copper. */
export const readCoins = (form, name = 'c') => Object.entries(RATE).reduce((t, [k, v]) => t + Math.max(0, Math.round(Number(form.get(`${name}-${k}`)) || 0)) * v, 0);
/** Copper as start values for coinFields: 7135 → { gp: 71, sp: 3, cp: 5 }. */
export const asFields = n => ({ gp: Math.floor(n / 100), sp: Math.floor((n % 100) / 10), cp: n % 10 });
