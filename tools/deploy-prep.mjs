// Prepares deploy-site/ for the SHARED site spontaneous-daifuku-fac1fc (root = Light Party v41, /Rjukan/ = this game).
// A Netlify deploy replaces the whole site, so this keeps the live root index.html as it is and checks its fingerprint.
// node tools/deploy-prep.mjs → deploy-site/{index.html (untouched), Rjukan/ (= dist, game + storyboard)}; the old Rjukan/ is moved to _old-deploys/.
import fs from 'node:fs';
import crypto from 'node:crypto';
const ROOT_SHA = '90a8144c2e4f439b30be11d693ba485880715888';   // Light Party v41, as live on 2026-10-26
const sha = f => crypto.createHash('sha1').update(fs.readFileSync(f)).digest('hex');
if (sha('deploy-site/index.html') !== ROOT_SHA) { console.error('STOP: deploy-site/index.html is not the live Light Party v41'); process.exit(1); }
if (!fs.existsSync('dist/index.html') || !fs.existsSync('dist/storyboard/index.html')) { console.error('STOP: build first (npx vite build)'); process.exit(1); }
fs.mkdirSync('_old-deploys', { recursive: true });
const old = `_old-deploys/Rjukan-${new Date().toISOString().replace(/[:.]/g, '-')}`;
try { if (fs.existsSync('deploy-site/Rjukan')) fs.renameSync('deploy-site/Rjukan', old); }
catch { // a folder in it is held open (e.g. another shell sits in it): keep a copy, then copy over and drop files the new build doesn't have
  fs.cpSync('deploy-site/Rjukan', old, { recursive: true });
  const keep = new Set(fs.readdirSync('dist', { recursive: true }).map(f => f.split('\\').join('/')));
  for (const f of fs.readdirSync('deploy-site/Rjukan', { recursive: true }).map(f => f.split('\\').join('/')))
    if (!keep.has(f) && fs.statSync('deploy-site/Rjukan/' + f).isFile()) fs.rmSync('deploy-site/Rjukan/' + f);
}
fs.cpSync('dist', 'deploy-site/Rjukan', { recursive: true, force: true });
// /Caesarea/ (the sound game, its own chat, its exact live copy is C:/Dev/caesarea-sound/deploy-site/Caesarea) shares this site: a deploy from here must carry it as it is live
const cDist = 'C:/Dev/caesarea-sound/deploy-site/Caesarea', live = await fetch('https://spontaneous-daifuku-fac1fc.netlify.app/Caesarea/index.html').catch(() => null);
if (live?.ok) {
  const liveSha = crypto.createHash('sha1').update(Buffer.from(await live.arrayBuffer())).digest('hex');
  if (!fs.existsSync(cDist + '/index.html') || sha(cDist + '/index.html') !== liveSha) { console.error('STOP: live /Caesarea/ differs from C:/Dev/caesarea-sound/deploy-site/Caesarea: ask the Caesarea chat which build is live'); process.exit(1); }
  fs.rmSync('deploy-site/Caesarea', { recursive: true, force: true }); fs.cpSync(cDist, 'deploy-site/Caesarea', { recursive: true });
  console.log(`Caesarea/ kept (index ${liveSha.slice(0, 8)} = live)`);
} else if (fs.existsSync('deploy-site/Caesarea')) { console.error('STOP: deploy-site has Caesarea/ but it is not live: remove it or ask the Caesarea chat'); process.exit(1); }
// the editor is a team tool: keep it out of search engines (affects only /Rjukan/storyboard/)
fs.writeFileSync('deploy-site/_headers', '/Rjukan/storyboard/*\n  X-Robots-Tag: noindex, nofollow\n'
  // the one-file offline game: its link downloads the file instead of opening it (Jonatan, 2026-10-29: "let me download the game")
  + `/Rjukan/offline/*\n  Content-Disposition: attachment; filename="rjukan-offline.html"; filename*=UTF-8''${encodeURIComponent('השמש-של-ריוקן.html')}\n  X-Robots-Tag: noindex, nofollow\n`);
if (!fs.existsSync('deploy-site/Rjukan/offline/rjukan-offline.html')) console.warn('NOTE: no offline game in this build (run node tools/offline.mjs after vite build)');
const n = fs.readdirSync('deploy-site/Rjukan/storyboard/shots').length;
console.log(`ready: root ${ROOT_SHA.slice(0, 8)} kept · Rjukan/ game + storyboard (${n} shot files)`);
