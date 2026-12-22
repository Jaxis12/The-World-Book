// The DM's screen on the shelf: the players, their codes, and which campaigns they can make characters for.
import { esc } from '../shared/text.js';
import { cloud } from '../shared/cloud.js';
import { ask, styles } from '../shared/ui.js';
import { BOOKS } from './books.js';

/** w: the world whose campaigns are shown (its pages.js). Resolves when it's closed. */
export async function access(w) {
  await styles(); let camps = await w.campaigns(), said = ''; const all = () => cloud.who()?.players || [], everyone = () => all().map(p => p.id), link = `${location.origin}${location.pathname.replace(/index\.html$/, '')}`;
  const row = p => `<div class="ac-pl" data-p="${p.id}"><div class="ac-who"><label>Name <input data-k="name" maxlength="40" value="${esc(p.name)}"></label><label>Sign-in code <input data-k="code" maxlength="40" autocomplete="off" value="${esc(w.showCode(p.code))}" placeholder="No code: can’t sign in"></label><button type="button" class="btn small" data-a="save">Save</button><button type="button" class="btn small" data-a="new">New code</button>${p.code ? '<button type="button" class="btn small" data-a="copy">Copy an invitation</button>' : ''}<button type="button" class="linklike danger" data-a="drop">Remove</button></div>
    <fieldset><legend>Books</legend><label class="tick"><input type="checkbox" data-full ${p.full ? 'checked' : ''}> Full access: the races, classes, spells, feats, items and monster stat blocks from your books. Never what’s only for you.</label></fieldset>
    <fieldset><legend>World Books</legend><label class="tick"><input type="checkbox" checked disabled> Dungeons &amp; Dragons</label>${BOOKS.filter(b => b.locked).map(b => `<label class="tick"><input type="checkbox" data-game="${b.id}" ${(p.games || []).includes(b.id) ? 'checked' : ''}> ${esc(b.name)}: its characters, voyages and book</label>`).join('')}</fieldset>
    ${camps.length ? `<fieldset><legend>Can play in</legend>${camps.map((c, i) => `<label class="tick"><input type="checkbox" data-c="${i}" ${!c.who || c.who.includes(p.id) ? 'checked' : ''}> ${esc(c.name)}${c.over ? ' <small>finished</small>' : ''}</label>`).join('')}</fieldset>` : ''}</div>`;
  const body = () => `<p class="ac-said" role="status">${esc(said)}</p>${all().map(row).join('') || '<p>No players yet.</p>'}
    <div class="ac-pl" data-p="0"><div class="ac-who"><label>New player <input data-k="name" maxlength="40" placeholder="Name"></label><label>Their code <input data-k="code" maxlength="40" autocomplete="off" value="${w.randomCode()}"></label><button type="button" class="btn small primary" data-a="save">Add player</button></div></div>
    <p class="hint">${camps.length ? 'Ticks are saved at once.' : 'Campaigns show up here once you’ve made one.'} Under World Books you tick which books each player can open.</p>`;
  await ask('Players and access', '<div class="ac"></div>', { yes: '', wide: true, ready: (f, d) => {
    const box = f.querySelector('.ac'), draw = t => { said = t; box.innerHTML = body(); }; draw('');
    f.addEventListener('submit', e => e.preventDefault());
    f.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.dataset.k) { e.preventDefault(); e.target.closest('.ac-pl').querySelector('[data-a=save]').click(); } });
    box.addEventListener('change', async e => {
      if (e.target.dataset.game) { const id = Number(e.target.closest('.ac-pl').dataset.p), p = all().find(x => x.id === id), on = e.target.checked, g = e.target.dataset.game, n = BOOKS.find(b => b.id === g).name; e.target.disabled = true; try { await cloud.setGame(id, g, on); box.querySelector('.ac-said').textContent = `${p.name} ${on ? 'can open' : 'can’t open'} ${n} now.`; } catch (x) { e.target.checked = !on; box.querySelector('.ac-said').textContent = x.status === 0 || !x.status ? 'No connection, so nothing was changed.' : x.message; } e.target.disabled = false; return; }
      if ('full' in e.target.dataset) { const id = Number(e.target.closest('.ac-pl').dataset.p), p = all().find(x => x.id === id), on = e.target.checked; e.target.disabled = true; try { await cloud.setFull(id, on); box.querySelector('.ac-said').textContent = `${p.name} ${on ? 'has full access now' : 'sees only the free rules now'}.`; } catch (x) { e.target.checked = !on; box.querySelector('.ac-said').textContent = x.message; } e.target.disabled = false; return; }
      const i = e.target.dataset.c; if (i === undefined) return; const id = Number(e.target.closest('.ac-pl').dataset.p), c = camps[+i]; c.who = w.putIn(c, id, e.target.checked, everyone());
      box.querySelector('.ac-said').textContent = `${all().find(p => p.id === id).name} ${e.target.checked ? 'can play in' : 'is out of'} ${c.name}.`;
    });
    box.addEventListener('click', async e => {
      const b = e.target.closest('[data-a]'); if (!b) return; const r = b.closest('.ac-pl'), id = Number(r.dataset.p), p = all().find(x => x.id === id), [name, code] = ['name', 'code'].map(k => r.querySelector(`[data-k=${k}]`)), tell = t => { box.querySelector('.ac-said').textContent = t; };
      const does = async (g, done) => { b.disabled = true; try { await g(); camps = await w.campaigns(); draw(done()); } catch (x) { tell(x.status === 0 || !x.status ? 'No connection, so nothing was changed.' : x.message); b.disabled = false; } };
      if (b.dataset.a === 'new') { code.value = w.randomCode(); tell('Press Save to use the new code. The old one stops working then.'); }
      if (b.dataset.a === 'copy') { const t = `Hi ${p.name}! Your code for our table is ${w.showCode(p.code)}\nOpen ${link}\nType the code and press "Sign in".`; try { await navigator.clipboard.writeText(t); tell('Copied. Paste it in a message to them.'); } catch { tell(t); } }
      if (b.dataset.a === 'save') { if (!name.value.trim()) { tell('Type a name first.'); return name.focus(); } const n = name.value.trim(), k = code.value.trim(); await does(() => cloud.savePlayer(id, n, k), () => (id ? `Saved ${n}.` : `Added ${n}. Their code is ${w.showCode(k.replace(/[\s-]/g, ''))}.`)); }
      if (b.dataset.a === 'drop' && confirm(`Remove ${p.name}? Their code stops working, and their own notes, bubbles and bookmarks are deleted.`)) await does(() => cloud.removePlayer(id), () => `Removed ${p.name}.`);
    });
  } });
}
