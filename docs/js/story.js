// The story notebook, a rough version to try: bubbles inside bubbles, tied together with strings.
// Only the DM sees this page. For now it's kept in this browser and nothing is sent to players.
import { esc, crText } from './statblock.js';
import { download } from './themes.js';
import { isDM, gate } from './players.js';
import { cloud } from './cloud.js';
import { tidyStory, storyFor, spot } from './storydata.js';

const KEY = 'worldbook.story.v1';
export const TYPES = { place: 'Place', person: 'Person', group: 'Group', event: 'Event', item: 'Item' };
const EXAMPLE_PLAYERS = [{ id: 901, name: 'Player 1' }, { id: 902, name: 'Player 2' }];
const newId = () => Math.random().toString(36).slice(2, 9);

/** A made-up campaign, so there's something to click on. */
function example(players) {
  const p1 = players[0].id, b = {}, strings = [];
  const add = (id, up, type, name, x, y, r, see, text, secret = '', stat = '') => { b[id] = { id, up, type, name, x, y, r, see, text, secret, stat }; };
  add('town', '', 'place', 'Hollowmere', -0.45, 0.02, 0.34, 'all', 'A river town of mills and lanterns. Everyone knows everyone.', 'The mayor is paying the Lantern Order to look away.');
  add('inn', 'town', 'place', 'The Gilded Newt', -0.36, 0.02, 0.36, 'all', 'The only inn in town. Warm fire, thin soup.');
  add('marta', 'inn', 'person', 'Marta Quill', -0.3, 0.1, 0.34, 'all', 'The innkeeper. Remembers every face.', 'Keeps a ledger of who met whom. Wants out of the Order.', 'commoner');
  add('ledger', 'marta', 'item', 'The locked ledger', 0, 0.12, 0.42, 'none', '', 'Page 12 names the mayor.');
  add('cellar', 'inn', 'place', 'The cellar', 0.42, 0.1, 0.32, 'none', '', 'A tunnel behind the barrels leads to the old mill.');
  add('mill', 'town', 'place', 'The old mill', 0.4, 0.28, 0.27, 'all', 'Shut for years. Lights at night, they say.');
  add('rats', 'mill', 'group', 'The mill rats', 0, 0.1, 0.4, 'none', '', 'Nine of them, and far too clever.', 'giant-rat');
  add('bren', 'town', 'person', 'Captain Bren', 0.3, -0.38, 0.22, 'all', 'Runs the town guard. Tired, fair, bad at cards.', '', 'guard-captain');
  add('order', '', 'group', 'The Lantern Order', 0.42, -0.42, 0.2, 'all', 'They light the street lamps and ask for nothing.', 'They’re keeping something asleep under the peak.');
  add('peak', '', 'place', 'Cinder Peak', 0.45, 0.4, 0.3, 'none', '', 'Nobody has asked about the mountain yet.');
  add('wyrm', 'peak', 'person', 'Ashkaar', 0.28, 0.02, 0.36, 'none', '', 'Wakes at the end of the eclipse.', 'adult-red-dragon');
  add('home', 'peak', 'place', 'Fernwick', -0.4, 0.15, 0.34, [p1], 'Your home village. Goats, steep steps, and your aunt’s bakery.', 'On the dragon’s side of the mountain.');
  add('eclipse', '', 'event', 'The long eclipse', 0.02, -0.5, 0.15, 'all', 'Three days without sun, nine weeks from now.');
  const tie = (a, c, label, see = true) => strings.push({ a, b: c, label, see });
  tie('town', 'order', 'lights the lamps'); tie('marta', 'order', 'spies for', false); tie('bren', 'marta', 'old friends'); tie('order', 'eclipse', 'fears'); tie('eclipse', 'wyrm', 'wakes');
  return { v: 1, bubbles: b, strings };
}

