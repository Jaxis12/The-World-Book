// The Hall of Legends (#/players/legends): characters who fell or retired, with a eulogy.
// A character is in it while it has a legend (tidyLegend() in savedrules.js). It leaves its campaign's party, keeps its sheet, and can always come back.
// Everyone with a code can visit. Only its player and the DM can change an entry.
import { esc } from '../../../js/shared/text.js';
import { ask, say, icon, shrink, styles } from '../../../js/shared/ui.js';
import { blank } from './rules.js';
import { cloud } from '../../../js/shared/cloud.js';
import { book } from '../../../js/shared/saved.js';
import { store, rulesWith, limitOf } from './players.js';
import { ownEntry, theirEntry, lookUp, fellowPage } from './fellow.js';

const CANDLE = '<svg class="lg-mark" viewBox="0 0 24 32" aria-hidden="true"><path class="fire" d="M12 1c4 5 4.500 7 4.500 9a4.500 4.500 0 0 1-9 0C7.500 7 11 6 12 1z"/><path d="M8 17h8v12H8zM5 29h14v2H5zM11.400 13h1.200v4h-1.200z"/></svg>';
const STAR = '<svg class="lg-mark" viewBox="0 0 24 32" aria-hidden="true"><path d="M12 5l3 7.500 8 .600-6.100 5.200 1.900 7.800L12 21.900 5.200 26.100l1.900-7.800L1 13.100l8-.600z"/></svg>';
const boss = () => !cloud.who() || cloud.who().me.role === 'dm', SAID = { fallen: 'Fallen', retired: 'Retired' }, mark = l => (l.how === 'fallen' ? CANDLE : STAR);
/** Everyone in the hall, newest first, as fellow.js has them. mine: this person can change it. */
export function legends() {
  const own = store.all().filter(c => c.legend).map(c => ({ ...ownEntry(c.id), mine: true })), theirs = cloud.legends().filter(x => !own.some(o => o.id === x.id)).map(theirEntry).filter(e => e?.ch.legend);
  return [...own, ...theirs].sort((a, b) => b.ch.legend.at - a.ch.legend.at || a.ch.name.localeCompare(b.ch.name));
}
/** "Level 5 elf wizard" */
const lineOf = e => { if (!e.ch.cls) return e.ch.legend.line; const s = rulesWith(e.pack).resolve(e.ch); return `Level ${e.ch.level} ${[s.sp?.name, s.classLine].filter(Boolean).join(' ')}`; };
const campOf = ch => { const g = ch.camp && ch.camp !== 'main' && book.get(ch.camp); return g ? g.d.name : book.all('k').find(k => k.owner === 0)?.d.title || ''; };
const pictures = box => { for (const i of box.querySelectorAll('img[data-pic]')) book.picture(i.dataset.pic).then(u => { if (u) i.src = u; else i.remove(); }); };
/** What killed them, with a link when it's a monster in the book. */
const killer = (l, DB) => { if (l.how !== 'fallen' || !l.by) return ''; const n = l.by.toLowerCase().replace(/^(an?|the) /, ''), c = DB.list.find(x => x.name.toLowerCase() === n); const by = esc(l.by.replace(/^(An?|The|His|Her|Their|Its|One|Some) /, w => w.toLowerCase())); return `<p class="lg-by">Killed by ${c ? `<a href="#/m/${c.slug}">${by}</a>` : by}</p>`; };

