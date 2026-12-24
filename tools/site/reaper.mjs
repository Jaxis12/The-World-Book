// Closes test browsers that were left behind. browser.mjs starts it by itself: every 20 s it closes any test browser whose
// program has stopped (also when that program was force-killed, which skips its own clean-up), and it quits when no test
// browser is left. To close every test browser now, by hand:   node tools/site/reaper.mjs --all
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

export const LOCK = path.join(os.tmpdir(), 'worldbook-browser-reaper.pid');
const TAG = /worldbook-browser-(\d+)-[A-Za-z0-9]+/;
const alive = pid => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };
const ps = cmd => spawnSync('powershell', ['-NoProfile', '-Command', cmd], { encoding: 'utf8', timeout: 60000, windowsHide: true }).stdout || '';

/** The test browsers running now: [{ pid, owner (the program that opened it, or 0 for an old one), home }] */
export function testBrowsers() {
  if (process.platform !== 'win32') return [];
  return ps(`Get-CimInstance Win32_Process -Filter "Name='msedge.exe' OR Name='chrome.exe'" | Where-Object { $_.CommandLine -like '*worldbook-browser-*' } | ForEach-Object { [string]$_.ProcessId + '|' + $_.CommandLine }`)
    .split(/\r?\n/).filter(Boolean).map(l => { const [pid, ...c] = l.split('|'), cmd = c.join('|'), m = cmd.match(TAG), h = cmd.match(/--user-data-dir="?([^"]+?worldbook-browser-[^"\s]+)/);
      return { pid: Number(pid), owner: m ? Number(m[1]) : 0, home: h ? h[1] : '' }; });
}

/** Closes the browsers whose program has stopped (all of them with all = true). Returns how many were closed. */
export function reap(all = false) {
  const gone = testBrowsers().filter(b => all || !b.owner || !alive(b.owner));
  if (gone.length) ps(gone.map(b => `Stop-Process -Id ${b.pid} -Force -ErrorAction SilentlyContinue`).join('; '));
  for (const home of new Set(gone.map(b => b.home).filter(Boolean))) try { fs.rmSync(home, { recursive: true, force: true }); } catch { /* the computer cleans its temporary folder itself */ }
  return gone.length;
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'))) {
  if (process.argv.includes('--all')) { console.log(`Closed ${reap(true)} test browser processes.`); process.exit(0); }
  fs.writeFileSync(LOCK, String(process.pid));
  let empty = 0;
  const tick = () => { reap(); empty = testBrowsers().length ? 0 : empty + 1; if (empty >= 3) { try { if (fs.readFileSync(LOCK, 'utf8') === String(process.pid)) fs.rmSync(LOCK); } catch { /* gone already */ } process.exit(0); } };
  setInterval(tick, 20000); tick();
}
