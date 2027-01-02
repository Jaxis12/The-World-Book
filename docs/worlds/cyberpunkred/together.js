// Cyberpunk RED's side of the crew's own pages (js/together/): what's pinned in the city, and what a GM or a player needs for the evening. The story guide comes from the beats of the missions in this campaign.
import { partyPages } from '../../js/together/page.js';
import { tableUrl } from '../../js/maps/play.js';
import { CPR, G } from './data.js';
import { crewOf, isGm, me, personName, secretOf } from './store.js';
import { KINDS, nodes, on, refOf } from './pins.js';
import { page } from './look.js';

const by = (a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }), nick = c => c.handle || c.name || 'No name yet';
/** The beats of the printed missions on this map, a part for each mission. */
export function guideOf(camp) {
  const gigs = nodes(camp).filter(n => refOf(n)?.list === 'missions'), parts = gigs.map(n => { const m = CPR.missions.find(x => x.id === refOf(n).id), l = CPR.beats.filter(b => b.mission === refOf(n).id).sort((a, b) => (a.order || 0) - (b.order || 0)); return m && l.length ? { id: m.id, name: m.name, order: m.order ?? 99, note: m.pay ? `Pays: ${m.pay}` : '', beats: l.map((b, i) => ({ id: b.id, name: b.name, text: b.kind ? `${b.kind}.` : '', leads: l[i + 1] ? `On to ${l[i + 1].name}.` : 'The end of this job.', at: [n.id], kind: 'main', after: [], page: b.page, sure: true })) } : null; }).filter(Boolean).sort((a, b) => a.order - b.order);
  return parts.length ? { how: 'The beats stand in the order of the book. A Development can turn up earlier or later, depending on what the crew does.', parts } : null;
}
export function together(id, tab, camp, site) {
  const gm = isGm(camp), at = `#/cpr/campaigns/${id}/together`, go = n => `#/cpr/c/${id}/${n.id}`, root = page(site, { title: 'Our notes', cls: 'cc', crumbs: [['Campaigns', '#/cpr/campaigns'], [camp.d.name, `#/cpr/campaigns/${id}`], ['The city', `#/cpr/c/${id}`]], body: '<div data-together></div>' });
  const night = () => {
    const crew = crewOf(camp); if (!gm) { const l = crew.filter(c => c.owner === me()); return { mine: [...l.map(c => ({ words: `Look over ${nick(c)}: HP, armor, ammo and LUCK`, href: `#/cpr/crew/${c.id}` })), ...(l.length ? [] : [{ words: 'Make a character for this campaign', href: `#/cpr/crew/new?c=${id}` }]), { words: 'Read the journal board again', href: `${at}/board` }, { words: 'See what’s new in the city', href: `#/cpr/c/${id}` }] }; }
    const needs = n => { const out = [], s = secretOf(n.id), href = go(n); if (s?.text || n.d.text) out.push({ words: `Read through ${n.d.name}`, href }); if (n.d.kind === 'gig') { const l = on('beat', camp, n.id).filter(b => b.d.state !== 'done'); if (l.length) out.push({ words: `Know the next beats of ${n.d.name}: ${l.slice(0, 3).map(b => b.d.name).join(', ')}`, href }); } if (n.d.kind === 'fight') out.push({ words: `Know who’s in ${n.d.name}`, href }, { words: `Have minis for ${n.d.name}`, href, on: 'real' }); if (n.d.kind === 'netrun') out.push({ words: `Look over the NET Architecture ${n.d.name}`, href }); return out; };
    return { pick: Object.entries(KINDS).map(([k, x]) => ({ title: x.many, items: nodes(camp).filter(n => (KINDS[n.d.kind] ? n.d.kind : 'note') === k).map(n => ({ id: n.id, name: n.d.name || x.one, href: go(n), sub: n.d.tag || '', needs: () => needs(n) })).sort(by) })), always: [{ words: 'Dice, pencils and the sheets', on: 'real' }, { words: 'Open the live table once, to see that it works', href: tableUrl(G, id), on: 'table', out: true }, { words: 'Everybody has a character in this campaign', href: `#/cpr/campaigns/${id}` }], crew: crew.map(c => ({ name: nick(c), href: `#/cpr/crew/${c.id}`, sub: personName(c.owner ?? me()) })) };
  };
  return partyPages(root.querySelector('[data-together]'), { game: G, camp: id, at, tab, gm: 'GM', places: () => nodes(camp).map(n => ({ id: n.id, name: n.d.name || 'A pin', kind: n.d.kind, href: go(n) })), night, guide: () => guideOf(camp) });
}
