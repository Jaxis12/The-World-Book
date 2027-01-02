// Lancer's side of the crew's own pages (js/together/): what's among the stars, and what a GM or a player needs for the evening. The story guide comes from the beats of the missions in this campaign.
import { partyPages } from '../../js/together/page.js';
import { tableUrl } from '../../js/maps/play.js';
import { G, LN, get } from './data.js';
import { crewOf, isGm, me, personName, secretOf } from './store.js';
import { KINDS, mapOf } from './galaxynodes.js';
import { beatsOf, missionsOf } from './missionskit.js';

const by = (a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }), nick = c => c.callsign || c.name || 'No name yet';
/** The beats of the printed missions set up in this campaign, a part for each mission. */
export function guideOf(camp) {
  const parts = missionsOf(camp).map(m => { const ref = secretOf(m.id)?.ref, x = ref && get('missions', ref), l = x ? LN.beats.filter(b => b.mission === ref).sort((a, b) => a.order - b.order) : []; return l.length ? { id: ref, name: x.name, note: '', beats: l.map((b, i) => { const to = (b.leads || []).map(r => get('beats', r)?.name).filter(Boolean), before = l.slice(0, i).filter(p => p.leads?.length === 1 && p.leads[0] === b.id); return { id: b.id, name: b.name, text: '', leads: to.length > 1 ? `Either ${to.join(', or ')}.` : to.length ? `On to ${to[0]}.` : 'The end of this mission.', at: [m.id], kind: b.kind === 'Choice' ? 'choice' : 'main', after: before.length === 1 ? [before[0].id] : [], page: b.page, sure: true }; }) } : null; }).filter(Boolean);
  return parts.length ? { how: 'The beats stand in the order of the book. Where a beat leads two ways, what the crew does decides.', parts } : null;
}
export function together(host, camp, tab) {
  const id = camp.id, gm = isGm(camp), at = `#/ln/galaxy/${id}/together`, go = n => (n.kind === 'mission' ? `#/ln/missions/${id}/${n.id}` : `#/ln/galaxy/${id}/${n.id}`), all = () => mapOf(camp).all;
  const night = () => {
    const crew = crewOf(camp); if (!gm) { const l = crew.filter(c => c.owner === me()); return { mine: [...l.map(c => ({ words: `Look over ${nick(c)}: mech, repairs and reserves`, href: `#/ln/pilot/${c.id}` })), ...(l.length ? [] : [{ words: 'Put a pilot in this campaign', href: `#/ln/galaxy/${id}` }]), { words: 'Read the mission briefing again', href: `#/ln/missions/${id}` }, { words: 'Read the journal board again', href: `${at}/board` }] }; }
    const needs = n => { const href = go(n), out = []; if (n.kind !== 'mission') { if (n.text || secretOf(n.id)?.text) out.push({ words: `Read through ${n.name}`, href }); return out; } out.push({ words: `Read the briefing of ${n.name}`, href }); for (const b of beatsOf(camp, n.id).filter(b => b.d.state !== 'done').slice(0, 4)) { out.push({ words: `${b.d.kind === 'Combat' ? 'Know the enemies in' : 'Read through'} ${b.d.name}`, href }); if (b.d.kind === 'Combat') out.push({ words: `Set up a map for ${b.d.name}`, href: tableUrl(G, id), on: 'table', out: true }, { words: `Have minis and a hex map for ${b.d.name}`, href, on: 'real' }); } return out; };
    return { pick: Object.entries(KINDS).map(([k, x]) => ({ title: x.many, items: all().filter(n => n.kind === k).map(n => ({ id: n.id, name: n.name, href: go(n), needs: () => needs(n) })).sort(by) })), always: [{ words: 'Dice, pencils and the sheets', on: 'real' }, { words: 'Open the live table once, to see that it works', href: tableUrl(G, id), on: 'table', out: true }, { words: 'Everybody has a pilot in this campaign', href: `#/ln/galaxy/${id}` }], crew: crew.map(c => ({ name: nick(c), href: `#/ln/pilot/${c.id}`, sub: personName(c.owner ?? me()) })) };
  };
  return partyPages(host, { game: G, camp: id, at, tab, gm: 'GM', places: () => all().map(n => ({ id: n.id, name: n.name, kind: n.kind, href: go(n) })), night, guide: () => guideOf(camp) });
}
