// STARTER: a campaign any player can start and run. Copy to docs/worlds/<id>/campaigns.js. Imports nothing.
// Why it works like this, and what the server does: systems/story.md, "A campaign any player can run". Who gets which thing: seeFor in secrets.js.
//
// A campaign here: { id, gm, who: [4, 5], name, over }. gm: the number of whoever made it (the item's owner). who: the players they invited.
// A character: { id, owner, camp }. camp: the campaign its own player put it in. Number 0 is the site's DM.

const nums = v => (Array.isArray(v) ? [...new Set(v.filter(n => Number.isInteger(n) && n >= 0))] : []);

/** What's saved for a new campaign (as the d of an item of kind `a`; the item's owner is its game master). me: who makes it, never in their own list of players. */
export const newCampaign = (game, me, { name, who, now = Date.now() } = {}) => ({ g: game, t: 'camp', name: String(name ?? '').trim().slice(0, 60) || 'A campaign', who: nums(who).filter(n => n !== me), over: false, made: now });
/** An item as a campaign, for the functions here and in secrets.js. */
export const campaign = item => ({ id: item.id, gm: item.owner, who: nums(item.d?.who), name: item.d?.name || '', over: !!item.d?.over });
/** Whether this person runs this campaign. Ask this everywhere, never "is it the site's DM?": somebody runs one campaign and plays in the next. */
export const isGm = (camp, me) => !!camp && camp.gm === me;
/** Everyone who gets the campaign itself: its game master, its players, and the site's DM, who can always look. */
export const table = camp => [...new Set([0, camp.gm, ...camp.who])];
/** The characters that play in it. Both sides said yes: the game master invited the player, and the player put the character in. */
export const crewOf = (camp, characters) => characters.filter(c => c.camp === camp.id && (c.owner === camp.gm || camp.who.includes(c.owner)));
/** Whether somebody may see and change what a character has left (health, uses): its own player, and the game master of the campaign it's in. Not the whole sheet.
 *  It only answers "may they?". The server lets nobody but the character's player and the site's DM save a character, so a game master's change goes as a note that the
 *  player's own page puts in: act, onAct and foldActs in docs/worlds/_template/store.js. */
export const mayTouch = (camp, me, c) => c.owner === me || (isGm(camp, me) && crewOf(camp, [c]).length > 0);
/** The game master looks as one of the players: only what the server would send that player. things: items with an owner and a see ('none', 'all' or people's numbers). */
export const lookAs = (camp, player, things) => (camp.who.includes(player) ? things.filter(t => t.owner === player || t.see === 'all' || (Array.isArray(t.see) && t.see.includes(player))) : []);
/** The site's DM lets players run a published campaign. Saved as an item of the DM's own, it opens the hidden pack dm-<game>-<from> for them. From anybody else it does nothing. */
export const letRun = (game, from, who) => ({ g: game, t: 'runs', from, who: nums(who) });
