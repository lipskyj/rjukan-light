# Round 8, builder D: the rooms (2026-11-30)

Build `dist-r8d`, port 5314. Pictures in `qa/r8d/`. Scripts: `qa/r8d/shots.mjs` (before/after views), `qa/r8d/mirror-edge.mjs`,
`qa/r8d/glb-shot.mjs` (renders a CC0 GLB to a cut-out), `qa/r8d/make-assets.mjs`, `qa/r8d/make-model-assets.mjs`, `qa/r8d/half.mjs`, `qa/r8d/sheet.mjs`.

## 1. The cellar as a photo room (audit 9): done
- `src/open/bench.js`: the torch bench is now a full-screen photo room in the same look as the workshop and the café. The owner's R37 is
  the room (`public/img/open/rooms/cellar.webp`, 1920x1080, 65 KB). The torch and the crates are cut-outs rendered headless from CC0 Poly
  Haven models already in the repo (`vintage_flashlight.glb`, `wooden_crate_01.glb`, licence in `public/models/lib/LICENCES.md`):
  `cellar-torch.webp` (9 KB), `cellar-crate.webp` (two crates stacked, 11 KB). Crafted parts: cast-iron pipes cut open along their length
  (the bore shows the light inside), collars at the ends; a wooden wedge on the table that holds the torch at its tilt; a plaster pillar on
  the right whose side is the wall the light lands on (textured with the photo's own plaster and wood). The light: one soft warm cone from
  the lens to where every ray stops, its spill on the back wall, a pool on the pillar's side, a glow on the crate's face or in the bend.
- Logic unchanged: `trace()`, `TILTS`, `MARK_R`, the predict-then-try steps, the traces, the result lines, `screenOf`, `middle`, `isRight`,
  every id (`#bPic`, `#bTorch`, `#bTiltUp/Dn`, `#bCrate`, `#bToTorch/#bToWall`, `#bRes`, `#bNamed`, `[data-place]`, `[data-act=bench-done]`,
  `.d-guide`) and the card in `#dock`. The picture uses the same 320 x 200 units; only its window (viewBox) is now 16:9 so it fills the screen.
- Layout (CSS in `rooms.css`, keyed on `#dock:has(.d-cellar)`): talk panel top left (the speaker, the instruction, what happened, the idea),
  one dark control bar at the bottom, "we are done here" in the top right corner (quiet; filled gold once "straight" is held). The town's
  panels (`#open`, `#fiction`) are hidden while it is open. Escape leaves (the corner button), like the rooms.
- Entering: the street stays while the photo and cut-outs decode (fetched early, 4 s after the start), then a 0.35 s fade; under reduced
  motion at once. Only the changing layer of the picture is redrawn on each step (the photo never redraws).
- Pictures: `cellar-open-before/after.png`, `cellar-torch-before/after.png` (after the torch), `cellar-bent-after.png`, `cellar-250ms-*.png`.
  1920: `qa/r8d/screen/1920x1080-bench.png`.

## 2. The valley model (audit 27): partly
- `src/open/model.js`: the backdrop is the owner's empty bench R19 (`public/img/open/model/bench.webp`, softened like a close-up's depth of
  field); the model is a plaster relief (cut-away sides in plaster, the height lines kept) on a thick wooden plinth with a darker lip and a
  contact shadow on the bench. The houses are the owner's R42 model houses (`house-1..6.webp`) as cut-outs on small plaster footings,
  turned to the camera; the sliding house is the white one. The sun is a small brass lamp (a lathe-turned reflector round the bulb, a rim, a
  cap) on a brass arc whose foot stands in a wooden block; the brass reflects the bench photo.
- Controls: the bar holds the three tools plus the one main action of the tool in hand (sun: "move the sun on"; mirror: the light's path,
  it turns by drag or the arrow keys; house: the question's two answers, then its two slides). The rest (the sun back to its start, save,
  reset, help, and the path when another tool is in hand) moved to a quiet column bottom right (`#rMore`, rooms.js). NOT removed: route 10
  clicks `#mBack`, `#mPath`, `#mSave`, `#mReset`, `#mHelp` by id, so they stay one click away in that column. The four mirror arrow buttons
  are gone from the bar (route 10 turns the mirror with the arrow keys; drag still works).
- Scale: NOT made smaller on screen. Route 10 C6 needs the patch on the model's square >= 28 px at 1366 (it was 33), and the patch size is
  the light rule's, so the model can shrink at most ~15 %. The camera moved a little lower and further; the model now reads as standing on
  the bench, but it is still the bench's full width.
- Pictures: `model-before.png`, `model-after.png`.

## 3. Room motion (audit 37): done
- `rooms.js enter()`: the room overlay stays invisible over the frozen street until the room photo, the villager's picture and the talk
  portrait are decoded (at most 1.5 s), then the room and all its controls fade in together in 0.35 s; under reduced motion at once. No navy
  frame with floating buttons. Same for the cellar (item 1). Pictures: `room-250ms-before/after.png` (after: the room mid-fade over the street).

## 4. The hand mirror's edge (rooms.js headS): done
- The wooden edge and the dark seam now carry the R21 board's wood grain (a texture, not a flat colour); the glass rim is a physical
  material (clearcoat, metal) with a bevel gradient and the room's photo as its reflection. Pictures: `mirror-edge-before/after.png`,
  `mirror-back-before/after.png` (before = frozen5). Not re-run: the image-to-3d `scan-shapes.py` scanner itself.

## Checks (2026-11-30, final source; log `qa/r8d/final-checks.out`, script `qa/r8d/final-checks.sh`)
Page loads on this PC took 15-30 s today (Google Fonts ~20 s, local files queued), so the routes' 30 s page.goto timed out for every build,
frozen5 included. The checks ran with `qa/r8d/nofonts.mjs` preloaded (font hosts fail at once, navigation timeout 120 s); the game is not changed.
"main" = `dist-r8d` (the shared src, all builders); "iso" = `dist-r8d-iso` (the `_pre-r8a` source with only my four files swapped in).
| check | 1366x768 | 1920x1080 |
|---|---|---|
| route 6 | iso 21/21; main 8 passed + crash (below) | iso 21/21 |
| route 7 | main 20/20 | main 20/20 |
| route 10 | main 64/65 (D1, below); iso 65/65; C6 patch 32 px (was 33) | main 64/65 (same D1) |
| hint-taker (audit-hints) | won day 1 at 13:55, all five ideas held, 28 hints | (1366 only) |
| screen-check incl. the cellar ("bench") | clean | clean |
Failures that are not from these files (both pass on the iso build):
- route 6 main: after the cellar, `leaveThing('torch')` cannot click the bag's torch slot: the "talk to the plumber" prompt (`.d-near-who`,
  pick.js) covers it. Same on the run before my last edits.
- route 10 D1 main: "in the lit square her shadow lies away from the big mirror's light" (her shadow, finds.js / walk.js area).

## Not done / not verified
- Model scale (above).
- FPS (`tools/r6a-fps.mjs`) not run (the PC was too loaded for a fair number). The valley's rendering is untouched; the workshop and café
  pause it as before; the cellar covers it like the old card did (the valley keeps running behind it, as before).
- `scan-shapes.py` not re-run.
- On a slow load the model station's own textures (bench photo, houses) can arrive after the room has faded in; the hold waits for the
  room's photo, the villager and the portrait only.
