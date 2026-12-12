// Run right after every --prod deploy of the Rjukan site: node tools/mark-live.mjs
// Saves the exact source of what is now live to C:/Dev/rjukan-apply/live-src, with the live deploy id. The team's
// "שליחה ל־Claude" (tools/apply-worker.mjs) builds from this copy, never from this folder, so unfinished work here
// (another chat's, not yet approved) can't go live with a team text edit. The worker refuses to deploy when the live
// deploy id is not the one recorded here.
import fs from 'node:fs';
import path from 'node:path';
const SRC = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, '$1')), '..');
const LIVE = 'C:/Dev/rjukan-apply/live-src', SITE_ID = '88ddc5a4-7dce-4849-bf80-4d32458b2124';
export const DIRS = ['src', 'content', 'public', 'storyboard', 'netlify', 'tools'], FILES = ['index.html', 'vite.config.js', 'package.json'];
export async function liveDeployId() {
  const token = Object.values(JSON.parse(fs.readFileSync(process.env.APPDATA + '/netlify/Config/config.json', 'utf8')).users)[0].auth.token;
  const r = await fetch(`https://api.netlify.com/api/v1/sites/${SITE_ID}`, { headers: { authorization: 'Bearer ' + token } });
  if (!r.ok) throw new Error('Netlify API ' + r.status);
  return (await r.json()).published_deploy?.id;
}
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, '$1'))) {
  const id = await liveDeployId();
  // the folder must be the version just deployed: its built game must be the live one
  const liveHtml = await (await fetch('https://spontaneous-daifuku-fac1fc.netlify.app/Rjukan/index.html')).text();
  const mine = fs.existsSync(SRC + '/deploy-site/Rjukan/index.html') ? fs.readFileSync(SRC + '/deploy-site/Rjukan/index.html', 'utf8') : '';
  if (liveHtml.replace(/\s/g, '') !== mine.replace(/\s/g, '')) { console.error('STOP: deploy-site/Rjukan/index.html is not what is live: run this right after YOUR --prod deploy, before changing anything'); process.exit(1); }
  fs.rmSync(LIVE, { recursive: true, force: true }); fs.mkdirSync(LIVE + '/deploy-site', { recursive: true });
  for (const d of DIRS) fs.cpSync(`${SRC}/${d}`, `${LIVE}/${d}`, { recursive: true });
  for (const f of FILES) fs.copyFileSync(`${SRC}/${f}`, `${LIVE}/${f}`);
  fs.copyFileSync(`${SRC}/deploy-site/index.html`, `${LIVE}/deploy-site/index.html`);
  // the live /Rjukan/index.html (it names the build's chunks): a later deploy of only Caesarea or the root changes the deploy id
  // but not this file, so the worker can accept that new id instead of refusing
  fs.writeFileSync(LIVE + '/rjukan-index.html', liveHtml);
  fs.writeFileSync(LIVE + '/LIVE.json', JSON.stringify({ deployId: id, at: new Date().toISOString(), from: SRC }, null, 1));
  console.log(`live source saved: deploy ${id} → ${LIVE}`);
}
