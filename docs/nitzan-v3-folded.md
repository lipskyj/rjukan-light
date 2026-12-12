# Nitzan's own edits, folded into the official game (2026-11-03)
Jonatan, 2026-11-03: "APPROVE ALL NITZAN CHANGES" (relayed by the father chat). Source: her team version 3, "ניצן 29.10.26"
(/api/board?op=version&n=3, built on version 2). Preview only; nothing on live changed. Backups: qa-out/pr/*-before*.
How the list was made: `node qa-out/team-diff.mjs qa-out/pr/v3.json` (the fields whose fingerprint differs from board.from, and the step order).

## Texts taken
| Step | Before | Now (hers) |
|---|---|---|
| p1.no-sun (Thor, pose think → scared) | השמש לא מגיעה לכיכר כבר חודשיים. ובכל זאת, משהו כאן מאיר. או שזה משהו אחר | בוקר טוב! הגענו לכיכר. השמש לא מאירה עליה כבר חודשיים, ובכל זאת, משהו כאן מאיר. איך זה יכול להיות? |
| p1.welcome (Thor, pose scared → point) | ברוכים הבאים לריוקן! השעה שתיים בצהריים, ותראו כמה חשוך. | נסו למצוא את כל האורות ואיספו רמזים למשימה! |
| p1.find.items.lamp.say | פנס רחוב. דולק בחשמל מתחנת הכוח של העיר. | פנס רחוב. דולק באמצעות חשמל המופק מגנרטור של השכונה. (her picture request in the same line, a generator with arrows "mechanical → electrical energy", is not made yet: it needs a new picture) |
| p1.found-all (Thor) | מצאתם את כולם! עכשיו שאלה של בלשי אור. | כל הכבוד! מצאתם את כל מפיקי האור ואת כל מחזירי האור. בואו נעבור למשימה הבאה! |
| p1.prologue film card | tag "לפני שיוצאים", title "העיר בצל", button "המשך" | no tag, no title (she emptied them); the button keeps the game's "המשך" (an empty button would have no label) |
| p1.opener film card | tag "מה אם…?", title "סטיין שואל: מה אם נכבה את הפנסים?", button "יוצאים לבדוק" | no tag, no title; button "המשך" |
| p1.find hint and items | (taken on 2026-11-02 with notes 3–6) | unchanged |

## Move taken
- Part 1 order, before: prologue → opener → welcome → no-sun → find. Now (hers): prologue → **no-sun** → opener → welcome → find.
  Thor's line plays in the dark square right after the prologue, then the "what if?" film, then the task. (`src/parts.js` part1, and the content JSON order.)

## Film edits (sent to the films chat, "ריוקן · סרטוני Motion"; they rebuild the films)
- prologue.mp4, her new cut: people → valley → built → NEW shot (WWII: the station is bombed, gently) → year → NEW shot (the big question "איך נאיר את העיירה ריוקן?") → questions (her three new questions and "אוכלוסיית ריוקן תלויה בפתרון שתמצאו"). The "means" and "wish" shots are deleted. Her notes per shot (a "היום" label, text on the right, a map pin and a Norway flag, a black-and-white 1911 station picture, the town lighting up step by step, people moving, soft sounds, copyright-safe pictures) are for the films chat to carry out; what they did and left out is listed in their report.
- open1.mp4: only the "ask" shot stays (חלק 1 · חושך בעמק / מה ימשיך להאיר? / יוצאים לבדוק בעמק.); the town, lights and dark shots are deleted.
- Full cut with her notes: qa-out/films-thor/nitzan-v3-cuts.json.

## Not taken
- The "READY?" ask block (p1.new-aso9ih8, options SI/NO): Jonatan's own test from version 1, not hers.

## Also in this round (not hers)
- Thor: every shown "סטיין" → "ת'ור" (content 13, game page 8; six films' on-screen words via the films chat; the editor's names via the storyboard chat). The troll's id `stein` and the SVG character stay.

## For her to look at (lesson notes, not changes)
- The lamp line: Rjukan's electricity comes from its hydro power stations (Vemork, Såheim); "a neighbourhood generator" is her simplification. The generator picture she asked for is still to be made.
- The prologue's WWII shot ("since then, to this day") makes the war look like the cause of the dark square; the films chat raised it, and it is on Jonatan's decision page (suggested: "וגם היום", "נפגעת קשה").
- p1.found-all now names the two kinds ("מפיקי האור … מחזירי האור") right before the children sort the things into those two columns, so the sort's answer is half given.
- p1.no-sun says "בוקר טוב" while the sky is a December afternoon; the "two o'clock" line is gone with her welcome and opener edits, so nothing on screen contradicts it now.