/** Asks what to write. ch: the character, or null for someone who was never in this book. Resolves with { name, legend }, or null. */
async function write(ch) {
  const top = ch?.legend ? ch.legend.lv : limitOf(ch)?.lv;      // they're remembered at the level they played at
  await styles(); try { await book.ready(); } catch { /* the campaign's name just isn't filled in */ }
  const l = ch?.legend || { how: 'fallen', where: ch ? campOf(ch) : '' }, free = !ch?.cls, v = k => esc(l[k] || ''); let pic = l.pic || '';
  const f = await ask(ch?.legend ? `${ch.name || 'Their'}: Hall of Legends` : ch ? `${ch.name || 'This character'} joins the Hall of Legends` : 'Someone from before', `
    ${free ? `<label>Name <input name="name" maxlength="120" required value="${esc(ch?.name || '')}" autofocus></label><label>Who they were <input name="line" maxlength="160" value="${v('line')}" placeholder="Level 9 halfling rogue"></label>` : ''}
    <fieldset class="lg-how"><legend>What happened</legend><label class="tick"><input type="radio" name="how" value="fallen" ${l.how === 'retired' ? '' : 'checked'}> They died</label><label class="tick"><input type="radio" name="how" value="retired" ${l.how === 'retired' ? 'checked' : ''}> Their adventure ended</label></fieldset>
    <label class="lg-killer">What killed them <input name="by" maxlength="120" value="${v('by')}" placeholder="A gelatinous cube"></label>
    <label>How it ended <input name="end" maxlength="400" value="${v('end')}" placeholder="Held the bridge so the others could run"></label>
    <div class="row2"><label>Campaign <input name="where" maxlength="80" value="${v('where')}"></label><label>When <input name="when" maxlength="60" value="${v('when')}" placeholder="Session 14, or June 2025"></label></div>
    ${free ? `<label>Played by <input name="player" maxlength="40" value="${v('player')}"></label><label>What they carried <textarea name="gear" rows="3" maxlength="2000" placeholder="A dented shield, 50 feet of rope, no plan">${v('gear')}</textarea></label>` : ''}
    <label>Eulogy <textarea name="words" rows="6" maxlength="6000" placeholder="Their best moments, their worst ideas, their last words">${v('words')}</textarea></label>
    <fieldset class="facebox"><legend>Picture</legend><div></div></fieldset><p class="hint">Everyone with a code can read this${ch?.cls ? ' and see what they carried. Their sheet stays, and you can bring them back at any time' : ''}.</p>`, { yes: ch?.legend ? 'Save' : 'Add to the hall', wide: true, ready: x => {
    const died = () => { x.querySelector('.lg-killer').hidden = x.elements.how.value === 'retired'; }; died(); x.addEventListener('change', died);
    const box = x.querySelector('.facebox div'), show = () => { box.innerHTML = `${pic ? `<button type="button" class="on" aria-label="The picture"><img alt="" data-pic="${pic}"></button>` : ''}<button type="button" class="btn small" data-up>${icon('plus')} Pick a picture</button>${pic ? '<button type="button" class="linklike" data-no>No picture</button>' : ''}<input type="file" accept="image/*" hidden>`; pictures(box); };
    show(); box.addEventListener('click', e => { if (e.target.closest('[data-up]')) box.querySelector('input').click(); if (e.target.closest('[data-no]')) { pic = ''; show(); } });
    box.addEventListener('change', async e => { const file = e.target.files[0]; if (!file) return; try { pic = await book.addPicture((await shrink(file, 900, 300000)).blob); show(); } catch (z) { say(z.status === 0 ? 'No connection, so the picture couldn’t be saved.' : z.message); } });
  } }); if (!f) return null;
  const t = k => String(f.get(k) || '').trim(); return { name: free ? t('name') : ch.name, legend: { how: f.get('how') === 'retired' ? 'retired' : 'fallen', at: l.at || Date.now(), pic, ...(top ? { lv: top } : {}), ...Object.fromEntries(['when', 'where', 'line', 'player', 'by', 'end', 'gear', 'words'].map(k => [k, t(k)])) } };
}
/** Puts a character in the hall, or changes what it says there. True if something was saved. */
export async function honour(id) {
  const got = await write(store.get(id)), ch = got && store.get(id); if (!ch) return false;
  const isNew = !ch.legend; Object.assign(ch, got); if (!store.put(ch)) return false; say(isNew ? `${ch.name || 'They'} joined the Hall of Legends.` : 'Saved.'); return true;
}
/** Back to the living. */
async function back(id) {
  const name = store.get(id)?.name || 'This character'; if (!await ask(`Bring ${name} back?`, `<p>${esc(name)} leaves the hall and can play again. The eulogy and everything else written here is deleted.</p>`, { yes: 'Bring them back' })) return false;
  const ch = store.get(id); if (!ch) return false; delete ch.legend; if (!store.put(ch)) return false; say(`${name} is back.`); return true;
}
async function act(e, k) {
  if (k === 'edit') return honour(e.id); if (k === 'back') return back(e.id);
  if (k === 'cut' && await ask(`Delete ${e.ch.name}?`, '<p>They leave the hall, with everything written about them. This can’t be undone.</p>', { yes: 'Delete', danger: true })) { store.remove(e.id); return true; } return false;
}

