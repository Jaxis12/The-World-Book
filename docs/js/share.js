// Character codes: the whole character squeezed into text, so it opens anywhere with no server.
// A code is a snapshot: after a change the character has a new code.
// WB1- is a character with one class. WB2- is the same with the other classes added at the end.
const LIMIT = 200000;
const ABIL = ['STR', 'DEX', 'CON', 'INT', 'WIS', 'CHA'];
const FIELDS = ['id', 'name', 'level', 'cls', 'subclass', 'background', 'species', 'lineage', 'size'];

const toText = b => btoa(Array.from(b, x => String.fromCharCode(x)).join('')).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const toBytes = t => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
async function pipe(bytes, through) {
  const reader = new Blob([bytes]).stream().pipeThrough(through).getReader(), parts = [];
  let n = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    n += value.length; if (n > LIMIT) throw new Error('too big');
    parts.push(value);
  }
  return new Uint8Array(await new Blob(parts).arrayBuffer());
}

/** choices: from Rules.resolve(), so picks that no longer count are left out. */
export async function encode(ch, choices) {
  const filled = o => Object.fromEntries(Object.entries(o || {}).filter(([k, v]) => v));
  const s = ch.scores, g = ch.gear;
  const data = [FIELDS.map(k => ch[k]), [s.method, ABIL.map(a => s.base[a] || 0), s.method === 'roll' ? s.rolled : []],
    ch.hp.mode === 'rolled' ? ch.hp.rolls : 0, Object.fromEntries(choices.filter(c => c.picked.length).map(c => [c.key, c.picked])),
    [g.cls, g.bg, g.bought, g.found, g.worn || 0, g.noShield ? 1 : 0], filled(ch.adj), filled(ch.details), filled(ch.look)], more = ch.multi || [];
  if (more.length) data.push(more.map(m => [m.cls, m.level, m.subclass]));
  return (more.length ? 'WB2-' : 'WB1-') + toText(await pipe(new TextEncoder().encode(JSON.stringify(data)), new CompressionStream('deflate-raw')));
}

export const isCode = text => /WB[12]-/.test(text);
/** The character in a code (or in a link that has one). Still needs tidy(). */
export async function decode(text) {
  const m = /WB[12]-([\w-]+)/.exec(String(text).replace(/\s+/g, ''));
  if (!m) throw new Error('That doesn’t look like a character code. Codes start with WB1- or WB2-.');
  try {
    const d = JSON.parse(new TextDecoder().decode(await pipe(toBytes(m[1]), new DecompressionStream('deflate-raw'))));
    const ch = Object.fromEntries(FIELDS.map((k, i) => [k, d[0][i]]));
    ch.scores = { method: d[1][0], base: Object.fromEntries(ABIL.map((a, i) => [a, d[1][1][i]]).filter(([, v]) => v)), rolled: d[1][2] };
    ch.hp = d[2] ? { mode: 'rolled', rolls: d[2] } : { mode: 'average', rolls: {} };
    ch.picks = d[3];
    const [cls, bg, bought, found, worn, noShield] = d[4];
    ch.gear = { cls, bg, bought, found, ...(worn ? { worn } : {}), ...(noShield ? { noShield: true } : {}) };
    [ch.adj, ch.details, ch.look] = [d[5], d[6], d[7]];
    ch.multi = (d[8] || []).map(([cls, level, subclass]) => ({ cls, level, subclass }));
    return ch;
  } catch { throw new Error('Part of that code is missing or changed. Copy the whole thing and try again.'); }
}
