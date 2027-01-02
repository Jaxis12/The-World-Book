// Where everything comes from, and the licences.
import { data } from '../../../js/shared/world.js';
import { view, setTitle, $ } from '../../../js/shared/page.js';

export function creditsView({ DB }) {
  setTitle('Credits');
  const n51 = DB.list.filter(c => c.srd === '5.1').length;
  view.innerHTML = `<section class="page credits">
    <h1>Credits</h1>
    <h2>Rules text</h2>
    <p>This work includes material from the System Reference Document 5.2 (“SRD 5.2”) by Wizards of the Coast LLC, available at <a href="https://www.dndbeyond.com/srd" target="_blank" rel="noopener">https://www.dndbeyond.com/srd</a>. The SRD 5.2 is licensed under the Creative Commons Attribution 4.0 International License, available at <a href="https://creativecommons.org/licenses/by/4.0/legalcode" target="_blank" rel="noopener">https://creativecommons.org/licenses/by/4.0/legalcode</a>.</p>
    <p>${n51} creatures that are not in SRD 5.2 come from the System Reference Document 5.1 (“SRD 5.1”) by Wizards of the Coast LLC, available at <a href="https://dnd.wizards.com/resources/systems-reference-document" target="_blank" rel="noopener">https://dnd.wizards.com/resources/systems-reference-document</a>. The SRD 5.1 is licensed under the Creative Commons Attribution 4.0 International License, available at <a href="https://creativecommons.org/licenses/by/4.0/legalcode" target="_blank" rel="noopener">https://creativecommons.org/licenses/by/4.0/legalcode</a>. Each stat block says which SRD it comes from.</p>
    <p>The older versions of spells in Old Arcana also come from SRD 5.1, credited above. The notes on what has changed were written for this book.</p>
    <p>Stat blocks were converted from the open <a href="https://github.com/5e-bits/5e-database" target="_blank" rel="noopener">5e-database</a> (MIT License) and reformatted for this book.</p>
    <h2>Character builder</h2>
    <p>Classes, species, feats, spells, equipment, 12 subclasses and 4 backgrounds are from SRD 5.2, credited above. The text was taken from the 5e-database and from <a href="https://github.com/open5e/open5e-api" target="_blank" rel="noopener">Open5e</a>. Short descriptions were written for this book, and older features were moved to the levels the 2024 rules use.</p>
    <p>Backgrounds marked Level Up: this work includes material taken from the A5E System Reference Document (A5ESRD) by EN Publishing and available at <a href="https://a5esrd.com" target="_blank" rel="noopener">A5ESRD.com</a>, based on Level Up: Advanced 5th Edition, available at <a href="https://www.levelup5e.com" target="_blank" rel="noopener">www.levelup5e.com</a>. The A5ESRD is licensed under the Creative Commons Attribution 4.0 International License available at <a href="https://creativecommons.org/licenses/by/4.0/legalcode" target="_blank" rel="noopener">https://creativecommons.org/licenses/by/4.0/legalcode</a>.</p>
    <p>Subclasses and backgrounds marked Tome of Heroes, Tal'Dorei Campaign Setting or Open5e are Open Game Content, used under the Open Game License 1.0a. This site isn't affiliated with or endorsed by their publishers.</p>
    <details><summary>Open Game License 1.0a and copyright notices</summary><div class="ogl" id="ogl">Loading…</div></details>
    <h2>Look up</h2>
    <p>Conditions, magic items, poisons, weapon properties and what gear does are from SRD 5.2, credited above. The data was taken from the 5e-database and from Open5e. The short rules entries were written for this book from SRD 5.2.</p>
    <h2>Mini art</h2>
    <p>Most mini art is adapted from the <a href="https://github.com/crawl/tiles" target="_blank" rel="noopener">Dungeon Crawl Stone Soup tiles</a>, from the CC0 (public domain) release, recoloured and reduced to an outline plus three tones. Thank you to the Crawl tile artists. Other art is original to this book; each creature's page says where its art came from.</p>
    <h2>Item pictures</h2>
    <p>The little pictures beside items are from <a href="https://game-icons.net" target="_blank" rel="noopener">game-icons.net</a>, used under the <a href="https://creativecommons.org/licenses/by/3.0/" target="_blank" rel="noopener">Creative Commons Attribution 3.0 licence</a>. Made by Lorc, Delapouite, Skoll, Willdabeast, Carl Olsen, Sbed, Faithtoken, Caro Asercion, Lucasms, John Colburn and others. Their background was taken out and this book gives them their colours; who made which is written in <a href="worlds/dnd/items/itemart.svg">the file itself</a>.</p>
    <p class="hint">The World Book is an unofficial fan project and is not affiliated with or endorsed by Wizards of the Coast.</p>
  </section>`;
  const box = $('#ogl'); data('players').then(d => { box.textContent = d.ogl; }, () => { box.textContent = 'Could not load the license text. See https://open5e.com/legal'; });
}
