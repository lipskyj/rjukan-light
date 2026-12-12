// Round 3: the Lines tab as a sheet Nitzan can read (and import into a Google Sheet): one row per line of src/data/dlg/lines.json,
// with the Hebrew words of each of its keys (a talk row shows its first sentence). Tab-separated, UTF-8 with a BOM so Excel and Sheets read the Hebrew.
// Run: node tools/dlg-sheet.mjs   ->   src/data/dlg/lines-review.tsv
import fs from 'node:fs';
const rd = f => JSON.parse(fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8'));
const lines = rd('src/data/dlg/lines.json').rows, ui = rd('content/rjukan.content.json').ui, talks = rd('src/data/hub-talks.json');
const words = k => ui['open.day.' + k] ?? `[no text: ${k}]`;
const cell = s => String(s ?? '').replace(/[\t\r\n]+/g, ' ').trim();
const cols = ['id', 'who', 'act', 'prio', 'cond', 'words', 'why'];
const out = [cols.join('\t')];
for (const r of lines) {
  const keys = String(r.key || '').split('|').filter(Boolean);
  let w = keys.map(words).join(' ');
  if (!w && r.talk && talks[r.talk]?.say) w = words(talks[r.talk].say) + ' (talk: ' + r.talk + ')';
  out.push([r.id, r.who, r.act, r.prio ?? '', r.cond ?? '', w, r.why].map(cell).join('\t'));
}
fs.writeFileSync(new URL('../src/data/dlg/lines-review.tsv', import.meta.url), '﻿' + out.join('\r\n') + '\r\n');
console.log(`${lines.length} lines -> src/data/dlg/lines-review.tsv`);
