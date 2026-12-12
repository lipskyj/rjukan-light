// Square hub round 2, part (b) (docs/hub-round2_2026-12-01.md, section 6): the introduction talk with Thor over the dark square,
// and the "today" list on the HUD. Plural address (Jonatan 2026-12-01). D (...) = a new draft for Nitzan. Run: node tools/hub-r2b-lines.mjs
import fs from 'node:fs';
const F = 'content/rjukan.content.json', RAW = fs.readFileSync(F, 'utf8'), EOL = RAW.includes('\r\n') ? '\r\n' : '\n', J = JSON.parse(RAW);
const D = 'D (hub round 2 part b, 2026-12-02)';
const L = [
  // the introduction: Thor over the dark square, three turns, Ingrid picks one of two sentences each time
  ['intro.1', 'ברוכים הבאים לריוקן! העיירה שלנו בעמק עמוק, בין הרים גבוהים. כמעט חצי שנה, מסוף ספטמבר עד מרץ, השמש לא מגיעה לכיכר.', D],
  ['intro.1.r.a', 'חצי שנה בלי שמש?', D],
  ['intro.1.r.b', 'אז איך רואים פה בחורף?', D],
  ['intro.1.re.a', 'כן. השמש עוברת נמוך, וההרים שמדרום מסתירים אותה מאיתנו.', D],
  ['intro.1.re.b', 'בנרות, בנורות ובפנסים. אבל אור שמש אמיתי אין בכיכר כל החורף.', D],
  ['intro.2', 'היום, 20 בינואר, ננסה משהו גדול: להביא אור שמש לכיכר. על ההר הצפוני יש מראות גדולות, והשמש מגיעה אליהן רק מ-{a} עד {b}. השעון בתחתית המסך יראה לכם כמה זמן נשאר.', D],
  ['intro.2.r.a', 'איך מראות יביאו אור לכיכר?', D],
  ['intro.2.r.b', 'אז למה לא מפעילים אותן עכשיו?', D],
  ['intro.2.re.a', 'את זה בדיוק תגלו היום, בידיים שלכם.', D],
  ['intro.2.re.b', 'המראות רדומות. אני מעיר אותן רק אחרי שתגלו בעצמכם איך אור מתנהג.', D],
  ['intro.3', 'איך מגלים? אנשים בכיכר צריכים עזרה עם אור. עזרו להם, נסו בעצמכם, והביאו כלים מכל העיירה. כל מה שתגלו נכנס ליומן.', D],
  ['intro.3.r.a', 'מי מחכה לנו?', D],
  ['intro.3.r.b', 'אני מוכנה!', D],
  ['intro.3.re.a', 'בעלת בית הקפה כבר מחכה לכם בפתח. ברשימה "היום" תראו כל הזמן מי מחכה ואילו כלים להביא.', D],
  ['intro.3.re.b', 'יופי! ברשימה "היום" תראו כל הזמן מי מחכה ואילו כלים להביא.', D],
  ['intro.pick', 'בחרו מה אינגריד עונה:', D],
  // the today list (on the HUD, hub only): people waiting, tools to fetch, the day's goal
  ['today.title', 'היום', D],
  ['today.aria', 'רשימת המשימות של היום', D],
  ['today.walk', 'ללכת', D],
  ['today.goal', 'אור שמש לכיכר', D],
  ['today.goal.asleep', 'המראות עדיין רדומות. ת׳ור יעיר אותן אחרי שתגלו בעצמכם איך אור מתנהג.', D],
  ['today.goal.open', 'המראות ערות. כוונו אור לכיכר עד {b}.', D],
  ['today.goal.won', 'יש אור שמש בכיכר!', D],
  ['today.cook', 'בעלת בית הקפה', D],
  ['today.cook.meet', 'מחכה לכם בפתח בית הקפה', D],
  ['today.cook.fetch', 'צריך מד אור כדי למדוד', D],
  ['today.cook.in', 'מדדו את הנר בתוך בית הקפה', D],
  ['today.cook.done', 'הנר והגנרטור: גילינו!', D],
  ['today.cat', 'החתול בפינה החשוכה', D],
  ['today.cat.torch', 'צריך פנס', D],
  ['today.cat.in', 'בתוך בית הקפה', D],
  ['today.cat.done', 'עיני החתול: גילינו!', D],
  ['today.meter', 'מד אור', D],
  ['today.meter.get', 'אצל המהנדס, בפתח הסדנה', D],
  ['today.torch', 'פנס', D],
  ['today.torch.get', 'בבית, ליד הכיכר', D],
  ['today.gf', 'הסבא', D],
  ['today.gf.meet', 'ליד הספסל, מול הבית', D],
  ['today.gf.glove', 'הכפפה בפינה החשוכה: צריך משהו שנותן אור', D],
  ['today.gf.back', 'הכפפה אצלכם: החזירו לו', D],
  ['today.gf.done', 'הכפפה חזרה אליו!', D],
  ['today.got', 'בתיק', D],
  ['today.new', 'חדש', D],
];
const ui = J.ui, src = J.openSources;
let n = 0; for (const [k, t, s] of L) { const key = 'open.day.hub.' + k; if (ui[key] !== t) n++; ui[key] = t; src[key] = s; }
fs.writeFileSync(F, JSON.stringify(J, null, 2).replace(/\n/g, EOL) + EOL);
console.log('lines set', L.length, 'changed', n);
