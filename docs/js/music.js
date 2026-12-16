// The music player: a small box in the corner that keeps playing while you turn pages.
import { esc } from './statblock.js';
import { icon } from './ui.js';

/** How to play an address here: {kind, src, tall} or null if it can only be opened in a new tab. Only known players are ever put in the page. */
export function player(url) {
  let u; try { u = new URL(url); } catch { return null; } if (u.protocol !== 'https:') return null;
  const host = u.hostname.replace(/^(www|m)\./, ''), id = v => (/^[\w-]{5,64}$/.test(v || '') ? v : '');
  if (['youtube.com', 'music.youtube.com', 'youtu.be', 'youtube-nocookie.com'].includes(host)) {
    const v = id(host === 'youtu.be' ? u.pathname.slice(1) : u.searchParams.get('v') || /^\/(?:shorts|live|embed)\/([\w-]+)/.exec(u.pathname)?.[1]), list = id(u.searchParams.get('list')), start = parseInt(u.searchParams.get('t') || u.searchParams.get('start'), 10);
    if (!v && !list) return null;
    return { kind: 'YouTube', tall: true, src: `https://www.youtube-nocookie.com/embed/${v || 'videoseries'}?autoplay=1${list ? `&list=${list}` : ''}${start > 0 ? `&start=${start}` : ''}${v && !list ? `&loop=1&playlist=${v}` : ''}` };
  }
  if (host === 'open.spotify.com') { const m = /^\/(?:intl-[a-z]+\/)?(?:embed\/)?(track|album|playlist|episode|show|artist)\/([A-Za-z0-9]{10,40})/.exec(u.pathname); return m && { kind: 'Spotify', src: `https://open.spotify.com/embed/${m[1]}/${m[2]}` }; }
  if (host === 'soundcloud.com' && u.pathname.length > 3) return { kind: 'SoundCloud', src: `https://w.soundcloud.com/player/?auto_play=true&visual=false&url=${encodeURIComponent(`https://soundcloud.com${u.pathname}`)}` };
  if (host === 'music.apple.com') return { kind: 'Apple Music', src: `https://embed.music.apple.com${u.pathname}${u.searchParams.get('i') ? `?i=${encodeURIComponent(u.searchParams.get('i'))}` : ''}` };
  if (/\.(mp3|ogg|oga|m4a|wav|flac|opus)$/i.test(u.pathname)) return { kind: 'Sound file', audio: true, src: u.href };
  return null;
}
let dock = null;
export function play(url, title) {
  const p = player(url); if (!p) { window.open(url, '_blank', 'noopener,noreferrer'); return; }
  dock?.remove(); dock = document.createElement('aside'); dock.className = `dock no-print${p.tall ? ' tall' : ''}`; dock.setAttribute('aria-label', 'Music');
  dock.innerHTML = `<header><b>${esc(title || p.kind)}</b><button type="button" class="m" aria-label="Make it smaller" title="Make it smaller">${icon('minus')}</button><button type="button" class="q" aria-label="Stop the music" title="Stop">${icon('close')}</button></header>
    ${p.audio ? `<audio controls autoplay loop src="${esc(p.src)}"></audio>` : `<iframe src="${esc(p.src)}" title="${esc(title || p.kind)}" allow="autoplay; encrypted-media; picture-in-picture" referrerpolicy="strict-origin-when-cross-origin" loading="eager"></iframe>`}
    <p>Doesn’t play? <a href="${esc(url)}" target="_blank" rel="noopener noreferrer">Open it in ${esc(p.audio ? 'a new tab' : p.kind)}</a></p>`;
  dock.querySelector('.q').onclick = () => { dock.remove(); dock = null; };
  dock.querySelector('.m').onclick = e => { const s = dock.classList.toggle('mini'); e.currentTarget.title = s ? 'Make it bigger' : 'Make it smaller'; e.currentTarget.innerHTML = icon(s ? 'plus' : 'minus'); };
  document.body.append(dock);
}
