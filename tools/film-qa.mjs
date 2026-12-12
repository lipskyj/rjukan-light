// Film smoothness: opens a part's film over the live 3D world and counts dropped video frames. node tools/film-qa.mjs <base> [w h] [step]
import { chromium } from 'playwright';
const [base = 'http://127.0.0.1:5199/Rjukan/', w = 1920, h = 1080, step = 'p1.film'] = process.argv.slice(2);
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu', '--autoplay-policy=no-user-gesture-required'] });
const p = await b.newPage({ viewport: { width: +w, height: +h } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.goto(base + `?from=${step}`);
await p.waitForSelector('#sheet:not([hidden]) video', { timeout: 60000 });
await p.evaluate(() => { const v = document.querySelector('#sheet video'); v.currentTime = 0; return v.play(); }).catch(() => {});
await p.waitForTimeout(8000);
const r = await p.evaluate(async () => {
  const v = document.querySelector('#sheet video'), q = v.getVideoPlaybackQuality();
  let n = 0; const t0 = performance.now(); await new Promise(res => { const f = () => { n++; performance.now() - t0 < 2000 ? requestAnimationFrame(f) : res(); }; requestAnimationFrame(f); });
  return { t: v.currentTime.toFixed(1), total: q.totalVideoFrames, dropped: q.droppedVideoFrames, fps: Math.round(n / 2) };
});
console.log(`FILM ${step} ${w}x${h}: played ${r.t}s · dropped ${r.dropped}/${r.total} (${Math.round(100 * r.dropped / Math.max(1, r.total))}%) · page ${r.fps} fps${errs.length ? ' · ERRORS ' + errs.join(' | ') : ''}`);
await b.close();
