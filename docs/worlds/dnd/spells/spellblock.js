// The creature a spell makes (a steed, a dragon spirit…), shown like a monster's stat block. Its numbers depend on the spell's level, so
// AC, Hit Points and the rest are text. It's a file of its own, so a browser holding an older statblock.js still works.
import { esc, mod } from '../monsters/statblock.js';
const ABIL = ['STR', 'DEX', 'CON', 'INT', 'WIS', 'CHA'], sign = n => (n >= 0 ? '+' : '−') + Math.abs(n);
const line = (k, v) => (v ? `<div class="sb-line"><strong>${k}</strong> ${esc(v)}</div>` : '');
const lead = t => esc(t).replace(/((?:Melee|Ranged) Attack Roll:|Hit:|Failure:|Success:|(?:Strength|Dexterity|Constitution|Intelligence|Wisdom|Charisma) Saving Throw:)/g, '<em>$1</em>');
const part = (title, list) => (list?.length ? `<h3 class="sb-h">${title}</h3>${list.map(f => `<div class="feat"><p><strong class="fname">${esc(f.name)}.</strong> ${lead(f.desc)}</p></div>`).join('')}` : '');
export const spellCreature = b => `<div class="sb-box"><div class="statblock">
  <div class="sb-name">${esc(b.name)}</div><div class="sb-type">${esc(b.type)}</div><hr class="sb-rule">
  ${line('AC', b.ac)}${line('HP', b.hp)}${line('Speed', b.speed)}<hr class="sb-rule">
  <div class="abilities">${b.abilities.map((s, i) => `<div class="ab"><div class="ab-n">${ABIL[i]}</div><div class="ab-s">${s}</div><div class="ab-m" title="modifier">${sign(mod(s))}</div><div class="ab-v" title="saving throw">${sign(b.saves?.[ABIL[i]] ?? mod(s))}</div></div>`).join('')}</div><hr class="sb-rule">
  ${['Resistances', 'Immunities', 'Senses', 'Languages', 'CR'].map(k => line(k, b[k.toLowerCase()])).join('')}
  ${part('Traits', b.traits)}${part('Actions', b.actions)}${part('Bonus Actions', b.bonus)}
</div></div>`;
