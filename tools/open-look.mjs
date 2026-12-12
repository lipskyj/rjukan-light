// node tools/open-look.mjs [w h] → first look at the open valley (?open=1): screenshots at a few spots + console errors. Headless, muted.
import { chromium } from 'playwright';
const W = +(process.argv[2] || 1366), Hh = +(process.argv[3] || 768), URL = (process.env.URL || 'http://127.0.0.1:5190/') + '?open=1&fresh=1&intro=0';
const mobile = W < 900 && process.env.TOUCH !== '0';
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: W, height: Hh }, deviceScaleFactor: 1, hasTouch: mobile, isMobile: mobile });
const p = await ctx.newPage(); const errs = [];
p.on('pageerror', e => errs.push('PAGEERR ' + e.message)); p.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.type().toUpperCase() + ' ' + m.text()); });
await p.goto(URL); await p.waitForFunction(() => window.RJ?.open, null, { timeout: 20000 }); await p.waitForTimeout(2500);
const tag = process.env.TAG || `look${W}`;
const shot = n => p.screenshot({ path: `qa-open/${tag}_${n}.png` });
await shot('home');
const spots = (process.env.SPOTS || 'square,school,ridge,vemork,mirror,cable').split(',');
for (const id of spots) {
  await p.evaluate(id => { const o = RJ.open, q = o.PLACES[id]; o.walker.teleport(q.x + (q.far ? 3 : 1.6), q.z + (q.far ? 5 : 2.2)); o.walker.st.heading = o.walker.st.yaw = Math.atan2(q.x - o.walker.P.x, q.z - o.walker.P.z); }, id);
  await p.waitForTimeout(900); await shot(id);
}
console.log(errs.join('\n') || 'no errors'); await b.close();
