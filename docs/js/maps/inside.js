// The World Book in a window over the live table (?inside=1): each fight in the DM's notes gets buttons that bring its monsters out on the board that's open. The table's side of it: docs/maps/table/link.js.
import { entry, fightsOf } from './campmaps.js';
import { icon } from '../shared/ui.js';

const table = () => { try { const t = window.parent !== window && window.parent.worldbookTable; return t && t.ready ? t : null; } catch { return null; } };      // somebody else's page around ours: not a table
/** spots: the place of each fight in the panel, with its number in data-onmap. from: the ready-made campaign this one was made from. */
export async function fightHere(S, id, spots, from) {
  const T = table(); if (!T || T.game !== 'dnd' || T.camp !== (S.camp || 'main')) return; const list = await fightsOf(from), b = S.by.get(id); if (!b) return;
  for (const s of spots) {
    if (!s.isConnected) continue; const i = Number(s.dataset.onmap), f = b.d.fights?.[i], e = entry(list, b, i); if (!f || f.done) continue;
    const what = e ? { map: e.map.split('/').at(-1), foes: e.foes || [], waves: e.waves || [e.wave || 0] } : { refs: (f.foes || []).map(x => ({ ref: x.ref, n: x.n || 1 })) }, box = document.createElement('div'); box.className = 'fg-map'; let was = '';
    const draw = () => {
      if (!box.isConnected && was) return off(); const t = table(), l = t?.fight(what); let h = '';
      if (l && (l.here || e)) { const n = l.hide.length, m = l.show.length, go = (k, w, main, tip = '') => `<button type="button" class="btn small${main ? ' primary' : ''}" data-tb="${k}" title="${tip}">${w}</button>`;
        h = !l.here ? '<p>This fight is on another map than the one that’s open.</p>' : `<p>${n ? `<b>${n} on the open map, hidden from players.</b>` : m ? `<b>${m === 1 ? 'It’s' : `All ${m} are`} out on the map.</b>` : 'Nobody of this fight is on the open map yet.'}${n && m ? ` ${m} already out.` : ''}${l.fog ? ` ${l.fog} of them can’t be seen from where the party stands.` : ''}</p><div>${n ? `${go('show', t.fighting ? 'Reveal, and into the fight' : 'Reveal', !t.fighting ? 0 : 1, 'Players see them at once')}${t.fighting ? '' : go('start', `${icon('swords')} Reveal and roll initiative`, 1, 'They come out, and the fight begins')}` : m && !t.fighting ? go('start', `${icon('swords')} Roll initiative`, 1) : ''}${l.later.length ? go('more', 'Bring the next group', !n && !m, 'Some of them only come later in this fight') : ''}${n || m ? go('go', 'Find them') : ''}${m && !t.fighting ? go('hide', 'Hide again') : ''}</div>`; }
      box.classList.toggle('here', !!l?.here && !!(l.hide.length || l.show.length)); if (h !== was) { box.innerHTML = h; was = h; }
    };
    const off = T.listen(draw); box.addEventListener('click', q => { const k = q.target.closest('[data-tb]')?.dataset.tb, t = table(); if (!k || !t) return; if (k === 'show' || k === 'start') t.show(what, k === 'start'); else t[k](what); }); s.closest('.fg').querySelector('ul.fg-foes').after(box); draw();
  }
}
