// The finished character sheet, on screen and on paper, and the "make it a mini" page.
import { esc } from '../../../js/shared/text.js';
import { download } from '../../../js/minis/themes.js';
import { ABIL, ABIL_NAME, MAX_LEVEL, signed, miniText, cap } from './rules.js';
import { encode } from './share.js';
import { md, shortTime, spellText, slotText, sourceName } from './builder.js';
import { treeChart, pageButton } from './trees.js';
import { linkTermsIn } from '../rules/look.js';
import { panel, watch, castHtml, cast, live, hpNow } from './live.js';
import { book } from '../../../js/shared/saved.js';
import { styles } from '../../../js/shared/ui.js';
import { honour } from './hall.js';
import { limitOf, heldTo } from './players.js';
import { coins } from '../items/coins.js';

const boxes = n => `<span class="boxes" aria-hidden="true">${'<i></i>'.repeat(Math.min(n, 20))}</span>`;
const PRINT = 'worldbook.sheetprint.v1';

export function sheetPage({ R, ch: full, view, setTitle, store, exportCharacter, thumb, DB }) {
  // The sheet plays at the campaign's level. full is the whole character, the one that's saved.
  const limit = limitOf(full), ch = heldTo(full, limit?.lv), s = R.resolve(ch), camp = limit ? esc(limit.name || 'Your campaign') : '', more = !full.legend && full.level < MAX_LEVEL && (!limit || full.level < limit.lv), tracks = more ? s.tracks : [];
  setTitle(ch.name || 'Character');
  if (!s.cls) { location.replace(`#/players/c/${ch.id}/class`); return; }
  let opt = { features: true, spells: false };
  try { opt = { ...opt, ...JSON.parse(localStorage.getItem(PRINT) || '{}') }; } catch { /* defaults */ }
  const d = ch.details, many = s.tracks.length > 1, subs = s.tracks.map(t => t.sub).filter(Boolean), who = [many ? `Level ${ch.level}: ${s.classLine}` : `Level ${ch.level} ${s.cls.name}`, ...subs.map(x => x.name)].join(', ');
  const stat = (n, v, note = '') => `<div class="stat"><span>${n}</span><b>${v}</b>${note ? `<small>${note}</small>` : ''}</div>`;
  const feat = f => `<div class="ft"><h4>${esc(f.n || f.name)} <small>${esc(f.src || f.why || '')}</small></h4><div class="ft-d">${md(f.d)}${f.slug ? pageButton(R, R.feat.get(f.slug)) : ''}</div></div>`;
  const climbed = [...new Set(s.feats.filter(f => f.node).map(f => f.slug))].map(k => R.feat.get(k)), trees = climbed.map(f => `<h3>${esc(f.name)}</h3>${treeChart(f, { got: s.feats.filter(x => x.slug === f.slug).map(x => x.node) })}`).join('');
  const dice = s.tracks.map(t => `${t.level}d${t.hd}`).join(' + ');
  const shown = s.features.filter(f => !['Ability Score Improvement', 'Epic Boon', 'Additional Fighting Style', 'Spellcasting', 'Pact Magic', 'Expertise', 'Weapon Mastery', 'Eldritch Invocations', 'Metamagic', 'Fighting Style'].includes(f.n));
  const armour = s.armor.length ? cap(['light', 'medium', 'heavy', 'shield'].filter(a => s.armor.includes(a)).map(a => (a === 'shield' ? 'shields' : a)).join(', ')) : 'None';
  const weapons = cap(s.weapons.map(w => ({ 'martial-light': 'light martial', 'martial-finesse-light': 'finesse or light martial' }[w] || w)).join(', '));
  const levels = [...new Set(s.spells.map(x => x.l))];
  const packOf = i => (i.has ? ` <small>(${esc(i.has.map(([n, q]) => (q > 1 ? `${q} ${n}` : n)).join(', '))})</small>` : '');

  view.innerHTML = `<section class="page players sheet-page">
    <div class="sheet-tools">
      ${s.problems.length ? `<div class="card warn"><b>Not finished yet.</b><ul>${s.problems.slice(0, 6).map(p => `<li><a href="#/players/c/${ch.id}/${p.step}">${esc(p.msg)}</a></li>`).join('')}</ul></div>` : ''}
      <p><button class="btn primary" data-act="print">Print the sheet</button>
        <a class="btn" href="#/players/c/${ch.id}/bag">Inventory${s.bag.length ? ` (${s.bag.length})` : ''}</a>
        <a class="btn" href="#/players/c/${ch.id}/mini">Make the mini</a>
        ${tracks.map(t => `<button class="btn${limit ? ' primary' : ''}" data-act="up" data-cls="${t.pre ? t.cls.slug : ''}">Level up to ${many ? `${esc(t.cls.name)} ${t.level + 1}` : ch.level + 1}</button>`).join(' ')}
        <a class="btn" href="#/players/c/${ch.id}/class">Edit</a> <button class="btn" data-act="save">Save to a file</button> ${ch.legend ? `<a class="btn" href="#/players/legends/${ch.id}">In the Hall of Legends</a>` : '<button class="btn" data-act="legend" title="For a character who died or whose adventure is over">Hall of Legends…</button>'}</p>
      ${limit ? `<p class="lv-note">${full.level > limit.lv ? `<b>Playing at level ${limit.lv}</b>, like ${camp}. You’ve planned up to level ${full.level}, and the rest opens when your DM raises the campaign’s level.` : full.level < limit.lv ? `<b>${camp} is at level ${limit.lv}.</b> You can level up, or stay at ${full.level} if that suits your story.` : `${camp} is at level ${limit.lv}, the same as this character.`}</p>` : ''}
      <p class="chips"><label class="tick"><input type="checkbox" data-opt="features" ${opt.features ? 'checked' : ''}> Print what each feature does</label>${s.spells.length ? `<label class="tick"><input type="checkbox" data-opt="spells" ${opt.spells ? 'checked' : ''}> Print the full spell text</label>` : ''}</p>
    </div>
    ${ch.legend ? '' : '<div class="card play no-print" aria-label="Right now"></div>'}
    <div class="sheet${opt.features ? '' : ' short-ft'}${opt.spells ? ' long-sp' : ''}">
      <header class="sh-head">${ch.look.mini && DB.art[ch.look.mini] ? thumb(ch.look.mini, 96) : ''}<div><h1>${esc(ch.name || 'No name yet')}</h1><p>${esc(who)}</p></div>
        <dl>${[['Species', [s.lin && ['elf', 'gnome'].includes(s.sp.slug) ? s.lin.n : [s.sp?.name, s.lin?.n].filter(Boolean).join(', '), s.size].filter(Boolean).join(' · ')], ['Background', s.bg?.name], ['Alignment', d.alignment], ['Player', d.player], ['Pronouns', d.pronouns], ['Age', d.age]].filter(([, v]) => v).map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl></header>

      <div class="sh-top">${stat('Armour Class', s.ac.value, esc(s.ac.name + (s.ac.shield ? ' and Shield' : '')))}${stat('Hit Points', s.hp, '<span class="print-only">now ______</span><span class="no-print sh-now"></span>')}${stat('Initiative', signed(s.init))}${stat('Speed', s.speed, 'feet')}${stat('Proficiency', signed(s.pb))}${stat('Hit Dice', dice, boxes(ch.level))}${stat('Passive Perception', s.passive)}${stat('Death saves', '', `✓ ${boxes(3)}<br>✗ ${boxes(3)}`)}</div>

      <div class="sh-body">
        <div class="sh-left">
          <div class="sh-abil">${ABIL.map(a => `<div class="ab"><span>${ABIL_NAME[a]}</span><b>${signed(s.mods[a])}</b><em>${s.scores[a]}</em><small class="${s.saves.find(x => x.a === a).prof ? 'prof' : ''}">Save ${signed(s.saves.find(x => x.a === a).v)}</small></div>`).join('')}</div>
          <h3>Skills</h3><ul class="sh-skills">${s.skills.map(k => `<li class="${k.prof ? 'prof' : ''}"><i>${k.exp ? '◆' : k.prof ? '●' : '○'}</i><b>${signed(k.v)}</b> ${k.n} <small>${k.ab}${k.dis ? ', disadvantage' : ''}</small></li>`).join('')}</ul>
          <p class="key">● proficient ◆ expertise</p>
          <h3>Training</h3><p><b>Armour:</b> ${esc(armour)}</p><p><b>Weapons:</b> ${esc(weapons)}</p>${s.tools.length ? `<p><b>Tools:</b> ${esc(s.tools.join(', '))}</p>` : ''}<p><b>Languages:</b> ${esc(s.langs.join(', '))}</p>
          ${s.darkvision ? `<p><b>Darkvision:</b> ${s.darkvision} feet</p>` : ''}${s.moves.length ? `<p><b>Also moves:</b> ${esc(s.moves.map(([n, v]) => `${n} ${v}`).join(', '))} feet</p>` : ''}${s.resist.length ? `<p><b>Resistance:</b> ${esc(s.resist.join(', '))}</p>` : ''}${s.immune.length ? `<p><b>Immunity:</b> ${esc(s.immune.join(', '))}</p>` : ''}${s.adv.length ? `<p><b>Advantage on:</b> ${esc(s.adv.join('; '))}</p>` : ''}
        </div>
        <div class="sh-right">
          <h3>Attacks${s.extraAttack > 1 ? ` <small>${s.extraAttack} ${s.attackWith}</small>` : ''}</h3>
          <table class="sh-atk"><thead><tr><th>Name</th><th>To hit</th><th>Damage</th><th>Notes</th></tr></thead><tbody>${s.attacks.map(a => `<tr><td>${esc(a.n)}${a.q > 1 ? ` ×${a.q}` : ''}</td><td>${esc(a.hit)}</td><td>${esc(a.dmg)}</td><td>${a.mastery ? `<b title="${esc(a.masteryText)}">${esc(a.mastery)}</b>${a.note ? ', ' : ''}` : ''}${esc(a.note)}</td></tr>`).join('')}</tbody></table>
          ${s.resources.length ? `<h3>Things you can use</h3><ul class="sh-res">${s.resources.map(r => `<li><b>${esc(r.n)}</b> ${typeof r.v === 'number' && r.v <= 20 && r.n !== 'Lay On Hands' ? boxes(r.v) : `<em>${esc(r.v)}</em>`} <small>${esc(r.note || '')}</small></li>`).join('')}</ul>` : ''}
          ${s.spells.length ? `<h3>Spellcasting</h3><p>${s.castings.map(c => `${s.castings.length > 1 ? `${esc(c.n)}: ` : ''}<b>${ABIL_NAME[c.ab]}</b> · attack ${signed(c.atk)} · save DC ${c.dc}`).join('<br>')}</p>${s.slots.some(Boolean) ? `<p class="sh-slots">${s.slots.map((n, i) => (n ? `<span>Level ${i + 1} ${boxes(n)}</span>` : '')).join('')}${s.pactSlots ? s.pactSlots.map((n, i) => (n ? `<span>Pact, level ${i + 1} ${boxes(n)}</span>` : '')).join('') : ''}</p><p class="no-print hint">${slotText(s)}</p>` : ''}` : ''}
          <h3>Equipment <small>${coins(s.gp)}</small></h3><p class="sh-gear">${[...s.items.map(i => `${i.q > 1 ? `${i.q} ` : ''}${esc(i.n)}${packOf(i)}`), ...s.bag.map(x => `${x.q > 1 ? `${x.q} ` : ''}${esc(x.n)}${x.on ? ' <small>(attuned)</small>' : ''}${x.un ? ' <small>(unidentified)</small>' : ''}`), ...s.itemTexts.map(esc)].join('; ') || 'Nothing yet'}</p>
          ${s.effects.length ? `<h3>From your items <small>already counted</small></h3><ul class="sh-fx">${s.effects.map(o => `<li><b>${esc(o.n)}</b> ${esc(o.says.join(', '))}</li>`).join('')}</ul>` : ''}${s.charges.length ? `<div class="print-only"><h3>Charges</h3><ul class="sh-res">${s.charges.map(c => `<li><b>${esc(c.n)}</b> ${c.max <= 20 ? boxes(c.max) : c.max} <small>${c.back ? `${esc(c.back)} back at ${esc(c.when)}` : ''}</small></li>`).join('')}</ul></div>` : ''}
          <h3>Features at a glance</h3><p>${[...s.feats, ...shown].map(f => esc(f.n || f.name)).filter((n, i, a) => a.indexOf(n) === i).join(', ') || 'None yet'}</p>
          <div class="print-only notes"><h3>Notes</h3></div>
        </div>
      </div>

      ${s.spells.length ? `<section class="sh-spells"><h2>Spells</h2>${levels.map(l => `<h3>${l === 0 ? 'Cantrips' : l === null ? 'Other' : `Level ${l}`}</h3>${s.spells.filter(x => x.l === l).map(x => { const sp = R.spell.get(x.n), ab = x.ab && x.ab !== s.castAb ? `, ${x.ab} (${signed(s.spellNums(x.ab).atk)}, DC ${s.spellNums(x.ab).dc})` : ''; return `<details class="sp"><summary><b>${esc(x.n)}</b> <small>${sp ? esc([shortTime(sp.t), sp.r, sp.d, sp.comp, sp.conc ? 'Concentration' : '', sp.rit ? 'Ritual' : ''].filter(Boolean).join(' · ')) : 'from your subclass’s book'}</small> <small class="why">${esc(x.why)}${x.free ? `, free ${esc(x.free)}` : x.always && x.l ? ', always prepared' : ''}${ab}</small></summary>${sp?.l ? `<p class="no-print sh-cast" data-spell="${esc(x.n)}"></p>` : ''}${sp ? spellText(sp) : '<p>This spell isn’t in the open spell list. Ask your DM for its text.</p>'}</details>`; }).join('')}`).join('')}
        ${s.book ? `<p><b>Also in your spellbook:</b> ${esc(s.book.filter(n => !s.spells.some(x => x.n === n)).join(', ') || 'nothing else')}</p>` : ''}</section>` : ''}

      ${trees ? `<section class="sh-trees"><h2>${climbed.length > 1 ? 'Trees' : 'Tree'}</h2>${trees}</section>` : ''}
      <section class="sh-feats"><h2>Features</h2><div class="cols">${s.feats.map(feat).join('')}${shown.map(feat).join('')}${s.bg?.feature ? feat({ ...s.bg.feature, src: s.bg.name }) : ''}</div>
        ${s.later.length ? `<p class="hint">Look these up in your book: ${s.later.map(([l, n]) => `${esc(n)} (${l})`).join(', ')}</p>` : ''}${subs.filter(x => x.book).map(x => `<p class="hint">${esc(x.name)}: ${esc(x.book)}</p>`).join('')}</section>
      ${['looks', 'personality', 'ideal', 'flaw', 'story', 'notes'].some(k => d[k]) ? `<section class="sh-story"><h2>About ${esc(ch.name || 'them')}</h2>${[['looks', 'Looks'], ['personality', 'Personality'], ['ideal', 'Beliefs and bonds'], ['flaw', 'Trouble'], ['story', 'Backstory'], ['notes', 'Notes']].filter(([k]) => d[k]).map(([k, n]) => `<h4>${n}</h4><p class="pre">${esc(d[k])}</p>`).join('')}</section>` : ''}
      <section class="sh-code"><figure class="print-only"><img class="qr" src="worlds/dnd/characters/players-qr.svg" alt="QR code for the Players page"><figcaption>Scan to open the Players page</figcaption></figure><div class="no-print"><h3>Character code</h3>
        <p>${full.level < MAX_LEVEL || s.problems.length ? 'This code opens this exact character on any device. If you change or level up the character, copy the new code.' : 'This code opens this exact character on any device. If you change the character, copy the new code.'}</p>
        <textarea class="code-text" readonly rows="4" aria-label="Character code">Making the code…</textarea>
        <p><button class="btn small" data-act="code">Copy the code</button> <button class="btn small" data-act="link">Copy as a link</button> <span class="status" role="status"></span></p></div></section>
      <p class="sh-src">Made with The World Book. Rules text: SRD 5.2 (CC-BY-4.0)${[...subs, s.bg].filter(x => x && x.src !== 'srd').map(x => `, ${esc(sourceName(R, x))}`).filter((x, i, a) => a.indexOf(x) === i).join('')}. Full credits are on the site.</p>
    </div></section>`;

  const root = view.firstElementChild;
  linkTermsIn([...root.querySelectorAll('.ft-d, .sp-text')], R);
  const base = `${location.origin}${location.pathname}#/players/open/`;
  const codeBox = root.querySelector('.code-text'), said = root.querySelector('.sh-code .status');
  let code = '';
  encode(full, full === ch ? s.choices : R.resolve(full).choices).then(c => { code = c; codeBox.value = c; }).catch(() => { codeBox.value = 'This browser is too old to make codes. Use "Save to a file" instead.'; });
  // playing from the sheet: what's left right now, and casting
  const left = () => { const d = live.get(ch.id), at = hpNow(s, d); root.querySelector('.sh-now').textContent = at === s.hp ? '' : `now ${at}`; for (const p of root.querySelectorAll('details.sp[open] .sh-cast')) p.innerHTML = castHtml(R, s, ch.id, p.dataset.spell); };
  Promise.all([book.ready(), styles()]).then(() => { if (!root.isConnected) return; if (!ch.legend) panel(root.querySelector('.play'), { ch, s }); left(); watch(root); const off = book.listen(() => { if (!root.isConnected) return off(); if ((limitOf(full)?.lv || 0) !== (limit?.lv || 0) && !document.querySelector('dialog[open]')) { off(); return sheetPage({ R, ch: store.get(full.id) || full, view, setTitle, store, exportCharacter, thumb, DB }); } left(); }); }, () => {});
  root.addEventListener('toggle', e => { if (e.target.matches?.('details.sp')) left(); }, true);
  const came = () => { if (!root.isConnected) return window.removeEventListener('bag', came); const now = store.get(ch.id); if (now && !document.querySelector('dialog[open]')) { window.removeEventListener('bag', came); const y = window.scrollY; sheetPage({ R, ch: now, view, setTitle, store, exportCharacter, thumb, DB }); window.scrollTo(0, y); } }; window.addEventListener('bag', came);      // something was sent, or an item turned out to be something else
  root.addEventListener('click', async e => {
    const c = e.target.closest('[data-cast]'); if (c) { cast(R, ch, s, c.closest('[data-spell]').dataset.spell, c.dataset.cast); left(); return; }
    const a = e.target.closest('[data-act]')?.dataset.act;
    if ((a === 'code' || a === 'link') && code) {
      const text = a === 'link' ? base + code : code;
      try { await navigator.clipboard.writeText(text); said.textContent = 'Copied.'; } catch { codeBox.value = text; codeBox.select(); said.textContent = 'Press Ctrl+C to copy it.'; }
    }
    if (a === 'print') window.print();
    if (a === 'save') exportCharacter(full);
    if (a === 'legend' && await honour(ch.id)) location.hash = `#/players/legends/${ch.id}`;
    if (a === 'up') { const c = e.target.closest('[data-act]').dataset.cls, m = c && full.multi.find(x => x.cls === c); full.level += 1; if (m) m.level += 1; store.put(full); const p = R.resolve(full).problems; location.hash = `#/players/c/${ch.id}/${p[0]?.step || 'class'}`; }
  });
  root.addEventListener('change', e => {
    const k = e.target.dataset.opt; if (!k) return;
    opt[k] = e.target.checked; try { localStorage.setItem(PRINT, JSON.stringify(opt)); } catch { /* only a preference */ }
    const sh = root.querySelector('.sheet'); sh.classList.toggle('short-ft', !opt.features); sh.classList.toggle('long-sp', opt.spells);
  });
}
// Closed <details> don't print, so open the spells while printing if the full text was asked for.
let opened = [];
window.addEventListener('beforeprint', () => { opened = [...document.querySelectorAll('.sheet.long-sp details.sp:not([open])')]; opened.forEach(d => { d.open = true; }); });
window.addEventListener('afterprint', () => { opened.forEach(d => { d.open = false; }); opened = []; });

