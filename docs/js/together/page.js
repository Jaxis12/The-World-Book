// A party's own pages in one campaign: the journal board, marked places, the calendar, and tonight. Any World Book can use them:
//   const end = partyPages(host, { game, camp, at: '#/story/together', tab: 'board', gm: 'DM', places: () => [{ id, name, kind, href }], night: () => ({...}) })
// at: this page's address; every tab is at + '/' + its name. places: what whoever looks can see in this campaign, by any name. night: see tonight.js.
import { esc } from '../shared/text.js';
import { book } from '../shared/saved.js';
import { styles } from '../shared/ui.js';
import { team } from './keep.js';
import { usesOf } from './options.js';

const TABS = { board: 'Journal board', places: 'Marked places', days: 'Calendar', guide: 'Story guide', tonight: 'Tonight', uses: 'What we use' };      // the guide and the switches are only for whoever runs the campaign
let css = null; export const look = () => (css ||= Promise.all([styles(), new Promise(done => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = new URL('../../css/together.css', import.meta.url).href; l.onload = l.onerror = () => done(); document.head.append(l); })]));
export function partyPages(host, o) {
  const P = team(o.game, o.camp, o.book || book), uses = usesOf(o.game, o.camp, o.book || book), list = u => Object.keys(TABS).filter(k => (k === 'uses' ? P.runs : u[k] && (k !== 'guide' || P.runs))), shown = list(uses), tab = shown.includes(o.tab) ? o.tab : shown[0] || '', bar = l => l.map(k => `<a href="${esc(o.at)}/${k}" ${k === tab ? 'class="on" aria-current="page"' : ''}>${TABS[k]}</a>`).join(''), gm = o.gm || 'GM', O = { ...o, gm, P, uses, places: o.places || (() => []) }; let part = null, dead = false, wait = 0;
  host.innerHTML = `<div class="tg"><nav class="tg-tabs" aria-label="The party’s pages">${bar(shown)}</nav><div class="tg-in"><p class="loading">Opening…</p></div></div>`;
  const into = host.querySelector('.tg-in'), files = { board: './board.js', places: './marks.js', days: './daypage.js', guide: './guide.js', tonight: './tonight.js', uses: './options.js' };
  if (!tab) { into.innerHTML = `<p>The ${esc(gm)} has these pages switched off for this campaign.</p>`; look(); return () => {}; }
  const hands = () => part?.busy?.() || document.querySelector('dialog[open], .menu') || (into.contains(document.activeElement) && /^(TEXTAREA|INPUT|SELECT)$/.test(document.activeElement.tagName) && !['checkbox', 'radio'].includes(document.activeElement.type));
  const again = () => { clearTimeout(wait); if (dead) return; if (!host.isConnected || !into.isConnected) return end(); const now = usesOf(o.game, o.camp, o.book || book), l = list(now); Object.assign(uses, now); host.querySelector('.tg-tabs').innerHTML = bar(l); if (!l.includes(tab)) { location.hash = l.length ? `${o.at}/${l[0]}` : o.at; return; } if (hands()) { wait = setTimeout(again, 400); return; } part?.refresh(); };
  const off = (o.book || book).listen(() => { clearTimeout(wait); wait = setTimeout(again, 30); }), tick = setInterval(() => { if (!into.isConnected) return end(); if (document.visibilityState === 'visible') book.fresh?.(5000); }, 8000);
  function end() { if (dead) return; dead = true; clearTimeout(wait); clearInterval(tick); off(); part?.end?.(); }
  P.settle(); Promise.all([look(), import(files[tab])]).then(([, m]) => { if (dead || !into.isConnected) return; into.innerHTML = ''; part = m.view(into, O); }, () => { into.innerHTML = '<p>This page couldn’t be opened. Check the connection and try again.</p>'; }); book.fresh?.(3000);
  return end;
}
