// What the storyboard knows about Rjukan's steps: names, colours, field labels, and the list of blocks you can add.
// Every type here is one the game already plays (src/ui.js). Activities (3D) can be edited and moved, not added.

export const TYPES = {
  say: { he: 'דמות מדברת', c: '#2f6ea8', where: 'כרטיס דיבור בתחתית המסך, עם כפתור "הבא"' },
  result: { he: 'מה ראינו', c: '#5f690a', where: 'שורה שמשתנה לפי הניבוי: אחת למי שצדק, אחת למי שטעה' },
  ask: { he: 'שאלת ניבוי', c: '#b4471b', where: 'שאלה גדולה במרכז. בוחרים תשובה ונועלים, והעולם עונה אחר כך' },
  task: { he: 'משימה', c: '#8a6d00', where: 'שורת הוראה למעלה, עם כפתור "רמז"' },
  activity: { he: 'פעילות בעולם', c: '#7a4fb0', where: 'משהו שעושים בעולם התלת־ממדי. הטקסטים כאן, הפעולה בקוד' },
  sheet: { he: 'כרטיס סיפור', c: '#4d5b6b', where: 'כרטיס מלא עם תמונה, כותרת ופסקאות' },
  idea: { he: 'רגע הבנה', c: '#0b7a72', where: 'משפט "גילינו" גדול שנכנס ליומן האור' },
  because: { he: 'למה? (כי…)', c: '#8a4b1a', where: 'שאלת "כי…" אחרי תוצאה. טועים: רואים רמז ומנסים שוב, בלי ציון' },
  stamp: { he: 'חותמת ביומן', c: '#b4471b', where: 'כרטיס עם חותמת שנוחתת ביומן האור בסוף החלק' },
  challenge: { he: 'האתגר הגדול', c: '#b4471b', where: 'שאלה מתוך האתגר הסופי. תשובה נכונה משנה את העולם; טועים ומנסים שוב' },
  cert: { he: 'תעודה', c: '#17365e', where: 'התעודה "שגריר/ת השמש" במסך הסיום, עם שם ושמירה כתמונה' },
  film: { he: 'סרט קצר', c: '#17365e', where: 'סרט של ת\'ור במסך מלא, בסוף החלק, עם כפתור "המשך". את הסרט עצמו עורכים בעמוד הסרט' },
  feel: { he: 'איך היה לכם', c: '#0077a8', where: 'שלושה פרצופים בסוף החלק' },
  sort: { he: 'מיון', c: '#b4471b', where: 'רשימה: לכל דבר בוחרים "מפיק אור" או "רק מחזיר"' },
  angle: { he: 'שאלת זווית', c: '#b4471b', where: 'ציור של מראה ושלוש קרניים. בוחרים א, ב או ג' },
  request: { he: 'בקשה ל־Claude', c: '#5b6878', where: 'לא מופיע במשחק. Claude בונה את זה כשהגרסה תהיה רשמית' },
  note: { he: 'רעיון של הצוות', c: '#7b4a9e', where: 'מקום ריק לרעיון, הערה או שינוי שאתם רוצים ברגע הזה. לא מופיע במשחק; Claude קורא אותו כשהגרסה תהיה רשמית' },
  // v2 ("האירו את ריוקן!", Nitzan's Flow doc): open exploration, each light checked guess → act → result → why
  group: { he: 'התנסויות בכל סדר', c: '#0b5f8a', where: 'מסך בחירה: התלמידים בודקים את כל ההתנסויות בכל סדר, והשלב הבא נפתח רק אחרי שכולן נבדקו' },
  experiment: { he: 'התנסות', c: '#0b7a72', where: 'התנסות אחת: משערים, עושים (לפעמים עם מדידה בלוקס), רואים מה קרה, ומסבירים למה. הכול נרשם ביומן האור' },
  'idea-input': { he: 'הרעיון הראשון שלי', c: '#7b4a9e', where: 'תיבת טקסט פתוחה: כל תלמיד כותב רעיון משלו לשאלה המובילה. נשמר ביומן, וחוזרים אליו בסוף' },
  'meter-intro': { he: 'מד האור', c: '#8a6d00', where: 'ת\'ור נותן את מד האור, מסביר מה זה לוקס עם סרגל השוואה, ומבקש מדידה ראשונה' },
  fill: { he: 'משפט להשלמה', c: '#b4471b', where: 'משפט עם מקומות ריקים. גוררים את המילה הנכונה לכל מקום' },
};
// the kind of a step, for colour and name
export const kindOf = s => s.type === 'say' && s.after ? 'result' : s.type === 'task' && s.activity ? 'activity' : s.type;

