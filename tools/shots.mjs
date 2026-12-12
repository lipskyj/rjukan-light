// One real screenshot per step id, for the storyboard cards: opens /?from=<id> for every step (headless, muted, computer screen 1366×768:
// Jonatan, 2026-10-28: "In editor don't show phone screen. I need PC") and saves public/storyboard/shots/<id>.jpg (480 px wide, 16:9). A step that only appears on some paths (e.g. "ride again")
// gets no shot; the card then shows its type picture. node tools/shots.mjs [url]
import { chromium } from 'playwright';
import sharp from 'sharp';
import fs from 'node:fs';
const URL = process.argv[2] || 'http://127.0.0.1:5195/';
const C = JSON.parse(fs.readFileSync('content/rjukan.content.json', 'utf8'));
const dir = 'public/storyboard/shots'; fs.mkdirSync(dir, { recursive: true });
// ONLY_MISSING=1: shoot only steps that have no shot yet (new steps another chat added), and keep the rest
const have = new Set(fs.readdirSync(dir).filter(f => f.endsWith('.jpg')).map(f => f.slice(0, -4)));
const ids = C.parts.flatMap(p => p.steps.map(s => s.id)).filter(id => !process.env.ONLY_MISSING || !have.has(id));
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const got = [], miss = [];
// one fresh context per shot, and one retry: on a busy PC a WebGL page can crash, and that must not stop the whole set
async function shoot(id) {
  const ctx = await b.newContext({ viewport: { width: 1366, height: 768 }, deviceScaleFactor: 1 });
  try {
    const p = await ctx.newPage();
    await p.goto(URL + '?from=' + id, { timeout: 60000 });
    if (!(await p.waitForFunction(id => window.RJ && RJ.step === id && !RJ.ff, id, { timeout: 30000 }).then(() => true).catch(() => false))) return false;
    await p.waitForTimeout(1100); await sharp(await p.screenshot()).resize(480).jpeg({ quality: 74 }).toFile(`${dir}/${id}.jpg`); return true;
  } catch { return null; } finally { await ctx.close().catch(() => {}); }
}
for (const id of ids) {
  let r = await shoot(id); if (r === null) r = await shoot(id);
  (r ? got : miss).push(id);
}
await b.close();
fs.writeFileSync(`${dir}/index.json`, JSON.stringify(fs.readdirSync(dir).filter(f => f.endsWith('.jpg')).map(f => f.slice(0, -4))));
console.log(`shots: ${got.length}/${ids.length}` + (miss.length ? `  no shot: ${miss.join(', ')}` : ''));
