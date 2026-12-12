// The two steps ?from can't land on by itself: "ride again" (only after a missed cable car) and the certificate (on the ending).
// node tools/shots-extra.mjs <url> → public/storyboard/shots/{p2.ride-again,p4.cert}.jpg + index.json
import { chromium } from 'playwright';
import sharp from 'sharp';
import fs from 'node:fs';
const URL = process.argv[2] || 'http://127.0.0.1:5202/', dir = 'public/storyboard/shots';
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = async () => (await b.newContext({ viewport: { width: 1366, height: 768 }, deviceScaleFactor: 1 })).newPage();
const save = async (p, id) => { await p.waitForTimeout(1100); await sharp(await p.screenshot()).resize(480).jpeg({ quality: 74 }).toFile(`${dir}/${id}.jpg`); console.log('shot', id); };
// ride again: open the ride and let the cabin pass without tapping "יש שמש!"
{ const p = await page(); await p.goto(URL + '?from=p2.ride');
  const ok = await p.waitForFunction(() => window.RJ && RJ.step === 'p2.ride-again', null, { timeout: 60000 }).then(() => true).catch(() => false);
  if (ok) await save(p, 'p2.ride-again'); else console.log('no shot: p2.ride-again'); }
// certificate: finish the finale, the ending shows the certificate card
{ const p = await page(); await p.goto(URL + '?from=p4.finale');
  await p.waitForFunction(() => window.RJ && RJ.step === 'p4.finale' && !RJ.ff, null, { timeout: 30000 }); await p.waitForTimeout(900);
  await p.locator('#dock .btn.primary').click();
  const ok = await p.waitForSelector('#end:not([hidden]) .cert', { timeout: 20000 }).then(() => true).catch(() => false);
  if (ok) { await p.locator('#endCert').scrollIntoViewIfNeeded(); await save(p, 'p4.cert'); } else console.log('no shot: p4.cert'); }
await b.close();
fs.writeFileSync(`${dir}/index.json`, JSON.stringify(fs.readdirSync(dir).filter(f => f.endsWith('.jpg')).map(f => f.slice(0, -4))));
