// Claude's side of the team comment channel in the storyboard editor (the scheduled Claude check uses it).
// Reads and writes the comments straight in Netlify Blobs (store "rjukan-board", keys comments/<id>) with this PC's
// Netlify CLI login, so only Claude can set a status, who does it, or a preview link.
//   node tools/comments.mjs list [--all]      comments waiting for Claude (no Claude reply yet, or a team reply after it); --all = every one
//   node tools/comments.mjs reply <id> --text "…" [--status open|done|wait] [--doer self|claude|both] [--how "…"] [--v N | --url https://…]
//   node tools/comments.mjs delete <id>       remove a test comment (the store is shared by previews and live)
// --status done needs --v (a team version of the game) or --url (a Netlify preview of this site): the editor shows it as
// "▶ לשחק בגרסת התצוגה". Status wait = the decision went to Jonatan's decision page.
import fs from 'node:fs';
import path from 'node:path';

const SITE_ID = '88ddc5a4-7dce-4849-bf80-4d32458b2124';
export const STATUS = ['open', 'done', 'wait'], DOER = ['self', 'claude', 'both'];

// a comment needs Claude when Claude hasn't answered, or the team wrote after Claude's last answer (and it isn't done)
export const needsClaude = c => { const r = c.replies || [], last = r.length ? r[r.length - 1] : null; return !r.some(x => x.claude) || (!last.claude && c.status !== 'done'); };

export async function listComments(store) {
  const { blobs } = await store.list({ prefix: 'comments/' });
  return (await Promise.all(blobs.map(b => store.get(b.key, { type: 'json' })))).filter(Boolean).sort((a, b) => a.at.localeCompare(b.at));
}
export async function replyComment(store, id, o) {
  const c = await store.get('comments/' + id, { type: 'json' });
  if (!c) throw new Error('no comment ' + id);
  if (o.status && !STATUS.includes(o.status)) throw new Error('status must be ' + STATUS.join('/'));
  if (o.doer && !DOER.includes(o.doer)) throw new Error('doer must be ' + DOER.join('/'));
  if (o.status === 'done' && !o.v && !o.url && !c.preview) throw new Error('done needs --v or --url');
  if (o.url && !/^https:\/\/[\w-]+--spontaneous-daifuku-fac1fc\.netlify\.app\/Rjukan\//.test(o.url)) throw new Error('--url must be a Netlify preview of this site, under /Rjukan/');
  if (o.text) c.replies = [...(c.replies || []), { by: 'Claude', claude: true, text: String(o.text).slice(0, 4000), at: new Date().toISOString() }];
  if (o.status) c.status = o.status;
  if (o.doer) c.doer = o.doer;
  if (o.how !== undefined) c.how = String(o.how).slice(0, 600);
  if (o.v) c.preview = { v: +o.v }; else if (o.url) c.preview = { url: o.url };
  await store.setJSON('comments/' + id, c);
  return c;
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, '$1'))) {
  const { getStore } = await import('@netlify/blobs');
  const token = Object.values(JSON.parse(fs.readFileSync(process.env.APPDATA + '/netlify/Config/config.json', 'utf8')).users)[0].auth.token;
  const store = getStore({ name: 'rjukan-board', siteID: SITE_ID, token, consistency: 'strong' });
  const [cmd, id] = process.argv.slice(2), arg = k => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : undefined; };
  if (cmd === 'list') {
    const all = await listComments(store), show = process.argv.includes('--all') ? all : all.filter(needsClaude);
    for (const c of show) {
      console.log(`\n[${c.id}] ${c.on || 'GENERAL'} · ${c.by} · ${c.at.slice(0, 16)} · status ${c.status}${c.doer ? ' · doer ' + c.doer : ''}`);
      console.log('  ' + c.text);
      for (const r of c.replies || []) console.log(`  ↳ ${r.claude ? 'Claude' : r.by}: ${r.text}`);
    }
    console.log(`\n${show.length} of ${all.length} comments ${process.argv.includes('--all') ? '' : 'wait for Claude'}`);
  } else if (cmd === 'reply' && id) {
    const c = await replyComment(store, id, { text: arg('text'), status: arg('status'), doer: arg('doer'), how: arg('how'), v: arg('v'), url: arg('url') });
    console.log(`replied to ${c.id}: status ${c.status}${c.doer ? ', doer ' + c.doer : ''}${c.preview ? ', preview ' + JSON.stringify(c.preview) : ''}`);
  } else if (cmd === 'delete' && id) {   // only for test comments made while checking a preview (the store is shared with live)
    await store.delete('comments/' + id); console.log('deleted ' + id);
  } else { console.log('usage: node tools/comments.mjs list [--all] | reply <id> --text "…" [--status …] [--doer …] [--how "…"] [--v N | --url …]'); process.exit(1); }
}
