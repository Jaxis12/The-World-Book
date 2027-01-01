// Figures with a painted picture instead of a pixel mini: Cyberpunk RED's ten roles. The pictures are the owner's books' own, so they come out of the private packs, never out of the site.
/** Which role's figure fits: the first of the ten that is in what they do ("Face of Trauma Team, Medtech"). Whoever has none keeps the plate with letters. roles: [[id, name]] */
export function roleOf(text, roles) { let best = null, at = 1e9; for (const [id, name] of roles) { const i = String(text || '').search(new RegExp(`\\b${name}\\b`, 'i')); if (i >= 0 && i < at) { at = i; best = id; } } return best && `role-${best}`; }
/** From a loaded Cyberpunk book: { pics: { role-solo: address }, of: { person: role-solo } }. */
export function cyberFaces({ CPR, picOf, nameOf }) { const roles = CPR.roles.map(r => [r.id, nameOf(r)]), pics = Object.fromEntries(roles.map(([id]) => [`role-${id}`, picOf(`role-${id}`)?.pic]).filter(q => q[1])); return { pics, of: Object.fromEntries(CPR.people.map(x => [x.id, roleOf(x.role, roles)]).filter(q => pics[q[1]])) }; }
/** Ready to draw: the same shape as the minis of D&D (art[ref]), with a painted picture in it. */
export async function portraits({ pics, of }) {
  const out = {}; await Promise.all(Object.entries(pics).map(async ([id, url]) => { try { const im = new Image(); im.src = url; await im.decode(); const k = Math.min(1, 420 / im.height), c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); out[id] = { photo: c }; } catch { /* a letter plate does as well */ } }));
  for (const [ref, id] of Object.entries(of)) if (out[id]) out[ref] = out[id]; return out;
}
const HUES = ['#e8c547', '#4fc3e8', '#e0679a', '#7bd88f', '#b98cf0', '#f08a4b', '#7fa6ff', '#d9d9d9'];
/** Enemies share a figure, so each kind gets a colour of its own. */
export const hueOf = ref => HUES[[...String(ref || '')].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7) % HUES.length];
