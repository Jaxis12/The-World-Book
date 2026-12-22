// Money as the coins it is. Amounts are kept in gold pieces; shown as GP, SP and CP, never as a fraction of a gold piece.
/** 71.35 → "71 GP, 3 SP, 5 CP"; 0.5 → "5 SP"; 0 → "0 GP". */
export const coins = n => { if (n < 0) return `−${coins(-n)}`; const cp = Math.round((Number(n) || 0) * 100), g = Math.floor(cp / 100), s = Math.floor((cp % 100) / 10), c = cp % 10; return [g && `${g.toLocaleString('en')} GP`, s && `${s} SP`, c && `${c} CP`].filter(Boolean).join(', ') || '0 GP'; };