export const WHO = { stein: "ת'ור", ingrid: 'אינגריד' };
export const POSES = { point: 'מצביע', think: 'חושב', cheer: 'שמח', scared: 'מופתע' };
export const ICONS = { source: 'מקור אור', shadow: 'צל', mirror: 'מראה', prism: 'מנסרה', color: 'צבע' };
export const ACTIVITIES = {
  find: 'מוצאים 6 דברים בחושך', 'lamp-switch': 'מתג הפנס', 'connect-source': 'מחברים כל דבר למקור האור שלו',
  'month-slider': 'סרגל החודשים', 'sun-ray': 'שולחים קרן שמש', 'find-month': 'מוצאים את החודש שהשמש חוזרת', 'cable-car': 'נסיעה ברכבל',
  'tilt-one-degree': 'מטים את המראה במעלה אחת', 'aim-mirror': 'מכוונים את המראה לעיגול', 'clock-slider': 'סרגל השעה', 'clock-run': 'שעון רץ, השמש זזה', 'computer-clock': 'המחשב מכוון את המראה כל היום', 'aim-three-mirrors': 'מכוונים שלוש מראות',
  'hang-prism': 'תולים את הגביש', 'move-prism': 'מזיזים את הגביש לתוך הקרן', 'turn-prism': 'מסובבים את הגביש עד שהקשת על הקיר', 'stage-light': 'פנס במה צבעוני', 'light-orders': 'שלוש בקשות של אינגריד',
};

// field labels (anything not listed is shown with its key)
export const LABEL = {
  text: 'הטקסט', hint: 'רמז (כפתור "רמז")', hintLater: 'רמז אחרי שמתחילים', tag: 'תווית קטנה מעל', who: 'מי מדבר', pose: 'תנוחה',
  title: 'כותרת', body: 'פסקאות', alt: 'תיאור התמונה (לקוראי מסך)', credit: 'קרדיט לתמונה', btn: 'הכפתור', button: 'הכפתור', label: 'תווית',
  options: 'התשובות (סמנו את הנכונה)', right: 'התשובה הנכונה', journal: 'מה נכנס ליומן', counter: 'המונה', nudge: 'תזכורת למי שנתקע', nudgeSec: 'התזכורת אחרי (שניות)',
  capToast: 'הודעה למי שממהר', toastShade: 'הודעה: הכיכר עדיין בצל', toastLate: 'הודעה: השמש חזרה עוד קודם', stopLabel: 'תווית במקום שהקרן נעצרת',
  sunLabel: 'שם השמש בסימון', wrongToast: 'הודעה כשבוחרים מקור לא נכון', msgNone: 'כשלא לחצו', msgEarly: 'כשלחצו מוקדם', msgLate: 'כשלחצו מאוחר',
  btnAgain: 'כפתור "עוד נסיעה"', btnSkip: 'כפתור "דלגו"', meterLabel: 'תווית המד', toastOk: 'הודעה כשצודקים', toastNo: 'הודעה כשטועים',
  titleAll: 'כותרת כשהכול נכון', titleSome: 'כותרת כשיש טעויות', bodyAll: 'שורה כשהכול נכון', bodySome: 'שורה כשיש טעויות', colSrc: 'עמודה: מפיקים', colRefl: 'עמודה: מחזירים',
  fixNote: 'הסבר על המסגרת', src: 'כפתור "מפיק"', refl: 'כפתור "מחזיר"', note: 'הערה קטנה', icon: 'סמל', after: 'אחרי איזו שאלה', items: 'הדברים שמוצאים',
  pairs: 'הזוגות', orders: 'הבקשות', line: 'השורה', say: 'מה כתוב כשמוצאים', clue: 'רמז לדבר הזה (למי שנתקע)', found: 'שורה מעל רשימת המיון', item: 'הדבר', source: 'מקור האור', object: 'החפץ', ok: 'פנסים נכונים',
  kind: 'סוג הכרטיס', img: 'תמונה',
  // v2 fields
  place: 'איפה בעיירה', info: 'מידע בלחיצה', short: 'שורה קצרה ליומן', guess: 'השערה: מה יקרה?', action: 'הפעולה (הרמז)', lux: 'מדידה בלוקס',
  result: 'מה קרה', why: 'למה?', match: 'השערות שמתאימות לתוצאה', beforeTag: 'תווית לפני', afterTag: 'תווית אחרי', picAlt: 'תיאור התמונות (לקוראי מסך)',
  placeholder: 'מה כתוב בתיבה הריקה', save: 'כפתור השמירה', saved: 'הודעה אחרי השמירה', go: 'כפתור ההמשך', give: 'ת\'ור נותן את המד', explain: 'ההסבר',
  rulerLabel: 'תיאור הסרגל', scale: 'סרגל ההשוואה', show: 'מה כתוב בסרגל', measureAsk: 'בקשת המדידה', measure: 'כפתור המדידה', measured: 'מה נאמר אחרי המדידה',
  firstLux: 'המדידה הראשונה (לוקס)', lead: 'הסבר קצר', back: 'כפתור החזרה', openJournal: 'כפתור היומן', again: 'כפתור "חזרה"', skip: 'כפתור דילוג', qTag: 'תווית השאלה',
  beats: 'קטעי הסרט', h: 'כותרת הקטע', lines: 'שורות', ok: 'משוב לתשובה הנכונה', shake: 'הוראת ניעור', slots: 'המילים לכל מקום',
};
// a few keys mean something else inside a v2 object (action.after is a line, not "after which question")
export const LABEL_IN = {
  action: { text: 'מה עושים', before: 'מה רואים לפני', after: 'מה רואים אחרי', btn: 'כפתור הפעולה' },
  lux: { where: 'איפה מודדים', before: 'לוקס לפני', after: 'לוקס אחרי' },
  guess: { text: 'השאלה', options: 'ההשערות (אין נכונה או לא נכונה)' },
  why: { text: 'השאלה', hint: 'רמז למי שטעה' },
  result: { text: 'מה קרה' },
};
export const HIDDEN = new Set(['id', 'type', 'activity', 'part', 'isNew', 'deleted', 'answers', 'img', 'kind', 'src', 'cut', 'mock', 'pics', 'gate', 'at', 'steps', 'draftNote', 'soon', 'mockEnd', 'hold']);

