// each end-of-part film in the live game: jump to it (?from=pN.film), check the video loads and plays, then "continue" opens the feel card
import { chromium } from 'playwright';
const URL = 'https://spontaneous-daifuku-fac1fc.netlify.app/rjukan/';
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--autoplay-policy=no-user-gesture-required'] });
for (const [w, h, mob] of [[390, 844, true], [1366, 768, false]]) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: mob, hasTouch: mob });
  for (const n of (process.env.STEPS || '1,2,3,4').split(',')) {
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto(URL + '?from=' + (process.env.KIND === 'prologue' ? 'p1.prologue' : process.env.KIND === 'opener' ? 'p' + n + '.opener' : 'p' + n + '.film'));
    await p.waitForSelector('#sheet .box.film video', { timeout: 120000 });
    await p.waitForFunction(() => document.querySelector('#sheet video').readyState >= 2, null, { timeout: 60000 });
    const t1 = await p.evaluate(() => document.querySelector('#sheet video').currentTime); await p.waitForTimeout(2500);
    const v = await p.evaluate(() => { const v = document.querySelector('#sheet video'), r = v.getBoundingClientRect(), bx = document.querySelector('#sheet .box').getBoundingClientRect();
      return { dur: +v.duration.toFixed(1), t: +v.currentTime.toFixed(1), w: Math.round(r.width), h: Math.round(r.height), boxFits: bx.bottom <= innerHeight + 1 && bx.right <= innerWidth + 1, title: document.querySelector('#sheet h2').textContent }; });
    await p.screenshot({ path: `qa-out/film${n}_${w}.png` });
    await p.locator('#sheet .acts .btn').first().click();
    await p.waitForTimeout(800);
    const next = await p.evaluate(() => document.querySelector('#sheet .box')?.className || (document.querySelector('#sheet').hidden ? 'closed' : '?'));
    console.log(w, 'film' + n, JSON.stringify(v), 'played', t1, '->', v.t, 'next:', next, errs.length ? 'ERR ' + errs.join(' | ') : 'no errors');
    await p.close();
  }
  await ctx.close();
}
await b.close();
