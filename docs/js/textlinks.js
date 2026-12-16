// Names in text turn into links, like Wikipedia: write "Marta Quill" anywhere and it opens her bubble.
// Only bubbles the reader can see count, so a hidden name is never given away. No page code at the top, so Node can test findLinks().
import { esc } from './statblock.js';
import { webLink, TYPES, COLORS } from './itemrules.js';

const plainWord = t => t.toLowerCase().replace(/[’']/g, '’').replace(/\s+/g, ' ').trim();
const rx = t => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/[’']/g, '[’\']').replace(/\s+/g, '\\s+');
/** Every name a bubble answers to: its name, its other names, and either of those without "The". */
export const namesOf = b => [...new Set([b.d.name, ...b.d.aka.split(',')].map(x => x.trim()).filter(x => x.length > 1 && !/^new bubble$/i.test(x)).flatMap(x => { const short = x.replace(/^the\s+/i, ''); return short !== x && short.length > 2 ? [x, short] : [x]; }))];

/** What text can link to. bubbles: the ones this person can see. */
export function linkIndex(bubbles) {
  const to = new Map();
  for (const b of bubbles) for (const n of namesOf(b)) { const k = plainWord(n); if (!to.has(k)) to.set(k, []); to.get(k).push({ id: b.id, name: n }); }
  const all = [...to.values()].map(x => x[0].name).sort((a, b) => b.length - a.length);
  return { to, find: all.length ? new RegExp(`(?<![\\p{L}\\p{N}])(?:${all.map(rx).join('|')})(?![\\p{L}\\p{N}]|[’'](?!s\\b)\\p{L})`, 'giu') : null };
}
/** Splits text into plain pieces and links: [{t}, {t, id}, {t, url}, {t, make}]. self: a bubble that doesn't link to itself. near: picks between two bubbles with one name. */
export function findLinks(text, index, self = '', near = null) {
  const out = [], add = p => { const last = out[out.length - 1]; if (Object.keys(p).length === 1 && last && Object.keys(last).length === 1) last.t += p.t; else if (p.t) out.push(p); };
  const pick = hits => (hits.length > 1 && near ? near(hits) : hits[0]);
  const names = t => {
    if (!index.find) return add({ t });
    let at = 0; index.find.lastIndex = 0;
    for (const m of t.matchAll(index.find)) {
      // A one-word name with a capital ("Hope") needs the capital in the text too, so ordinary words stay ordinary.
      const hits = (index.to.get(plainWord(m[0])) || []).filter(h => /\s/.test(h.name) || h.name[0] === h.name[0].toLowerCase() || m[0][0] === m[0][0].toUpperCase()), hit = hits.length && pick(hits);
      if (!hit || hits.some(h => h.id === self)) continue;
      add({ t: t.slice(at, m.index) }); add({ t: m[0], id: hit.id }); at = m.index + m[0].length;
    }
    add({ t: t.slice(at) });
  };
  let at = 0;
  for (const m of text.matchAll(/\[\[([^[\]|\n]{1,80})(?:\|([^[\]\n]{1,120}))?\]\]|https?:\/\/[^\s<>"]+[^\s<>".,;:!?)’'\]]/g)) {
    names(text.slice(at, m.index)); at = m.index + m[0].length;
    if (!m[1]) { const url = webLink(m[0]); add(url ? { t: m[0], url } : { t: m[0] }); continue; }
    const hits = index.to.get(plainWord(m[1])), said = (m[2] || m[1]).trim();
    add(hits ? { t: said, id: pick(hits).id } : { t: said, make: m[1].trim() });
  }
  names(text.slice(at)); return out;
}

/** Puts the links into an element that already has its text (formatted or not). creature(name): a stat block's address, for [[Owlbear]]. */
export function linkUp(el, index, { self, near, creature = () => '', canMake = false } = {}) {
  const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, n => (n.parentElement.closest('a, button, textarea') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT)), nodes = [];
  while (walk.nextNode()) nodes.push(walk.currentNode);
  for (const n of nodes) {
    const parts = findLinks(n.data, index, self, near); if (parts.every(p => Object.keys(p).length === 1)) continue;
    n.replaceWith(...parts.map(p => {
      if (p.id) { const a = document.createElement('a'); a.className = 'wl'; a.href = `#/story/b/${p.id}`; a.dataset.wl = p.id; a.textContent = p.t; return a; }
      if (p.url) { const a = document.createElement('a'); a.href = p.url; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.textContent = p.t.replace(/^https?:\/\/(www\.)?/, '').slice(0, 60); return a; }
      if (p.make) {
        const c = creature(p.make); if (c) { const a = document.createElement('a'); a.href = c; a.textContent = p.t; return a; }
        if (!canMake) return document.createTextNode(p.t);
        const b = document.createElement('button'); b.type = 'button'; b.className = 'wl new'; b.dataset.make = p.make; b.title = `There’s no bubble called ${p.make} yet. Make one`; b.textContent = p.t; return b;
      }
      return document.createTextNode(p.t);
    }));
  }
  return el;
}

const textOf = it => (it.kind === 'b' ? [it.d.text, it.d.secret || ''] : [it.d.title, it.d.text, ...(it.d.items || []).map(i => i.t)]).filter(Boolean);
/** Who mentions whom: a map from a bubble's id to the items that name it, each with the words around it. */
export function mentions(items, index, near) {
  const out = new Map();
  for (const it of items) {
    if (it.kind !== 'b' && it.kind !== 'p') continue; const seen = new Set();
    for (const t of textOf(it)) {
      let at = 0; for (const p of findLinks(t, index, it.kind === 'b' ? it.id : '', near && (h => near(h, it)))) {
        if (p.id && !seen.has(p.id)) { seen.add(p.id); if (!out.has(p.id)) out.set(p.id, []); const i = Math.max(0, t.indexOf(p.t, Math.max(0, at - 4))), a = Math.max(0, i - 50), b = i + p.t.length + 60; out.get(p.id).push({ it, said: `${a ? '…' : ''}${t.slice(a, b).replace(/[*_#]|\[\[|\]\]/g, '').replace(/\s+/g, ' ')}${b < t.length ? '…' : ''}` }); }
        at += p.t.length;
      }
    }
  }
  return out;
}

// ---- the little card that shows when you point at a link
let card = null, timer = 0;
export function previews(root, look) {
  const hide = () => { clearTimeout(timer); card?.remove(); card = null; };
  const show = a => {
    hide(); const b = look(a.dataset.wl); if (!b) return;
    card = document.createElement('div'); card.className = 'wl-card'; card.setAttribute('role', 'tooltip'); card.style.setProperty('--c', COLORS[b.d.color] || 'var(--rule)');
    const t = b.d.text.replace(/[*_#]|\[\[|\]\]/g, '').trim();
    card.innerHTML = `<b>${esc(b.d.name)}</b><small>${TYPES[b.d.type]}</small><p>${t ? esc(t.slice(0, 220)) + (t.length > 220 ? '…' : '') : 'Nothing written here yet.'}</p>`;
    document.body.append(card);
    const r = a.getBoundingClientRect(), c = card.getBoundingClientRect(), below = r.bottom + c.height + 12 < innerHeight;
    card.style.left = `${Math.max(8, Math.min(innerWidth - c.width - 8, r.left))}px`; card.style.top = `${below ? r.bottom + 6 : Math.max(8, r.top - c.height - 6)}px`;
  };
  root.addEventListener('pointerover', e => { const a = e.target.closest?.('a[data-wl]'); if (a && e.pointerType === 'mouse') { clearTimeout(timer); timer = setTimeout(() => a.isConnected && show(a), 280); } });
  root.addEventListener('pointerout', e => { if (e.target.closest?.('a[data-wl]')) hide(); });
  root.addEventListener('focusin', e => { const a = e.target.closest?.('a[data-wl]'); if (a?.matches(':focus-visible')) show(a); });
  root.addEventListener('focusout', hide); root.addEventListener('click', hide, true); root.addEventListener('pointerdown', hide, true); window.addEventListener('hashchange', hide);
}