// the blocks you can add (each one is a type the game already knows how to show)
export const PALETTE = [
  { k: 'say-stein', he: "ת'ור מדבר", make: () => ({ type: 'say', who: 'stein', pose: 'point', text: '' }) },
  { k: 'say-ingrid', he: 'אינגריד מדברת', make: () => ({ type: 'say', who: 'ingrid', pose: 'point', text: '' }) },
  { k: 'ask', he: 'שאלת ניבוי', make: () => ({ type: 'ask', text: '', options: ['', ''], right: 0 }) },
  { k: 'result', he: 'מה ראינו (לפי הניבוי)', make: ask => ({ type: 'say', who: 'stein', tag: 'מה ראינו', after: ask || '', right: { pose: 'cheer', text: '' }, wrong: { pose: 'think', text: '' } }) },
  { k: 'task', he: 'שורת הוראה', make: () => ({ type: 'task', text: '', hint: '' }) },
  { k: 'sheet', he: 'כרטיס סיפור', make: () => ({ type: 'sheet', kind: 'idea', title: '', body: [''], btn: 'המשך' }) },
  { k: 'idea', he: 'רגע הבנה', make: () => ({ type: 'idea', icon: 'source', text: '', journal: '' }) },
  { k: 'note', he: 'רעיון של הצוות (מקום ריק)', make: () => ({ type: 'note', text: '' }) },
  { k: 'request', he: 'בקשה ל־Claude (משהו שעוד אין)', make: () => ({ type: 'request', text: '' }) },
];
export const PAL_KIND = { 'say-stein': 'say', 'say-ingrid': 'say', ask: 'ask', result: 'result', task: 'task', sheet: 'sheet', idea: 'idea', request: 'request' };

// how long a line can be before it crowds a phone screen (kid-UI rule: split long cards)
export const MAXLEN = { say: 150, result: 150, ask: 90, option: 40, task: 130, idea: 80, title: 50 };
