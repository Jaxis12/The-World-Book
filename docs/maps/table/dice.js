// Dice. The table rolls its own with the computer's good random numbers; a test can put its own dice in.
let next = n => { const top = Math.floor(4294967296 / n) * n, a = new Uint32Array(1); do crypto.getRandomValues(a); while (a[0] >= top); return 1 + (a[0] % n); };
export const setDice = f => { next = f; };
export const die = n => next(n);
export const parts = d => { const m = /^(\d+)d(\d+)$/.exec(d || ''); return m ? [Number(m[1]), Number(m[2])] : [0, 0]; };
/** "2d6" as a list of what came up. */
export const roll = d => { const [n, s] = parts(d); return Array.from({ length: n }, () => die(s)); };
export const sum = l => l.reduce((a, b) => a + b, 0), most = d => { const [n, s] = parts(d); return n * s; }, twice = d => { const [n, s] = parts(d); return n ? `${n * 2}d${s}` : ''; }, times = (d, k) => { const [n, s] = parts(d); return n ? `${n * k}d${s}` : ''; };
export const more = (d, e) => { const [n, s] = parts(d), [m, q] = parts(e); return n && s === q ? `${n + m}d${s}` : d || e; }, sign = n => (n < 0 ? `− ${-n}` : `+ ${n}`);
