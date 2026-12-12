import { chromium } from 'playwright';
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu'] });
for (const [w, h, tag] of [[1366, 768, 'desk'], [390, 844, 'phone']]) {
  const p = await b.newPage({ viewport: { width: w, height: h }, isMobile: w < 700, hasTouch: w < 700 });
  p.on('pageerror', e => console.log('ERR', e.message));
  await p.goto('http://127.0.0.1:5199/Rjukan/?from=p4.blue#p4'); await p.waitForTimeout(6500);
  await p.locator('.lt[data-l=blue]').click(); await p.waitForTimeout(1200); await p.screenshot({ path: `qa-out/flag_${tag}.png` });
  await p.close();
}
await b.close();
