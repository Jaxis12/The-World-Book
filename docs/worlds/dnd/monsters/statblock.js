// Renders an SRD creature as a stat block (HTML string).
import { esc } from '../../../js/shared/text.js';
import { pageLink } from '../../../js/shared/bookpdf.js';
export { esc };
const ABIL = ['STR', 'DEX', 'CON', 'INT', 'WIS', 'CHA'];
const sign = n => (n >= 0 ? '+' : '−') + Math.abs(n);
export const mod = s => Math.floor((s - 10) / 2);

const LEAD = /^((?:Melee or Ranged|Melee|Ranged) (?:Weapon |Spell )?Attack(?: Roll)?:|Hit:|Hit or Miss:|Miss:|Failure:|Success:|Failure or Success:|First Failure:|Second Failure:|Trigger:|Response:|(?:Strength|Dexterity|Constitution|Intelligence|Wisdom|Charisma) Saving Throw:)/;

function prose(text) {
  const lines = String(text || '').split('\n');
  let html = '', list = [];
  const flush = () => { if (list.length) { html += '<ul>' + list.map(l => `<li>${inline(l)}</li>`).join('') + '</ul>'; list = []; } };
  for (const l of lines) {
    if (/^\s*[-•]\s+/.test(l)) { list.push(l.replace(/^\s*[-•]\s+/, '')); continue; }
    flush();
    if (l.trim()) html += `<p>${inline(l)}</p>`;
  }
  flush();
  return html;
}
function inline(s) {
  let out = esc(s);
  // italic lead-ins inside the sentence too ("... Hit: 5 (1d6 + 2) ...")
  out = out.replace(/((?:Melee or Ranged|Melee|Ranged) (?:Weapon |Spell )?Attack(?: Roll)?:|Hit or Miss:|Hit:|Miss:|Failure or Success:|First Failure:|Second Failure:|Failure:|Success:|Trigger:|Response:|(?:Strength|Dexterity|Constitution|Intelligence|Wisdom|Charisma) Saving Throw:)/g, '<em>$1</em>');
  // "At will:", "2/Day each:" spell list labels
  out = out.replace(/^(At will:|\d\/Day(?: each)?:|Other:)/, '<strong>$1</strong>');
  return out;
}

function feature(f) {
  const desc = prose(f.desc);
  // put the name inline with the first paragraph, as a stat block does
  return `<div class="feat">${desc.replace(/^<p>/, `<p><strong class="fname">${esc(f.name)}.</strong> `) || `<p><strong class="fname">${esc(f.name)}.</strong></p>`}</div>`;
}

function section(title, list, intro) {
  if (!list || !list.length) return '';
  return `<h3 class="sb-h">${title}</h3>${intro ? `<p class="sb-intro">${esc(intro)}</p>` : ''}${list.map(feature).join('')}`;
}

export function crText(c) {
  const xp = c.xp != null ? `XP ${c.xp.toLocaleString()}${c.xpLair ? `, or ${c.xpLair.toLocaleString()} in lair` : ''}` : '';
  return `${esc(c.crLabel)}${xp || c.pb ? ` (${[xp, c.pb ? `PB ${sign(c.pb)}` : ''].filter(Boolean).join('; ')})` : ''}`;
}

export function statBlock(c) {
  const line = (label, value) => value ? `<div class="sb-line"><strong>${label}</strong> ${value}</div>` : '';
  const sizeType = `${esc(c.size)}${c.sizeAlt ? ' or ' + esc(c.sizeAlt) : ''} ${esc(c.type)}${c.subtype ? ` (${esc(c.subtype)})` : ''}, ${esc(c.alignment)}`;
  const speed = Object.entries(c.speed || {}).map(([k, v]) => k === 'walk' ? v : `${k} ${v}`).join(', ');
  const abil = !c.abilities ? '' : c.abilities.map((s, i) => {
    const a = ABIL[i], m = mod(s), sv = c.saves && a in c.saves ? c.saves[a] : m;
    return `<div class="ab"><div class="ab-n">${a}</div><div class="ab-s">${s}</div><div class="ab-m" title="modifier">${sign(m)}</div><div class="ab-v" title="saving throw">${sign(sv)}</div></div>`;
  }).join('');
  const skills = Object.entries(c.skills || {}).map(([k, v]) => `${esc(k)} ${sign(v)}`).join(', ');
  const immune = [c.immune?.join(', '), c.condImmune?.join(', ')].filter(Boolean).join('; ');
  const senses = [...(c.senses || []), c.passive ? `Passive Perception ${c.passive}` : ''].filter(Boolean).map(esc).join(', '), unknown = '<i>not known</i>';
  const legendIntro = c.legendary?.length ? `Immediately after another creature's turn, the ${c.name.toLowerCase()} can spend a Legendary Action Use to take one of these actions (the SRD gives its number of uses). Uses come back at the start of its turn.` : '', legend = c.own && c.page ? 'At the end of another creature’s turn it can take one of these actions. It has 3 to spend, and gets them back at the start of its turn.' : legendIntro;
  return `<article class="statblock">
  <h1 class="sb-name">${esc(c.name)}</h1>
  <div class="sb-type">${sizeType}</div>
  ${c.how ? `<p class="sb-intro">${esc(c.how)}</p>` : ''}
  <hr class="sb-rule">
  ${line('AC', esc((c.ac || []).join(', ')) || unknown)}
  ${line('HP', !c.hp ? unknown : `${c.hp}${c.hpRoll ? ` (${esc(c.hpRoll)})` : ''}`)}
  ${line('Speed', esc(speed))}
  <hr class="sb-rule">
  ${abil ? `<div class="abilities"><div class="ab ab-head"><div></div><div></div><div>MOD</div><div>SAVE</div></div>${abil}</div>
  <hr class="sb-rule">` : ''}
  ${line('Skills', skills)}
  ${line('Vulnerabilities', esc(c.vulnerable?.join(', ')))}
  ${line('Resistances', esc(c.resist?.join(', ')))}
  ${line('Immunities', esc(immune))}
  ${line('Gear', esc(c.gear?.join(', ')))}
  ${line('Senses', senses)}
  ${line('Languages', esc(c.languages || '—'))}
  ${line('CR', crText(c))}
  ${section('Traits', c.traits)}
  ${section('Actions', c.actions)}
  ${section('Bonus Actions', c.bonus)}
  ${section('Reactions', c.reactions)}
  ${section('Legendary Actions', c.legendary, legend)}
  ${section('Lair Actions', c.lair, c.lair?.length ? 'In its lair, on initiative count 20 (it loses ties), it uses one of these. It can’t use the same one two rounds in a row.' : '')}
  ${section('Around the Lair', c.region)}
  <div class="sb-src">${c.shared ? `From ${esc(c.boss)}. Your DM has Spoilers on` : c.own ? `Only you see this one${c.boss ? ', unless Spoilers is on' : ''}. From ${esc(c.book || c.from)}${c.page ? `, ${pageLink(c.book || c.from, c.page) || `page ${c.page}`}` : ''}${c.sure ? '' : '. Some numbers aren’t confirmed: check them in your own copy'}` : `Source: SRD ${esc(c.srd)} (CC-BY-4.0)${c.at ? `. In your ${esc(c.at[0])}: ${pageLink(c.at[0], c.at[1]) || `page ${c.at[1]}`}` : ''}`}</div>
</article>`;
}
