# content/rjukan.content.json: the game's texts and simple logic

The game reads every line, question, answer, feedback, hint and story card from this file (`src/content.js`). The storyboard editor (`/Rjukan/storyboard/`, stage M2) will edit this file; nothing else needs to change for a text or an answer.

- **parts[]**: title, hook (the "יוצאים" card), help (the "?" button), icon, labels (pins on the 3D map), steps[].
- **step id**: `p<part>.<name>`, fixed forever. Never derive it from position or text. Screenshots, `?from=<id>` and edits point to it.
- **types**: `say` (who, pose, text, tag) · `ask` (text, options, right) · `task` (text, hint, activity + its fields) · `sheet` (title, body, img, alt, credit, btn) · `idea` (text, icon, journal) · `feel` · `sort` · `angle`.
- **result lines**: a `say` with `after: <ask id>` and `right:{text,pose}` / `wrong:{text,pose}`. The game shows `right` when the player's prediction matched the ask's `right`.
- **{name}**: a value the game fills in (`{len}` km, `{month}`, `{m}` metres, `{counter}`, `{label}`…). Keep the braces when editing.
- **Step order = play order** (what the storyboard shows). In M1 the order is still run by `src/parts.js`; moving steps from the board comes with "החל" (M3).
- **Still in code (M1):** instrument labels (month slider readouts, mirror pad buttons, clock), colour names and how each flag looks under each light (`LIGHTS`, `OBJ` in parts.js), the onboarding scenes in index.html.

## Opening one step
`/Rjukan/?from=p3.aim-three` plays part 3 at high speed up to that step: earlier lines are skipped, predictions take the right answer, activities are done automatically. The step then shows normally. An unknown id opens the cover as usual. `#p1`…`#p4` still open a part from its start.

## Checks
`node tools/m1-compare.mjs` (text of every screen, screenshot diff, no text lost) and `node tools/from-check.mjs <url>`.
