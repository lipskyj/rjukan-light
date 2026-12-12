# Nitzan's notes 3–6 (2026-11-02, Jonatan: "Yes, set it up")
Built on top of the 3D preview code. Preview only; nothing on live changed. Backups of the files before this work: `_pre-nitzan/`.
The full list of changed lines (before → after): `docs/nitzan-changes.json`; Nitzan reviews them on her review page (answers in its db, `review/<viewer id>`).

## Note 3: plural, gender-equal wording
- The student texts were already plural almost everywhere (מצאו, גררו, בואו). Left with a slash or a singular address: the certificate (title "שגריר/ת", body "על שהבאת… גילית") and the teacher view ("עשה/תה", "התלמיד/ה"). Now: "תעודת שגרירות השמש של ריוקן", a body without address, "מה נעשה במסע: {name}" / "בלי שם", file name "תעודת-שגרירות-השמש".
- Character lines keep their speaker's gender (Ingrid, Stein).
- Nitzan's own wording from her team version 3, adopted: p1.find.hint, and the candle, sign, peak and moon lines (she turned three into questions).
- Not adopted, listed for her: p1.welcome (drops "2 pm and dark"), p1.no-sun ("בוקר טוב" at 2 pm), the lamp line (holds a request for a generator picture), p1.found-all (names the two kinds right before the sort), and her "READY? SI/NO" test question.

## Note 4: no repeated hint
- `ui.js` remembers which hint the player opened and when (`lastHint()`).
- In p1.find the timed nudge (every `nudgeSec`) gives a clue about ONE thing still missing that was not given yet (`items.*.clue`), never the hint text; it stays quiet within 20 s of opening the hint, or when no new clue is left. `hintLater` now says something new too.
- Check: `node tools/nudge-qa.mjs <base>/Rjukan/` (opens the hint, waits two intervals, checks every toast).

## Note 5: what you find goes into the sort
- Each item is photographed from the 3D view the moment it is found (`snap()` in parts.js, framed by `SNAP_R`), and the sort and the result show it next to its name. The children still sort; the prediction ("מה תנבאו?") stays.
- New step `p1.common` (type because) after `p1.sort-result`: "מה משותף לכל הדברים שבכל עמודה?", with the two columns (and pictures) inside the card. `because()` takes an optional `extra`.

## Note 6: cat's eyes instead of the torch
- `world.js`: the torch is gone; a roadside reflector post with two amber "eyes" stands by the lamp at (2.6, -2.4). Painted post texture, honeycomb reflector texture, faint glow. They look lit only while the lamp is on: `setLamp(false)` darkens them with the sign.
- Content: item `cateyes` (src false) replaces `torch`; the lamp test and its result lines mention the cat's eyes; the connect task's sources are lamp, candle, sun.
- `tools/play.mjs` WRONG=1 now picks the candle as the wrong source; `src/plan.js` and the plan drawing mark the cat's eyes.

## Also
- The sign never received shadows, so the low sun lit it and it did not really go dark when the lamp was switched off (live game too). The sign and the cat's eyes now receive the ridge shadow, so both go dark with the lamp: "השלט החשיך" is now true on screen.
- Team versions follow items the game replaced (track B found it in Nitzan's v3: it still held the torch and no clues). src/content.js merges a team-changed map of things (p1.find.items) per key: only the official items stay, the team's fields win inside each. Check: node tools/version-find-qa.mjs <base>/Rjukan/ (v2 and v3).
- Final preview: https://6ae8989357f48bad55083c62--spontaneous-daifuku-fac1fc.netlify.app/Rjukan/ (also carries the storyboard chat's editor changes for clues; tools/offline.mjs now inlines every font link and fails if one is left)
- The second bench next to the lamp (a judge flagged it standing in front of the lamp) is gone.
- The storyboard chat (track B) was told about the new step, the item id change and the new fields.
- Not now: the troll's name; going live.
