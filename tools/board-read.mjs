// Claude's side of "החל": reads the team board and the apply request from the live site.
// node tools/board-read.mjs [site] → board/board.json + board/apply.json, and prints what changed against content/rjukan.content.json
import fs from 'node:fs';
const SITE = process.argv[2] || 'https://spontaneous-daifuku-fac1fc.netlify.app';
const TEAM = (fs.readFileSync('netlify/functions/board.mjs', 'utf8').match(/const TEAM = '([^']+)'/) || [])[1];
const get = async q => { const r = await fetch(`${SITE}/api/board${q}`, { headers: { 'x-team': TEAM } }); return r.ok ? r.json() : null; };
const cur = await get(''), apply = await get('?op=apply');
fs.mkdirSync('board', { recursive: true });
if (!cur) { console.log('no team board yet'); process.exit(0); }
fs.writeFileSync('board/board.json', JSON.stringify(cur.board, null, 1)); fs.writeFileSync('board/apply.json', JSON.stringify(apply, null, 1));
const base = JSON.parse(fs.readFileSync('content/rjukan.content.json', 'utf8')), B = new Map(base.parts.flatMap(p => p.steps.map(s => [s.id, s])));
const strip = s => { const o = { ...s }; delete o.isNew; delete o.deleted; return JSON.stringify(o); };
for (const p of cur.board.parts) {
  const out = [];
  for (const s of p.steps) {
    if (s.isNew) out.push(`  + new ${s.type} ${s.id}: ${s.text || s.title || s.right?.text || ''}`);
    else if (s.deleted) out.push(`  - delete ${s.id}`);
    else if (B.has(s.id) && strip(B.get(s.id)) !== strip(s)) out.push(`  ~ changed ${s.id}`);
  }
  const order = p.steps.filter(s => !s.isNew && !s.deleted).map(s => s.id).join(','), baseOrder = base.parts[p.n - 1].steps.map(s => s.id).filter(id => order.split(',').includes(id)).join(',');
  if (order !== baseOrder) out.push('  ↕ order changed');
  console.log(`part ${p.n}: ${out.length ? '\n' + out.join('\n') : 'no changes'}`);
}
console.log('saved', cur.savedAt, '| apply request:', apply ? `${apply.at} (${apply.status})` : 'none');