export function storyRoute({ view, setTitle, DB }) {
  if (gate({ view, setTitle }, 'Story')) return;
  setTitle('Story');
  if (!isDM()) { view.innerHTML = '<section class="page"><h1>Story</h1><p>Your DM is still writing this part of the book. <a href="#/players">Back to Players</a>.</p></section>'; return; }
  const real = cloud.who()?.players || [], players = real.length ? real : EXAMPLE_PLAYERS;
  let S, kept = true;
  try { S = tidyStory(JSON.parse(localStorage.getItem(KEY))); } catch { S = null; }
  if (!S) S = example(players);
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); kept = true; } catch { kept = false; } root.querySelector('.st-said').textContent = kept ? '' : 'This browser couldn’t save that. Use "Save to a file".'; };

  let as = 'dm', sel = '', mode = 'map', M = null;
  const dm = () => as === 'dm', who = see => (see === 'all' ? 'Everyone' : Array.isArray(see) && see.length ? `Only ${see.map(id => players.find(p => p.id === id)?.name || 'a player who left').join(', ')}` : 'Only you');

  view.innerHTML = `<section class="page story">
    <div class="st-head"><h1>Story <span class="tag">rough version</span></h1>
      <label>See it as <select data-as><option value="dm">You, the DM</option>${players.map(p => `<option value="${p.id}">${esc(p.name)}</option>`).join('')}</select></label>
      <button class="btn small" data-do="mode">Show as a list</button>
      <label class="st-find">Find <input list="stNames" data-find placeholder="A name"><datalist id="stNames"></datalist></label>
      <button class="btn small primary" data-do="add" data-edit>Add a bubble</button></div>
    <div class="st-body"><div class="st-main"><nav class="st-crumbs" aria-label="Where you are"></nav>
        <div class="st-map"><svg role="group" aria-label="Story map"></svg><div class="st-zoom"><button data-do="in" aria-label="Zoom in">+</button><button data-do="out" aria-label="Zoom out">−</button></div></div>
        <div class="st-list" hidden></div></div>
      <aside class="st-panel" aria-label="The bubble you picked"></aside></div>
    <p class="hint st-key">Tap a bubble to read it, tap it again to go inside. Drag the background to move around, scroll or pinch to zoom, and drag a picked bubble to move it. A dashed edge or string means players can’t see it.</p>
    <p class="st-said" role="status"></p>
    <p class="st-foot"><button class="linklike" data-do="file">Save to a file</button> <button class="linklike" data-do="open">Open a file</button> <button class="linklike danger" data-do="clear">Start empty</button> <button class="linklike danger" data-do="example">Bring back the example</button><input type="file" accept=".json,application/json" hidden></p>
    <p class="hint">This try-out is kept in this browser only. Players can’t open it yet: “See it as” shows what they would get.</p>
  </section>`;
  const root = view.firstElementChild, $ = s => root.querySelector(s), svg = $('svg'), map = $('.st-map'), panel = $('.st-panel');

  // ---- where everything is. World units: the whole map is about 2 wide. cam.k is pixels per unit.
  const cam = { x: 0, y: 0, k: 300 };
  let W = 600, H = 400, drawn = [], frame = 0, anim = 0;
  const remodel = () => {
    M = storyFor(S, as); if (sel && !M.by[sel]) sel = '';
    const at = {}; at[''] = { x: 0, y: 0, r: 1 };
    const walk = up => (M.kids[up] || []).forEach(b => { const P = at[up]; at[b.id] = { x: P.x + b.x * P.r, y: P.y + b.y * P.r, r: b.r * P.r }; walk(b.id); });
    walk(''); M.at = at;
    $('#stNames').innerHTML = M.list.map(b => `<option value="${esc(b.name)}">`).join('');
  };
  const px = id => { const a = M.at[id]; return { x: (a.x - cam.x) * cam.k + W / 2, y: (a.y - cam.y) * cam.k + H / 2, r: a.r * cam.k }; };
  const wrap = (t, n) => { const out = ['']; for (const w of t.split(/\s+/)) { const l = out[out.length - 1]; if (l && (l + ' ' + w).length > n) out.push(w); else out[out.length - 1] = l ? `${l} ${w}` : w; } return out; };
  const OPEN = 110;      // a bubble this big (its radius in pixels) shows what's inside

  function draw() {
    frame = 0; if (!root.isConnected || mode !== 'map') return;
    W = map.clientWidth; H = map.clientHeight; svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    const focus = document.activeElement?.dataset?.b; drawn = [];
    const ups = id => { const out = [id]; while (M.by[id]) { id = M.by[id].up; out.push(id); } return out; };
    const shown = id => { let best = ''; for (const u of ups(id).reverse()) { if (u && px(M.by[u].up).r < OPEN && M.by[u].up) break; best = u; } return best; };
    const ties = {};
    for (const t of M.strings) {
      const a = shown(t.a), b = shown(t.b); if (!a || !b || a === b) continue;
      const A = ups(a), B = ups(b); if (A.includes(b) || B.includes(a)) continue;
      const meet = A.find(u => B.includes(u)), key = [a, b].sort().join();
      ((ties[meet] ||= {})[key] ||= { a, b, labels: [], see: false }).labels.push(t.label); if (t.see) ties[meet][key].see = true;
    }
    const line = ({ a, b, labels, see }) => {
      const p = px(a), q = px(b), d = Math.hypot(q.x - p.x, q.y - p.y); if (d < p.r + q.r + 2) return '';
      const ux = (q.x - p.x) / d, uy = (q.y - p.y) / d, x1 = p.x + ux * p.r, y1 = p.y + uy * p.r, x2 = q.x - ux * q.r, y2 = q.y - uy * q.r, gap = d - p.r - q.r, bend = Math.min(26, gap * 0.16), mx = (x1 + x2) / 2 - uy * bend, my = (y1 + y2) / 2 + ux * bend;
      const text = labels.filter(Boolean).join(', ');
      return `<path class="st-string${sel && (a === sel || b === sel) ? ' on' : ''}${see ? '' : ' secret'}" d="M${x1.toFixed(1)} ${y1.toFixed(1)}Q${mx.toFixed(1)} ${my.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}"/>${text && gap > text.length * 6 + 10 ? `<text class="st-tie" x="${((x1 + x2) / 4 + mx / 2).toFixed(1)}" y="${((y1 + y2) / 4 + my / 2 - 4).toFixed(1)}">${esc(text)}</text>` : ''}`;
    };
    const kids = up => {
      const strings = Object.values(ties[up] || {}).map(line).join('');
      return strings + (M.kids[up] || []).map(b => {
        const { x, y, r } = px(b.id); if (r < 2.5 || x + r < 0 || x - r > W || y + r < 0 || y - r > H) return '';
        drawn.push({ id: b.id, x, y, r });
        const inside = M.kids[b.id] || [], open = r >= OPEN, hidden = dm() && b.see === 'none', cls = `st-b t-${b.type}${hidden ? ' secret' : ''}${b.id === sel ? ' on' : ''}${open ? ' open' : ''}`;
        let label = '';
        if (open) {
          label = `<text class="st-name" x="${x}" y="${(y - r + Math.min(r * 0.2, 46)).toFixed(1)}" font-size="17">${esc(b.name)}</text>`;
          if (!inside.length && b.text) label += `<foreignObject x="${(x - r * 0.68).toFixed(1)}" y="${(y - r * 0.5).toFixed(1)}" width="${(r * 1.36).toFixed(1)}" height="${(r * 1.1).toFixed(1)}"><p xmlns="http://www.w3.org/1999/xhtml" class="st-in">${esc(b.text)}</p></foreignObject>`;
        } else if (r >= 20) {
          const fs = Math.max(10.5, Math.min(17, r * 0.24)), lines = wrap(b.name, Math.max(6, Math.floor((r * 1.75) / (fs * 0.54)))), more = r > 46 ? [TYPES[b.type] + (inside.length ? `, ${inside.length} inside` : '')] : [], top = y - ((lines.length + more.length * 0.8) * fs * 1.15) / 2 + fs * 0.9;
          if (r >= 30 || lines.length * fs < r * 2) label = `${lines.map((t, i) => `<text class="st-name" x="${x}" y="${(top + i * fs * 1.15).toFixed(1)}" font-size="${fs.toFixed(1)}">${esc(t)}</text>`).join('')}${more.map(t => `<text class="st-type" x="${x}" y="${(top + lines.length * fs * 1.15).toFixed(1)}" font-size="${Math.max(10, fs * 0.72).toFixed(1)}">${esc(t)}</text>`).join('')}`;
        }
        return `<g class="${cls}" data-b="${b.id}" tabindex="0" role="button" aria-label="${esc(`${b.name}, ${TYPES[b.type]}`)}"><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}"/>${label}</g>${open ? kids(b.id) : ''}`;
      }).join('');
    };
    svg.innerHTML = kids('') || `<text class="st-type" x="${W / 2}" y="${H / 2}" font-size="15">Nothing here yet</text>`;
    if (focus) svg.querySelector(`[data-b="${focus}"]`)?.focus({ preventScroll: true });
    crumbs();
  }
  const redraw = () => { if (!frame) frame = requestAnimationFrame(draw); };
  /** The bubble you're inside of: it holds the middle of the map and fills most of it. */
  const inside = () => drawn.filter(d => d.r > Math.min(W, H) * 0.36 && Math.hypot(d.x - W / 2, d.y - H / 2) < d.r).pop()?.id || '';
  let crumbAt = null;
  function crumbs() {
    const at = inside(), path = []; for (let id = at; id; id = M.by[id].up) path.unshift(M.by[id]);
    const key = path.map(b => b.id + b.name).join(); if (key === crumbAt) return; crumbAt = key;
    $('.st-crumbs').innerHTML = [`<button class="linklike" data-go="">The whole story</button>`, ...path.map(b => `<button class="linklike" data-go="${b.id}">${esc(b.name)}</button>`)].join(' › ');
  }
  const limits = () => { const r = M.list.map(b => M.at[b.id].r); return [Math.min(W, H) * 0.2, (Math.min(W, H) * 0.9) / Math.min(1, ...r)]; };
  function zoom(f, x = W / 2, y = H / 2) {
    cancelAnimationFrame(anim); const [lo, hi] = limits(), k = Math.max(lo, Math.min(hi, cam.k * f)), wx = cam.x + (x - W / 2) / cam.k, wy = cam.y + (y - H / 2) / cam.k;
    cam.k = k; cam.x = wx - (x - W / 2) / k; cam.y = wy - (y - H / 2) / k; redraw();
  }
  function fly(id, quick = false) {
    W = map.clientWidth || W; H = map.clientHeight || H; let to;
    if (id && M.at[id]) to = { x: M.at[id].x, y: M.at[id].y, k: (Math.min(W, H) * 0.46) / M.at[id].r };
    else {
      const t = M.kids[''] || [], x0 = Math.min(-0.2, ...t.map(b => b.x - b.r)), x1 = Math.max(0.2, ...t.map(b => b.x + b.r)), y0 = Math.min(-0.2, ...t.map(b => b.y - b.r)), y1 = Math.max(0.2, ...t.map(b => b.y + b.r));
      to = { x: (x0 + x1) / 2, y: (y0 + y1) / 2, k: 0.94 * Math.min(W / (x1 - x0), H / (y1 - y0)) };
    }
    cancelAnimationFrame(anim);
    if (quick || matchMedia('(prefers-reduced-motion: reduce)').matches) { Object.assign(cam, to); return redraw(); }
    const from = { ...cam }, t0 = performance.now(), z = Math.log(to.k / from.k);
    const step = now => {
      const t = Math.min(1, (now - t0) / 420), e = t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2;
      cam.k = from.k * Math.exp(z * e);
      const part = Math.abs(z) < 0.01 ? e : (1 - Math.exp(-z * e)) / (1 - Math.exp(-z));      // moves so the target stays steady while zooming
      cam.x = from.x + (to.x - from.x) * part; cam.y = from.y + (to.y - from.y) * part; draw();
      if (t < 1 && root.isConnected) anim = requestAnimationFrame(step);
    };
    anim = requestAnimationFrame(step);
  }

  // ---- fingers and mouse
  const pts = new Map(); let grab = null;
  const here = e => { const r = svg.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  const hit = p => [...drawn].reverse().find(d => Math.hypot(d.x - p.x, d.y - p.y) <= d.r)?.id || '';
  svg.addEventListener('pointerdown', e => {
    if (e.button) return; cancelAnimationFrame(anim); svg.setPointerCapture(e.pointerId); const p = here(e); pts.set(e.pointerId, p);
    if (pts.size === 1) { const id = hit(p); grab = { p, id, moved: false, drag: dm() && id && id === sel && px(id).r < Math.min(W, H) * 0.4 }; } else if (grab) { grab.moved = true; grab.drag = false; }
  });
  svg.addEventListener('pointermove', e => {
    if (!pts.has(e.pointerId) || !grab) return;
    const was = pts.get(e.pointerId), p = here(e);
    if (pts.size === 2) {
      const other = [...pts].find(([id]) => id !== e.pointerId)[1], d0 = Math.hypot(was.x - other.x, was.y - other.y), d1 = Math.hypot(p.x - other.x, p.y - other.y);
      pts.set(e.pointerId, p); cam.x -= (p.x - was.x) / 2 / cam.k; cam.y -= (p.y - was.y) / 2 / cam.k; if (d0 > 5) zoom(d1 / d0, (p.x + other.x) / 2, (p.y + other.y) / 2); return;
    }
    if (!grab.moved && Math.hypot(p.x - grab.p.x, p.y - grab.p.y) < 5) return;
    grab.moved = true; pts.set(e.pointerId, p);
    if (grab.drag) {
      const b = S.bubbles[grab.id], P = M.at[b.up]; b.x += (p.x - was.x) / cam.k / P.r; b.y += (p.y - was.y) / cam.k / P.r;
      const far = Math.hypot(b.x, b.y), max = b.up ? 0.97 - b.r : 4; if (far > max) { b.x *= max / far; b.y *= max / far; }
      remodel(); redraw(); return;
    }
    cam.x -= (p.x - was.x) / cam.k; cam.y -= (p.y - was.y) / cam.k; redraw();
  });
  const up = e => {
    if (!pts.delete(e.pointerId) || !grab) return;
    if (!pts.size) { const g = grab; grab = null; if (g.drag && g.moved) save(); if (!g.moved && e.type === 'pointerup') tap(g.id); }
  };
  svg.addEventListener('pointerup', up); svg.addEventListener('pointercancel', up);
  svg.addEventListener('wheel', e => { e.preventDefault(); const p = here(e); zoom(Math.exp(-e.deltaY * (e.deltaMode ? 0.05 : 0.0016)), p.x, p.y); }, { passive: false });
  svg.addEventListener('keydown', e => { const id = e.target.dataset?.b; if (id && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); tap(id); } });
  const tap = id => { if (!id) { pick(''); return; } if (id === sel) fly(id); else pick(id); };
  const pick = id => { sel = id; showPanel(); if (mode === 'map') redraw(); else list(); };

  // ---- the side panel
  const statLine = c => `CR ${crText(c)} · AC ${esc(String(Array.isArray(c.ac) ? c.ac[0]?.value ?? c.ac[0] : c.ac?.value ?? c.ac))} · HP ${esc(String(c.hp))}`;
  function showPanel() {
    const b = M.by[sel], o = S.bubbles[sel];
    if (!b) { panel.innerHTML = `<h2>${dm() ? 'Pick a bubble' : 'What this player can see'}</h2><p class="hint">${dm() ? 'Or add a new one. New bubbles go inside the one you’ve picked, and start hidden from players.' : `${M.list.length} of ${Object.keys(S.bubbles).length} bubbles. Tap one to read it.`}</p>`; return; }
    const ties = M.strings.map((t, i) => ({ t, i, other: t.a === sel ? t.b : t.b === sel ? t.a : '' })).filter(x => x.other), kids = M.kids[sel] || [];
    const tieList = ties.length ? `<h3>Strings</h3><ul class="st-ties">${ties.map(({ t, other }) => `<li><button class="linklike" data-go="${other}">${esc(M.by[other].name)}</button>${t.label ? ` <span class="hint">${esc(t.label)}</span>` : ''}${dm() ? ` <button class="linklike" data-tsee="${S.strings.indexOf(t)}" aria-label="${t.see ? 'Hide this string from players' : 'Let players see this string'}">${t.see ? 'Shared' : 'Hidden'}</button> <button class="linklike danger" data-cut="${S.strings.indexOf(t)}" aria-label="Cut the string to ${esc(M.by[other].name)}">Cut</button>` : ''}</li>`).join('')}</ul>` : '';
    const kidList = kids.length ? `<h3>Inside</h3><p>${kids.map(k => `<button class="linklike" data-go="${k.id}">${esc(k.name)}</button>`).join(', ')}</p>` : '';
    if (!dm()) { panel.innerHTML = `<h2>${esc(b.name)}</h2><p class="hint">${TYPES[b.type]}</p><p class="st-text">${esc(b.text || 'Nothing written here yet.')}</p>${tieList}${kidList}`; return; }
    const c = DB.bySlug[o.stat], below = id => [id, ...(M.kids[id] || []).flatMap(k => below(k.id))], mine = new Set(below(sel)), others = M.list.filter(x => !mine.has(x.id)).sort((x, y) => x.name.localeCompare(y.name));
    const some = Array.isArray(o.see);
    panel.innerHTML = `<form autocomplete="off">
      <label>Name <input name="name" value="${esc(o.name)}" maxlength="80"></label>
      <div class="row"><label>Kind <select name="type">${Object.entries(TYPES).map(([k, n]) => `<option value="${k}" ${k === o.type ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
      <label>Sits inside <select name="up"><option value="">The whole story</option>${others.map(x => `<option value="${x.id}" ${x.id === o.up ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label></div>
      <fieldset><legend>Who can see it</legend><label class="tick"><input type="radio" name="see" value="none" ${o.see === 'none' ? 'checked' : ''}> Only you</label> <label class="tick"><input type="radio" name="see" value="all" ${o.see === 'all' ? 'checked' : ''}> Everyone</label> <label class="tick"><input type="radio" name="see" value="some" ${some ? 'checked' : ''}> Some players</label>
        <div class="st-some" ${some ? '' : 'hidden'}>${players.map(p => `<label class="tick"><input type="checkbox" name="pl" value="${p.id}" ${some && o.see.includes(p.id) ? 'checked' : ''}> ${esc(p.name)}</label>`).join(' ')}</div></fieldset>
      <label>What players can read <textarea name="text" rows="4">${esc(o.text)}</textarea></label>
      <label>Your notes, never shown to players <textarea name="secret" rows="4">${esc(o.secret)}</textarea></label>
      <label>Stat block <input name="stat" list="stStats" value="${esc(c?.name || '')}" placeholder="A monster or NPC"></label><datalist id="stStats">${DB.list.map(x => `<option value="${esc(x.name)}">`).join('')}</datalist>
      <p class="st-stat">${c ? `${statLine(c)} · <a href="#/m/${c.slug}">Open the stat block</a>` : ''}</p></form>
      ${tieList}<form class="st-newtie"><label>Tie a string to <select name="to"><option value="">Pick a bubble</option>${M.list.filter(x => x.id !== sel).sort((x, y) => x.name.localeCompare(y.name)).map(x => `<option value="${x.id}">${esc(x.name)}</option>`).join('')}</select></label><label>Why <input name="label" maxlength="40" placeholder="owes money to"></label><button class="btn small">Tie it</button></form>
      ${kidList}<p class="st-do"><button class="btn small" data-do="add">Add one inside</button> <button class="btn small" data-go="${sel}">Go inside</button> <button class="linklike danger" data-do="del">Delete</button></p>`;
  }
  panel.addEventListener('input', e => {
    const o = S.bubbles[sel], f = e.target.form; if (!o || !f || f.classList.contains('st-newtie')) return;
    const n = e.target.name;
    if (['name', 'text', 'secret', 'type'].includes(n)) o[n] = e.target.value;
    if (n === 'see' || n === 'pl') { const v = f.elements.see.value; f.querySelector('.st-some').hidden = v !== 'some'; o.see = v === 'some' ? [...f.querySelectorAll('[name=pl]:checked')].map(x => Number(x.value)) : v; }
    if (n === 'stat') { const c = DB.list.find(x => x.name.toLowerCase() === e.target.value.trim().toLowerCase()); o.stat = c?.slug || ''; f.querySelector('.st-stat').innerHTML = c ? `${statLine(c)} · <a href="#/m/${c.slug}">Open the stat block</a>` : e.target.value.trim() ? 'No creature with that name in the book.' : ''; }
    if (n === 'up') { o.up = e.target.value; Object.assign(o, spot(Object.values(S.bubbles).filter(x => x.up === o.up && x !== o), !!o.up)); }
    save(); remodel(); if (n === 'up') { showPanel(); fly(o.up); } else if (mode === 'map') redraw(); else list();
  });
  panel.addEventListener('submit', e => {
    e.preventDefault(); if (!e.target.classList.contains('st-newtie')) return;
    const f = new FormData(e.target), to = f.get('to'); if (!to) return;
    S.strings.push({ a: sel, b: to, label: String(f.get('label') || '').trim(), see: false }); changed();
  });

  // ---- the list: the same notes without the map
  function list() {
    const row = b => `<li><button class="linklike${b.id === sel ? ' on' : ''}" data-pick="${b.id}">${esc(b.name || 'No name')}</button> <span class="hint">${TYPES[b.type]}${dm() ? ` · ${esc(who(b.see))}` : ''}</span>${M.kids[b.id] ? `<ul>${M.kids[b.id].map(row).join('')}</ul>` : ''}</li>`;
    $('.st-list').innerHTML = M.list.length ? `<ul>${(M.kids[''] || []).map(row).join('')}</ul>` : '<p class="none">Nothing here yet.</p>';
  }
  const refresh = () => { remodel(); showPanel(); if (mode === 'map') redraw(); else list(); };
  const changed = () => { save(); refresh(); };

  root.addEventListener('change', async e => {
    if (e.target.matches('[data-as]')) { as = e.target.value === 'dm' ? 'dm' : Number(e.target.value); root.querySelectorAll('[data-edit]').forEach(x => { x.hidden = !dm(); }); refresh(); fly('', true); }
    if (e.target.matches('[data-find]')) { const b = M.list.find(x => x.name.toLowerCase() === e.target.value.trim().toLowerCase()); if (b) { e.target.value = ''; pick(b.id); if (mode === 'map') fly(b.id); } }
    if (e.target.type === 'file') {
      try { const o = tidyStory(JSON.parse(await e.target.files[0].text())); if (!o) throw 0; S = o; sel = ''; changed(); fly(''); } catch { $('.st-said').textContent = 'That isn’t a story file.'; }
      e.target.value = '';
    }
  });
  root.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if ('go' in d) { if (d.go) pick(d.go); if (mode === 'map') fly(d.go); }
    if (d.pick) pick(d.pick);
    if (d.tsee) { const t = S.strings[Number(d.tsee)]; t.see = !t.see; changed(); }
    if (d.cut) { S.strings.splice(Number(d.cut), 1); changed(); }
    if (d.do === 'in') zoom(1.5); if (d.do === 'out') zoom(1 / 1.5);
    if (d.do === 'mode') { mode = mode === 'map' ? 'list' : 'map'; b.textContent = mode === 'map' ? 'Show as a list' : 'Show as bubbles'; map.hidden = $('.st-crumbs').hidden = $('.st-key').hidden = mode !== 'map'; $('.st-list').hidden = mode === 'map'; refresh(); }
    if (d.do === 'add') {
      const id = newId(), upId = sel || (mode === 'map' ? inside() : ''), sibs = Object.values(S.bubbles).filter(x => x.up === upId);
      S.bubbles[id] = { id, up: upId, type: 'place', name: 'New bubble', text: '', secret: '', stat: '', see: 'none', ...spot(sibs, !!upId) }; sel = id; changed(); if (mode === 'map') fly(upId);
      const n = panel.querySelector('[name=name]'); n.focus(); n.select();
    }
    if (d.do === 'del') {
      const below = id => [id, ...Object.values(S.bubbles).filter(x => x.up === id).flatMap(x => below(x.id))], gone = new Set(below(sel));
      if (!confirm(`Delete ${S.bubbles[sel].name || 'this bubble'}${gone.size > 1 ? ` and the ${gone.size - 1} inside it` : ''}? This can’t be undone.`)) return;
      const upId = S.bubbles[sel].up; gone.forEach(id => { delete S.bubbles[id]; }); S.strings = S.strings.filter(t => !gone.has(t.a) && !gone.has(t.b)); sel = ''; changed(); if (mode === 'map') fly(upId);
    }
    if (d.do === 'file') download(new Blob([JSON.stringify({ format: 'world-book-story', ...S }, null, 1)], { type: 'application/json' }), 'world-book-story.json');
    if (d.do === 'open') $('input[type=file]').click();
    if (d.do === 'clear' || d.do === 'example') { if (!confirm('This replaces the story in this browser. Save it to a file first if you want to keep it. Go on?')) return; S = d.do === 'clear' ? { v: 1, bubbles: {}, strings: [] } : example(players); sel = ''; changed(); fly('', true); }
  });
  const ro = new ResizeObserver(() => { if (root.isConnected) redraw(); else ro.disconnect(); }); ro.observe(map);
  remodel(); showPanel(); fly('', true);
}
