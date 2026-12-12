// screenshots of the v02 cards at phone size: a "because" card (wrong, then right), a stamp, a challenge answer, certificate + teacher view
import { chromium } from 'playwright';
const U = process.env.URL || 'http://127.0.0.1:5191/';
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const W = +(process.argv[2] || 390), H = +(process.argv[3] || 844), mob = W < 700;
const ctx = await b.newContext({ viewport: { width: W, height: H }, isMobile: mob, hasTouch: mob });
const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
const tap = async s => { const l = p.locator(s).first(); mob ? await l.tap() : await l.click(); };
const shot = n => p.screenshot({ path: `qa-out/v02_${W}_${n}.png` });
await p.goto(U + '?from=p1.why'); await p.waitForSelector('#ask .box.why', { timeout: 90000 }); await p.waitForTimeout(700); await shot('why1');
await tap('#ask .opt >> nth=0'); await p.waitForTimeout(700); await shot('why2-wrong');
await tap('#ask .opt >> nth=1'); await p.waitForTimeout(800); await shot('why3-right');
await p.goto(U + '?from=p2.stamp'); await p.waitForSelector('#sheet .box.stampc', { timeout: 120000 }); await p.waitForTimeout(900); await shot('stamp');
await p.goto(U + '?from=p4.ch-color'); await p.waitForSelector('#ask .box.why', { timeout: 120000 }); await p.waitForTimeout(700); await shot('ch1');
await tap('#ask .opt >> nth=0'); await p.waitForTimeout(450); await shot('ch2-right');
await p.waitForTimeout(2200); await shot('ch3-world');
// end screen with a filled record
await p.evaluate(() => { const st = RJ.st; st.done = [true, true, true, true]; st.journal = { 1: 'יש מי שמפיק אור', 2: 'האור נע בקו ישר', 3: 'אותה זווית', 4: 'צבע = האור שחוזר' }; st.name = 'נועה';
  st.rec = { 1: { pred: { 'p1.lamp-predict': 1 }, why: { 'p1.why': 2 }, try: { 'p1.connect': 1 }, ch: {}, feel: 2, sec: 420 }, 2: { pred: { 'p2.shadow-predict': 1, 'p2.bend-predict': 1 }, why: { 'p2.why': 1 }, try: { 'p2.ride': 2 }, ch: {}, feel: 1, sec: 510 } }; localStorage.setItem('rjukan-v1', JSON.stringify(st)); });
await p.goto(U + '#teacher'); await p.waitForTimeout(1500); await shot('teacher');
await tap('#tvClose'); await p.evaluate(() => { document.querySelector('#cover').hidden = true; }); 
await p.evaluate(() => RJ.parts && document.querySelector('#nextBtn')); 
console.log(errs.length ? 'ERR ' + errs.join(' | ') : 'no errors');
await b.close();
