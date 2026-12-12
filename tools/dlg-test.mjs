// Round 3: the dialogue tabs' test. Validates every tab (facts, acts, keys, events on the bus), lints the lines for "wrong" words
// (filter FIL_NEVER_WRONG), and runs the Scenarios tab: each situation must give its one act and one line.
// Run: node tools/dlg-test.mjs   (exit 1 on any failure; --quiet prints only failures)
import fs from 'node:fs';
import { makeEngine, validate, runScenarios } from '../src/dlg/engine.js';

const rd = f => JSON.parse(fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8'));
const D = {}; for (const t of ['facts', 'acts', 'characters', 'factors', 'lines', 'events', 'filters', 'scenarios']) D[t] = rd(`src/data/dlg/${t}.json`);
const ui = rd('content/rjukan.content.json').ui, talks = rd('src/data/hub-talks.json'), bus = new Set(rd('src/data/events.json').events.map(e => e.id));
const quiet = process.argv.includes('--quiet');
const hasKey = k => ('open.day.' + k) in ui;
let bad = 0;

const errs = validate(D, { hasKey, busCodes: bus });
for (const r of D.lines.rows) if (r.talk && !talks[r.talk]) errs.push(`lines ${r.id}: no talk ${r.talk} in hub-talks.json`);
for (const e of errs) console.log('INVALID  ' + e); bad += errs.length;

// FIL_NEVER_WRONG: no line the engine can say, and no talk line, tells the children they are wrong
const WRONG = /טעות|טעיתם|טעית|לא נכון|שגוי|שגויה|לא צדק/;
const keys = new Set();
for (const r of D.lines.rows) for (const k of String(r.key || '').split('|').filter(Boolean)) keys.add(k);
for (const r of D.lines.rows) for (const k of String(r.replies || '').split('|').filter(Boolean)) keys.add('hub.dlg.r.' + k);
for (const n of Object.values(talks)) if (n && n.say) { keys.add(n.say); for (const r of n.replies || []) { keys.add(r.say); if (r.react) keys.add(r.react); } }
for (const k of keys) { const t = ui['open.day.' + k]; if (t && WRONG.test(t)) { console.log(`WRONG-WORD  ${k}: ${t}`); bad++; } }

const res = runScenarios(D, makeEngine(D));
for (const r of res) { if (!r.ok) bad++; if (!r.ok || !quiet) console.log(`${r.ok ? 'pass' : 'FAIL'}  ${r.id}  ${r.words}  -> ${r.got}${r.ok ? '' : `  (wanted ${r.want})`}`); }
console.log(`\n${D.lines.rows.length} lines, ${D.factors.rows.length} factors, ${D.filters.rows.length} filters, ${D.events.rows.length} events; scenarios ${res.filter(r => r.ok).length}/${res.length}; ${errs.length} invalid; ${bad ? 'FAIL' : 'ALL PASS'}`);
process.exit(bad ? 1 : 0);
