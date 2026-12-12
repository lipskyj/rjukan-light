// node tools/fps.mjs [w h] → frames per second, OLD (today's world) vs NEW, alternating 4 times, one page open at a time, in the game's own views; prints medians.
// Headless Chrome on the GPU, muted. Other chats' headless browsers share the GPU, so single readings are noisy: trust the medians.
// OLD=http://127.0.0.1:5413/look.html NEW=http://127.0.0.1:5414/look.html
import { chromium } from 'playwright';
const W = +(process.argv[2] || 1366), Hh = +(process.argv[3] || 768);
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const V = { square: 'world.alive(4); world.setSun(335, 14); at([0, .17, 1.2], [0, .95, -8], 60)', valley: 'world.setSun(335, 12); at([200, 64.7, 88.4], [0, 22, 22], 48)', mirrors: 'world.showMirrors(true); world.setSun(335, 12.5); at([40.5, 43.2, 43.1], [0, 16, -34], 50)' };
const R = { OLD: {}, NEW: {} };
const URLS = { OLD: process.env.OLD || 'http://127.0.0.1:5413/look.html', NEW: process.env.NEW || 'http://127.0.0.1:5414/look.html' };
for (let k = 0; k < 4; k++) for (const name of ['OLD', 'NEW']) { const p = await b.newPage({ viewport: { width: W, height: Hh } }); await p.goto(URLS[name]); await p.waitForTimeout(9000); // 9 s: the new world settles its automatic quality step first // one page at a time: open pages share the GPU
  for (const [v, js] of Object.entries(V)) (R[name][v] ||= []).push(await p.evaluate(async js => { const { world, THREE, H, at } = window.LOOK; eval(js); await new Promise(r => setTimeout(r, 500)); let n = 0; const t0 = performance.now(); await new Promise(r => { const f = () => { n++; performance.now() - t0 < 1500 ? requestAnimationFrame(f) : r(); }; requestAnimationFrame(f); }); return n / 1.5; }, js)); await p.close(); }
const med = a => { const s = [...a].sort((x, y) => x - y); return ((s[1] + s[2]) / 2).toFixed(0); };
for (const name of ['OLD', 'NEW']) console.log(name, `${W}x${Hh}`, Object.entries(R[name]).map(([v, a]) => `${v} ${med(a)}`).join(' · '), ' (all:', Object.values(R[name]).flat().map(x => x.toFixed(0)).join(' '), ')');
await b.close();
