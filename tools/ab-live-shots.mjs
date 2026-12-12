// Blind A/B before a deploy: the same 4 views on two sites (live and a preview). node tools/ab-live-shots.mjs <siteA> <siteB> <outDir>
// Each view is saved as <out>/<view>_<A|B>.png; the caller maps A/B to live/preview and shuffles before the critic sees them.
import { chromium } from 'playwright';
import fs from 'node:fs';
const [A, B, out] = process.argv.slice(2); fs.mkdirSync(out, { recursive: true });
const TEAM = 'rjt-4e83aac022';
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio'] });
for (const [tag, site] of [['A', A], ['B', B]]) {
  const base = site.replace(/\/$/, '') + '/Rjukan/';
  const ctx = await b.newContext({ viewport: { width: 1366, height: 768 } }); const p = await ctx.newPage();
  // 1 the storyboard start page (the team's editor)
  await p.goto(base + 'storyboard/#t=' + TEAM); await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(3000);
  await p.screenshot({ path: `${out}/1-editor-start_${tag}.png` });
  // 2 the cards view with the first film card opened
  if (await p.locator('#vCards').count()) { await p.locator('#vCards').click(); await p.waitForTimeout(1200); }
  const open = p.locator('.card[data-id="p1.film"] [data-open]');
  if (await open.count()) { await open.first().click(); await p.waitForTimeout(2500); }
  else { const c = p.locator('.card[data-id="p1.film"]'); if (await c.count()) { await c.first().click().catch(() => {}); await p.waitForTimeout(1500); } }
  await p.locator('.card[data-id="p1.film"]').first().scrollIntoViewIfNeeded().catch(() => {}); await p.waitForTimeout(500);
  await p.screenshot({ path: `${out}/2-film-card_${tag}.png` });
  // 3 team version 1 in the game, 10 s after start (Jonatan added the question "READY?" there)
  const g = await ctx.newPage(); await g.goto(base + '?v=1'); await g.waitForTimeout(2500);
  if (await g.locator('#coverGo').count()) { await g.locator('#coverGo').click(); await g.waitForTimeout(800);
    for (let i = 0; i < 3; i++) { await g.locator('#introNext').click().catch(() => {}); await g.waitForTimeout(600); }
    await g.locator('#introGo').click().catch(() => {}); }
  await g.waitForTimeout(9000); await g.screenshot({ path: `${out}/3-team-version_${tag}.png` });
  // 4 the official game, cover screen (should look the same on both)
  const o = await ctx.newPage(); await o.goto(base); await o.waitForTimeout(3500); await o.screenshot({ path: `${out}/4-official-cover_${tag}.png` });
  await ctx.close();
}
await b.close(); console.log('shots in', out);
