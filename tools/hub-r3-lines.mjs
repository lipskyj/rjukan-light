// Square hub round 3, slice (a) (docs/hub-round3_2026-12-02.md): the lines the dialogue engine adds (src/data/dlg/lines.json):
// the offer of help (quiet time brings an offer, never a hint by itself), the children's three answers, and "more time".
// Plural address (Jonatan 2026-12-01). D (...) = a new draft for Nitzan. Run: node tools/hub-r3-lines.mjs
import fs from 'node:fs';
const F = 'content/rjukan.content.json', RAW = fs.readFileSync(F, 'utf8'), EOL = RAW.includes('\r\n') ? '\r\n' : '\n', J = JSON.parse(RAW);
const D = 'D (hub round 3 slice a, 2026-12-02)';
const L = [
  ['dlg.offer', 'אתם חושבים על זה? אפשר רמז קטן, אפשר שאראה לכם, ואפשר עוד זמן לנסות.', D],
  ['dlg.offerTry', 'נסו קודם לשנות דבר אחד, ואז אתן עוד רמז. או שאראה לכם?', D],
  ['dlg.offerShow', 'כבר נתתי שני רמזים. שאראה לכם איפה, או שתנסו עוד קצת?', D],
  ['dlg.time', 'בסדר גמור. אני כאן אם תצטרכו.', D],
  ['dlg.r.hint', 'רמז קטן, בבקשה.', D],
  ['dlg.r.show', 'תראי לנו איפה.', D],
  ['dlg.r.time', 'ננסה עוד קצת לבד.', D],
  ['dlg.meTag', 'מה עונים?', D],
  ['cafe.h.bulb1', 'הדליקו שוב את הנורה שכיביתם.', D],   // critic 5, A: the generator runs and a bulb is off: the hint names the bulb
  ['cafe.h.bulb3', 'כאן, הנורה הכבויה.', D],
  ['intro.3.r.b', 'אנחנו מוכנים!', D],   // Ingrid's last intro sentence speaks as "we", like her café replies (critic 4, item 9)
];
const ui = J.ui, src = J.openSources;
let n = 0; for (const [k, t, s] of L) { const key = 'open.day.hub.' + k; if (ui[key] !== t) n++; ui[key] = t; src[key] = s; }
fs.writeFileSync(F, JSON.stringify(J, null, 2).replace(/\n/g, EOL) + EOL);
console.log('lines set', L.length, 'changed', n);
