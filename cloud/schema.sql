-- Safe to run again: it only makes what's missing.
CREATE TABLE IF NOT EXISTS players (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, code TEXT UNIQUE);
CREATE TABLE IF NOT EXISTS characters (id TEXT PRIMARY KEY, owner INTEGER NOT NULL DEFAULT 0, rev INTEGER NOT NULL, changed INTEGER NOT NULL, data TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS characters_owner ON characters (owner);
CREATE TABLE IF NOT EXISTS tries (who TEXT PRIMARY KEY, n INTEGER NOT NULL, until INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS packs (id TEXT PRIMARY KEY, name TEXT NOT NULL, changed INTEGER NOT NULL, data TEXT NOT NULL);
-- The story, notes, bookmarks and settings: docs/js/itemrules.js says what an item is. seq goes up by one with every save, so anyone can ask "anything new since?".
-- Deleted items stay as empty rows (gone = 1), so other devices hear about it and what was inside them still has a place.
CREATE TABLE IF NOT EXISTS items (id TEXT PRIMARY KEY, owner INTEGER NOT NULL, kind TEXT NOT NULL, up TEXT NOT NULL DEFAULT '', see TEXT NOT NULL DEFAULT '"none"', rev INTEGER NOT NULL, seq INTEGER NOT NULL, changed INTEGER NOT NULL, gone INTEGER NOT NULL DEFAULT 0, data TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS items_seq ON items (seq);
CREATE TABLE IF NOT EXISTS pictures (id TEXT PRIMARY KEY, owner INTEGER NOT NULL, type TEXT NOT NULL, size INTEGER NOT NULL, changed INTEGER NOT NULL, data BLOB NOT NULL);
CREATE INDEX IF NOT EXISTS pictures_owner ON pictures (owner, size);
-- Players the DM gives full access: the book content (packs named *-private, books-private*, dm-full-*), never what's only for the DM.
CREATE TABLE IF NOT EXISTS access (player INTEGER PRIMARY KEY, full INTEGER NOT NULL DEFAULT 0, changed INTEGER NOT NULL);
-- What happened to the campaign roles that a player who runs a campaign should know: the DM stopped sitting in it as a player.
CREATE TABLE IF NOT EXISTS game_access (player INTEGER NOT NULL, game TEXT NOT NULL, changed INTEGER NOT NULL, PRIMARY KEY (player, game));
CREATE TABLE IF NOT EXISTS role_log (n INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER NOT NULL, camp TEXT NOT NULL, what TEXT NOT NULL);
-- The ready-made campaigns' battle maps for the live table (personal/load_maps.mjs puts them here). Only for whoever may run that campaign. info: what the list shows; data: { map, dm }; pic: a small picture.
CREATE TABLE IF NOT EXISTS maps (camp TEXT NOT NULL, id TEXT NOT NULL, changed INTEGER NOT NULL, mark TEXT NOT NULL, info TEXT NOT NULL, data TEXT NOT NULL, pic BLOB, PRIMARY KEY (camp, id));