// ---------------------------------------------------------------- the mini
const LOOK = [
  ['body', 'Build', 'broad-shouldered', ['slim', 'broad-shouldered', 'stocky', 'tall and lean', 'round and cheerful']],
  ['hair', 'Hair or beard', 'long red braid', ['short black hair', 'long blond hair', 'a bushy brown beard', 'a shaved head', 'wild white hair']],
  ['skin', 'Skin, scales or fur', 'dark brown skin', ['pale skin', 'tan skin', 'dark brown skin', 'green skin', 'red skin', 'blue scales']],
  ['outfit', 'Outfit', 'a long blue robe with a gold trim', ['plate armour', 'chain mail and a tabard', 'leather armour and a short cloak', 'a long robe', 'furs and a wide belt']],
  ['head', 'Hat, helm or horns', 'a tall pointed hat', ['a hood', 'a horned helm', 'a wide-brimmed hat', 'curled horns', 'a circlet']],
  ['detail', 'One thing people notice', 'a big satchel of books at the hip', ['a long flowing cape', 'a glowing amulet', 'a tail', 'a heavy fur collar']],
  ['pose', 'Pose', 'arms crossed, feet apart', ['hands on hips', 'arms crossed', 'one hand raised as if casting', 'crouched and ready', 'standing proud']],
  ['colours', 'Three colours', 'cream, royal blue, dark brown', ['cream, crimson, dark brown', 'light grey, green, dark brown', 'gold, purple, navy']],
];
export function miniPage({ R, ch, view, setTitle, store, DB, thumb }) {
  const s = R.resolve(ch);
  setTitle(`${ch.name || 'Character'}: mini`);
  const people = DB.list.filter(c => DB.art[c.slug] && ['Small', 'Medium'].includes(c.size) && (c.npc || /humanoid/i.test(JSON.stringify(c.type ?? ''))));
  const draw = () => {
    view.innerHTML = `<section class="page players"><h1>${esc(ch.name || 'Your character')} as a mini</h1>
      <p class="lede small">Describe how they look. Your DM draws the mini from this on their own PC, then it prints like every other mini in the book.</p>
      <div class="card look"><h2>How they look</h2>${LOOK.map(([k, n, ph, ideas]) => `<label>${n} <input data-look="${k}" list="look-${k}" maxlength="90" placeholder="${esc(ph)}" value="${esc(ch.look[k] || '')}"></label><datalist id="look-${k}">${ideas.map(i => `<option value="${esc(i)}">`).join('')}</datalist>`).join('')}
        <p class="hint">A mini is only 32 pixels tall, so bold shapes and clear colours work best. Skip weapons and small items: they turn to mush at this size.</p></div>
      <div class="card"><h2>What gets drawn</h2><p class="mini-text">${esc(miniText(ch, s))}</p><button class="btn primary" data-act="req">Save the mini request</button><p class="hint">Send this file to your DM.</p></div>
      <div class="card"><h2>Use one from the book for now</h2><p>Pick a stand-in to show on the sheet and print today.</p><div class="standins"><button class="opt${ch.look.mini ? '' : ' on'}" data-mini="" aria-pressed="${!ch.look.mini}">None</button>${people.map(c => `<button class="opt${ch.look.mini === c.slug ? ' on' : ''}" data-mini="${c.slug}" aria-pressed="${ch.look.mini === c.slug}">${thumb(c.slug, 64)}<span>${esc(c.name)}</span></button>`).join('')}</div>
        ${ch.look.mini && DB.bySlug[ch.look.mini] ? `<p><a class="btn" href="#/m/${ch.look.mini}/print">Print the ${esc(DB.bySlug[ch.look.mini].name)} mini</a></p>` : ''}</div>
      <p><a class="btn" href="#/players/c/${ch.id}">Back to the sheet</a></p></section>`;
    const root = view.firstElementChild;
    root.addEventListener('input', e => { const k = e.target.dataset.look; if (!k) return; ch.look[k] = e.target.value; store.put(ch); root.querySelector('.mini-text').textContent = miniText(ch, s); });
    root.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      if ('mini' in b.dataset) { ch.look.mini = b.dataset.mini; store.put(ch); const y = window.scrollY; draw(); window.scrollTo(0, y); }
      if (b.dataset.act === 'req') download(new Blob([JSON.stringify({ format: 'world-book-mini-request', version: 1, name: ch.name || 'Character', size: s.size, description: miniText(ch, s) }, null, 1)], { type: 'application/json' }), `${(ch.name || 'character').replace(/[^\w -]+/g, '').trim() || 'character'}.mini.json`);
    });
  };
  draw();
}
