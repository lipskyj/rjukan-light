// v3 behind the doors (rjukan-v3-3d docs/openworld-brief_2026-12-10.md, loop 2): a door opens v3 in a frame over the paused world,
// straight inside that place (v3's flow-ow/ow.js). Leaving the place there hides the frame and puts Ingrid back outside the door, where
// she stood. The frame stays loaded, so the next door of part 1 opens without a page load. Both pages come from one site, so they share
// the browser's saved state; the seven finds of part 1 show on the world's screen as v3 reports them.
import gsap from 'gsap';
import { $, RM } from '../ui.js';
import { sfx } from '../audio.js';

const TRAY_KEY = 'rjukan-ow-tray';
// the world's doors → the place in v3 (loop 2: the café door is v3's restaurant; the street, the red house, the cellar, the kids and the
// cable car come in loop 3)
export function makeV3Frame({ W, walker, rooms }) {
  const base = new URLSearchParams(location.search).get('v3url') || '../v3/';
  const fr = document.createElement('iframe'); fr.id = 'v3frame'; fr.title = 'v3'; fr.hidden = true; fr.setAttribute('allow', 'autoplay; fullscreen');
  document.body.append(fr);
  const tray = document.createElement('div'); tray.id = 'v3tray'; tray.setAttribute('aria-hidden', 'true'); $('#open').append(tray);
  let loaded = false, inside = '', t0 = 0, ready = false;
  const log = []; window.RJ && (window.RJ.v3log = log);   // for the checks: each door, how long the frame took
  function drawTray(list) {
    if (!Array.isArray(list) || !list.length) { tray.hidden = true; return; }
    tray.innerHTML = list.map(i => `<span class="v3t${i.done ? ' done' : i.found ? ' found' : ''}" data-id="${i.id}" ${i.found ? ` title="${i.label}"><img src="${i.icon}" alt="">` : '><b>?</b>'}</span>`).join('');
    tray.hidden = false;
  }
  try { drawTray(JSON.parse(localStorage.getItem(TRAY_KEY) || 'null')); } catch {}
  function open(place) {
    if (inside) return; inside = place; sfx('click'); t0 = performance.now();
    walker.cancelWay(); document.body.classList.add('d-room-open', 'v3-in');
    W.renderer.setAnimationLoop(null);                                   // the valley stops while she is inside (as the old rooms did)
    if (!loaded) { loaded = true; fr.src = `${base}?ow=${encodeURIComponent(place)}#s=p1.explore`; }
    else fr.contentWindow?.postMessage({ rj: 'ow-enter', place }, location.origin);
    fr.hidden = false; if (!RM) gsap.fromTo(fr, { opacity: 0 }, { opacity: 1, duration: .35 });
    fr.focus();
    log.push({ place, at: Math.round(t0), first: !ready });
  }
  function close(d) {
    const was = inside; inside = ''; fr.hidden = true; document.body.classList.remove('d-room-open', 'v3-in');
    W.renderer.setAnimationLoop(() => W.frame());
    // back outside the door she went in by, facing away from it
    const S0 = rooms?.SETS?.cafe; if (was === 'restaurant' && S0) { walker.teleport(S0.outside.x, S0.outside.z); walker.face(S0.outside.x * 2 - S0.door.x, S0.outside.z * 2 - S0.door.z); }
    if (d?.tray) { drawTray(d.tray); try { localStorage.setItem(TRAY_KEY, JSON.stringify(d.tray)); } catch {} }
    const last = log[log.length - 1]; if (last) last.back = Math.round(performance.now() - t0);
    fr.blur(); W.renderer.domElement.focus?.(); window.focus();
    if (!RM) gsap.fromTo('#v3tray .v3t', { scale: 1.25 }, { scale: 1, duration: .5, stagger: .05, ease: 'back.out(2)' });
  }
  addEventListener('message', e => {
    if (e.origin !== location.origin || !e.data || typeof e.data !== 'object') return;
    if (e.data.rj === 'ow-ready') { ready = true; const last = log[log.length - 1]; if (last && last.ready == null) last.ready = Math.round(performance.now() - t0); if (e.data.tray) drawTray(e.data.tray); }
    if (e.data.rj === 'ow-exit') close(e.data);
  });
  if (rooms) rooms.v3Door = open;
  return { open, close, get inside() { return inside; }, frame: fr };
}