const does = e => (e.mine ? `<p class="lg-do no-print"><button type="button" class="linklike" data-lg="edit">Change what it says</button> ${e.ch.cls ? '<button type="button" class="linklike" data-lg="back">Bring them back</button>' : '<button type="button" class="linklike danger" data-lg="cut">Delete</button>'}</p>` : '');
const meta = e => { const l = e.ch.legend, who = e.ch.cls ? e.name : l.player || e.name; return [who && `played by ${who}`, l.where, l.when].filter(Boolean).map(esc).join(' · '); };
const portrait = ({ DB, thumb }, e, n) => { const l = e.ch.legend; return `<div class="lg-pic${l.pic || DB.art[e.ch.look.mini] ? '' : ' none'}">${l.pic ? `<img alt="${esc(e.ch.name)}" data-pic="${l.pic}">` : e.ch.look.mini && DB.art[e.ch.look.mini] ? thumb(e.ch.look.mini, n) : mark(l)}</div>`; };

/** #/players/legends, and one of them at #/players/legends/<id>. make: gives a new character's number. */
export async function hallRoute(site, id, make) {
  const { view, setTitle } = site, here = location.hash, still = () => location.hash === here; try { await Promise.all([book.ready(), styles()]); } catch { /* pictures come later */ } if (!still()) return;
  if (id) {
    let e = lookUp(id); if (!e?.ch.legend && await cloud.fresh(0)) e = lookUp(id); if (!still()) return; const l = e?.ch.legend;
    if (!l) { setTitle('Hall of Legends'); view.innerHTML = '<section class="page"><h1>Not in the hall</h1><p>That character isn’t in the Hall of Legends, or came back from it.</p><p><a class="btn" href="#/players/legends">The Hall of Legends</a></p></section>'; return; }
    const root = fellowPage(site, e, { gone: true, back: '<a href="#/players/legends">Hall of Legends</a>', top: `<article class="lg-big ${l.how}">${portrait(site, e, 160)}<div><p class="lg-said">${mark(l)} ${SAID[l.how]}</p><h1>${esc(e.ch.name || 'No name')}</h1><p>${esc(lineOf(e))}</p><p class="hint">${meta(e)}</p>${killer(l, site.DB)}${l.end ? `<p class="lg-end">${esc(l.end)}</p>` : ''}${l.words ? `<h2>Eulogy</h2><p class="pre">${esc(l.words)}</p>` : ''}${!e.ch.cls && l.gear ? `<h2>What they carried</h2><p class="pre">${esc(l.gear)}</p>` : ''}${does(e)}</div></article>` });
    pictures(root); root.addEventListener('click', async x => { const k = x.target.closest('[data-lg]')?.dataset.lg; if (k && await act(e, k)) { if (k === 'edit') { if (still()) hallRoute(site, id, make); } else location.hash = '#/players/legends'; } }); return;
  }
  const list = legends(); setTitle('Hall of Legends');
  const plaque = e => { const l = e.ch.legend; return `<article class="lg ${l.how}" data-id="${e.id}">${portrait(site, e, 96)}<p class="lg-said">${mark(l)} ${SAID[l.how]}</p><h2><a href="#/players/legends/${e.id}">${esc(e.ch.name || 'No name')}</a></h2><p>${esc(lineOf(e))}</p><p class="hint">${meta(e)}</p>${killer(l, site.DB).replace(/<\/?a\b[^>]*>/g, '') || (l.end ? `<p class="lg-end">${esc(l.end)}</p>` : '')}</article>`; };
  view.innerHTML = `<section class="page players hall"><h1>Hall of Legends</h1><p class="lede small">The heroes who came before: those who fell, and those whose adventure is done. Press one to read their eulogy and see what they carried.</p>
    <p><button type="button" class="btn" data-lg="new">${icon('plus')} Add someone from before</button> <a class="btn" href="#/players">Players</a></p>
    ${list.length ? `<div class="lg-list">${list.map(plaque).join('')}</div>` : `<div class="card"><h2>Nobody here yet</h2><p>May it stay that way for a while. When a character dies or retires, press <b>Hall of Legends</b> on their sheet. ${boss() ? 'You and their player can both do that.' : 'Your DM can do it too.'}</p></div>`}</section>`;
  const root = view.firstElementChild; pictures(root);
  if (cloud.on()) cloud.fresh(5000).then(diff => { if (diff && still() && root.isConnected && !document.querySelector('dialog[open]')) hallRoute(site, id, make); });
  root.querySelector('[data-lg=new]').addEventListener('click', async () => { const got = await write(null); if (!got?.name) return; if (store.put({ ...blank(make()), ...got })) say(`${got.name} joined the Hall of Legends.`); if (still()) hallRoute(site, id, make); });
}
