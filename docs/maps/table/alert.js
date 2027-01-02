// "It's your turn": a word over the map, a short sound, and a sign in the browser's tab for whoever is looking somewhere else. The same, more quietly, when the table waits for a roll.
const $ = id => document.getElementById(id), KEY = 'worldbook.table.bell', PLAIN = 'Live table';
/** S: the table's state. h: { boss(), mine(f), still() }. */
export function alerts(S, h) {
  let on = true, air = null, turn = '', asks = new Set(), first = true; try { on = localStorage.getItem(KEY) !== 'off'; } catch { /* on, then */ } const box = Object.assign(document.createElement('div'), { id: 'mine', hidden: true }); box.setAttribute('role', 'status'); document.getElementById('map').append(box); let gone = 0;
  const bell = $('bell'), show = () => { bell.textContent = on ? '🔔 Turn sound' : '🔕 Turn sound off'; bell.setAttribute('aria-pressed', on); bell.title = on ? 'You hear a sound when it’s your turn. Press for silence' : 'No sound when it’s your turn. Press to hear it'; }; bell.onclick = () => { A.flip(); show(); }; show();
  addEventListener('pointerdown', () => { try { air ||= new AudioContext(); if (air.state === 'suspended') air.resume(); } catch { /* no sound here */ } }, true);      // browsers only allow sound once somebody has clicked
  /** A few soft notes, made here: no file to load. */
  const ring = notes => { A.rang = (A.rang || 0) + 1; if (!on || !air || air.state !== 'running') return; const t = air.currentTime + .02; notes.forEach((f, i) => { const o = air.createOscillator(), g = air.createGain(), at = t + i * .15; o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(.16, at + .015); g.gain.exponentialRampToValueAtTime(.001, at + .55); o.connect(g).connect(air.destination); o.start(at); o.stop(at + .6); }); };
  const away = () => document.hidden || !document.hasFocus(), title = t => { if (away()) document.title = `● ${t}`; }; for (const e of ['focus', 'visibilitychange']) addEventListener(e, () => { if (!away() && document.title.startsWith('●')) document.title = PLAIN; }, true);
  const word = t => { clearTimeout(gone); box.textContent = t; box.hidden = false; box.className = ''; void box.offsetWidth; box.className = h.still() ? 'still' : 'up'; gone = setTimeout(() => { box.hidden = true; }, 2600); };
  const A = { get on() { return on; }, flip() { on = !on; try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch { /* for now only */ } if (on) ring([660, 880]); },
    /** After every bit of news about the fight. */
    look(F) {
      if (!F || S.replay) return; const boss = h.boss(), me = S.me?.id, now = F.on && F.stage === 'on' ? F.now.filter(id => { const f = S.figs.get(id); return f && (boss ? f.owner === null : h.mine(f)); }) : [], k = now.length ? `${F.round}|${[...now].sort().join()}` : '', names = now.map(id => S.figs.get(id).name);
      const mine = new Set((F.asks || []).filter(a => a.for === me && !boss).map(a => a.id)), fresh = [...mine].some(id => !asks.has(id)); asks = mine;
      if (k && k !== turn) { if (!boss) { word(names.length > 1 ? `Your turn: ${names.join(' and ')}` : 'Your turn'); if (!first) ring([660, 880, 990]); title('Your turn'); } else if (away() && !first) { ring([520, 660]); title(`${names[0]}’s turn`); } } else if (fresh && !(k && k === turn)) { if (!first) ring([590]); title('Roll the dice'); } turn = k; first = false;
    } };
  return A;
}
