// Pages a World Book adds to the Story, next to Map, Journal and Party: { id (the address: #/story/<id>), name, icon, view(S, host) → { refresh, busy, end }, count() (a number on the tab), show(S), quiet: true for one that only gets a tab while it's open }.
// The book adds its own (worlds/dnd/pages.js does), so the story needs to know nothing about them.
export const morePages = [];
export const addPage = p => { if (!morePages.some(x => x.id === p.id)) morePages.push(p); };
