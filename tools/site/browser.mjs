// A browser without a window, for checks: Edge or Chrome as installed on this computer. Nothing to install.
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { LOCK } from './reaper.mjs';

const PLACES = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'];
export const found = () => PLACES.find(p => fs.existsSync(p)) || null;
const wait = ms => new Promise(r => setTimeout(r, ms));
/** Keeps one reaper running (reaper.mjs): it closes this program's browsers even if this program is force-killed. */
function reaper() {
  try { const pid = Number(fs.readFileSync(LOCK, 'utf8')); process.kill(pid, 0); return; } catch { /* none running */ }
  spawn(process.execPath, [new URL('./reaper.mjs', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')], { detached: true, stdio: 'ignore', windowsHide: true }).unref();
}

/** Serves a folder. Resolves with { url, stop }. */
export function serve(dir, port = 0) {
  const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };
  const s = http.createServer((q, r) => { const f = path.join(dir, decodeURIComponent(new URL(q.url, 'http://x').pathname).replace(/\/$/, '/index.html')); if (!f.startsWith(path.resolve(dir)) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404).end(); return; } r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
  return new Promise((ok, no) => { s.on('error', no); s.listen(port, '127.0.0.1', () => ok({ url: `http://127.0.0.1:${s.address().port}/`, stop: () => { s.closeAllConnections(); s.close(); } })); });
}

/** Opens the browser with an empty profile of its own. tab() gives a page: { go(url), run(code), size(w, h), calm(on), wrong } */
export async function browser() {
  const exe = found(); if (!exe) throw new Error('No Edge or Chrome on this computer.');
  reaper(); const home = fs.mkdtempSync(path.join(os.tmpdir(), `worldbook-browser-${process.pid}-`)),      // the folder names its program, for the reaper
    p = spawn(exe, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${home}`, '--no-first-run', '--disable-gpu', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--disable-extensions', 'about:blank'], { stdio: 'ignore' }), at = path.join(home, 'DevToolsActivePort');
  for (let i = 0; !fs.existsSync(at) || !fs.readFileSync(at, 'utf8').includes('\n'); i++) { if (i > 150) { p.kill(); throw new Error('The browser didn’t start.'); } await wait(100); }
  const port = fs.readFileSync(at, 'utf8').split('\n')[0];
  const ctx = async () => {
    const t = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json(), ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
    let n = 0; const open = new Map(), page = { wrong: [] }, send = (method, params = {}) => new Promise((ok, no) => { const id = ++n, late = setTimeout(() => { open.delete(id); no(new Error(`The browser didn’t answer: ${method} ${(params.expression || params.url || '').slice(0, 120)}`)); }, 60000), end = f => v => { clearTimeout(late); f(v); }; open.set(id, { ok: end(ok), no: end(no) }); ws.send(JSON.stringify({ id, method, params })); });      // a page that changes at the wrong moment never answers
    ws.onmessage = m => {
      const d = JSON.parse(m.data); if (d.id) { const o = open.get(d.id); open.delete(d.id); if (!o) return; if (d.error) o.no(new Error(d.error.message)); else o.ok(d.result); return; } const q = d.params;
      if (d.method === 'Runtime.exceptionThrown') page.wrong.push((q.exceptionDetails.exception?.description || q.exceptionDetails.text).split('\n').slice(0, 2).join(' '));
      if (d.method === 'Runtime.consoleAPICalled' && q.type === 'error') page.wrong.push(q.args.map(a => a.value ?? a.description).join(' '));
      if (d.method === 'Page.javascriptDialogOpening') { page.wrong.push(`pop-up (${q.type}, answered OK): ${q.message}`); send('Page.handleJavaScriptDialog', { accept: true }).catch(() => {}); }      // a pop-up would freeze the page
      if (d.method === 'Network.responseReceived' && q.response.status >= 400) page.wrong.push(`${q.response.status} ${q.response.url}`);
    };
    for (const x of ['Runtime', 'Network', 'Page']) await send(`${x}.enable`);
    page.run = async code => { const r = await send('Runtime.evaluate', { expression: `(async () => { ${code} })()`, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
    page.go = async url => { await send('Page.navigate', { url }); await wait(150); for (let i = 0; i < 100; i++) { try { if (await page.run('return document.readyState === "complete"')) return; } catch { /* the page is changing */ } await wait(100); } };
    page.size = (width, height) => send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 600 });
    page.phone = async (width = 390, height = 844) => {      // a phone: small screen, touch, a phone's browser name
      await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 2, mobile: true });
      await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
      await send('Emulation.setUserAgentOverride', { userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36' });
    };
    page.calm = on => send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: on ? 'reduce' : 'no-preference' }] });
    page.shot = async file => fs.writeFileSync(file, Buffer.from((await send('Page.captureScreenshot', {})).data, 'base64'));
    return page;
  };
  // Edge's launcher starts the real browser and quits, so the browser is found by its own profile folder and closed with all its helpers.
  const tree = () => { p.kill(); if (process.platform === 'win32') spawnSync('powershell', ['-NoProfile', '-Command', `Get-CimInstance Win32_Process -Filter "Name='msedge.exe' OR Name='chrome.exe'" | Where-Object { $_.CommandLine -like '*${path.basename(home)}*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }`], { stdio: 'ignore', timeout: 30000 }); };
  process.once('exit', tree);      // a test that stops early doesn't leave its browser behind
  return { tab: ctx, stop: async () => { const gone = new Promise(r => p.once('exit', r)); tree(); await Promise.race([gone, wait(3000)]); await wait(300); try { fs.rmSync(home, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }); } catch { /* the computer cleans its temporary folder itself */ } } };
}
