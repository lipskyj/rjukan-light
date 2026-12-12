// M1 proof: the game after moving its content to content/rjukan.content.json looks and plays the same.
// node tools/m1-compare.mjs  → compares qa-m1/log-base*.txt with log-m1*.txt (every screen's text, in order),
// diffs every screenshot pair (base_NN_x.png vs m1_NN_x.png), and checks that no Hebrew text from the old code was lost.
import fs from 'node:fs';
import sharp from 'sharp';
const out = [];
const P = s => out.push(s);

// 1. the text of every screen, in order (times stripped)
const lines = f => fs.readFileSync(f, 'utf8').split('\n').map(l => l.replace(/^\d+s /, '').trim()).filter(l => l && !/^drag check|^serving/.test(l));
for (const [a, b] of [['log-base.txt', 'log-m1.txt'], ['log-basew.txt', 'log-m1w.txt']]) {
  const A = lines('qa-m1/' + a), B = lines('qa-m1/' + b);
  const diff = []; for (let i = 0; i < Math.max(A.length, B.length); i++) if (A[i] !== B[i]) diff.push(`  #${i + 1}\n   before: ${A[i]}\n   after:  ${B[i]}`);
  P(`TEXT ${a} vs ${b}: ${A.length} vs ${B.length} lines, ${diff.length ? diff.length + ' differ' : 'IDENTICAL'}`);
  diff.slice(0, 10).forEach(d => P(d));
}

// 2. screenshots, pair by pair
const rows = [];
for (const [ta, tb] of [['base', 'm1'], ['basew', 'm1w']]) {
  const A = fs.readdirSync('qa-m1').filter(f => f.startsWith(ta + '_') && f.endsWith('.png')).sort();
  const B = fs.readdirSync('qa-m1').filter(f => f.startsWith(tb + '_') && f.endsWith('.png')).sort();
  const nameA = A.map(f => f.slice(ta.length)), nameB = B.map(f => f.slice(tb.length));
  P(`SHOTS ${ta} vs ${tb}: ${A.length} vs ${B.length}, same names in order: ${JSON.stringify(nameA) === JSON.stringify(nameB)}`);
  for (let i = 0; i < Math.min(A.length, B.length); i++) {
    const [x, y] = await Promise.all([A[i], B[i]].map(f => sharp('qa-m1/' + f).removeAlpha().raw().toBuffer({ resolveWithObject: true })));
    let changed = 0, sum = 0; const n = x.info.width * x.info.height;
    for (let k = 0; k < x.data.length; k += 3) { const d = Math.max(Math.abs(x.data[k] - y.data[k]), Math.abs(x.data[k + 1] - y.data[k + 1]), Math.abs(x.data[k + 2] - y.data[k + 2])); sum += d; if (d > 40) changed++; }
    rows.push({ pair: `${A[i]} ↔ ${B[i]}`, changedPct: +(100 * changed / n).toFixed(2), meanDiff: +(sum / n).toFixed(2) });
  }
}
rows.sort((a, b) => b.changedPct - a.changedPct);
const over = rows.filter(r => r.changedPct > 1);
P(`PIXELS: ${rows.length} pairs; ${over.length} with more than 1% of pixels changed (threshold 40/255); median changed ${rows[Math.floor(rows.length / 2)]?.changedPct}%`);
rows.slice(0, 12).forEach(r => P(`  ${r.changedPct}%  mean ${r.meanDiff}  ${r.pair}`));
fs.writeFileSync('qa-m1/pixel-diff.json', JSON.stringify(rows, null, 1));

// 3. no text lost: every Hebrew string in the old code is still in the code or in the content file
// every run of Hebrew text (letters, spaces, punctuation; code, tags and ${…} break a run)
const lits = src => src.match(/[֐-׿][֐-׿\s,.!?:;"׳״־…–\-0-9()]*[֐-׿.!?…:)"]/g) || [];
const oldSrc = fs.readFileSync('_pre-m1/src/parts.js', 'utf8') + fs.readFileSync('_pre-m1/src/main.js', 'utf8');
const newSrc = fs.readFileSync('src/parts.js', 'utf8') + fs.readFileSync('src/main.js', 'utf8');
const json = fs.readFileSync('content/rjukan.content.json', 'utf8');
const jsonFlat = JSON.stringify(JSON.parse(json)).replace(/\\"/g, '"');
const lost = [...new Set(lits(oldSrc))].filter(s => !newSrc.includes(s) && !jsonFlat.includes(s) && !jsonFlat.includes(s.replace(/"/g, '\\"')));
P(`TEXT KEPT: ${new Set(lits(oldSrc)).size} Hebrew pieces in the old code; ${lost.length} not found in the new code or the content file`);
lost.forEach(s => P('  LOST: ' + s));
const steps = JSON.parse(json).parts.flatMap(p => p.steps);
const ids = steps.map(s => s.id);
P(`CONTENT: ${steps.length} steps, ${new Set(ids).size} unique ids; asks with a right answer: ${steps.filter(s => s.type === 'ask' && Number.isInteger(s.right)).length}/${steps.filter(s => s.type === 'ask').length}`);
console.log(out.join('\n'));
fs.writeFileSync('qa-m1/compare.txt', out.join('\n'));
