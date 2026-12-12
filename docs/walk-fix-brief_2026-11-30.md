STATUS 2026-11-30: BUILT. What was done, cuts and checks: docs/walk-fix-round_2026-11-30.md. A/B and preview: the merged gate in the step-1 chat.

# Rjukan: the walking fix round (brief for a fresh chat, 2026-11-30)

Jonatan's decision (2026-11-30): the walking fixes come next, before step 3 of the new round. Owner: Jonatan. Short answers; quota only.
MONEY (hard): quota only, never extra usage or paid credits. Read `mcp__ccd_session_mgmt__get_usage` before every helper or long step;
at most two heavy helpers at once; stop starting things at 60% of the 5-hour window; stop everything before 80%. Prefer scripts.
No sound: headless with `--mute-audio`; never leave a game page open. Previews only (https://claude.ai/artifact/GrHLaNetEjNDX1iK8W3gai),
never the live Netlify site. Thor stays the cartoon troll in a storybook frame. Computers only (1366x768 first, then 1920x1080).

## Read first, then only what you need
1. `docs/round6-brief.md` top section (the state), then `docs/step1-plumbing_2026-11-30.md` and `docs/step2-weak-views_2026-11-30.md`.
2. Jonatan's report with five screenshots: `C:\Users\user\AppData\Local\Claude-Data\claude_pzs8sxrjxfjjc\side-session-notes\local_19a7e9bc-772c-4305-b4b2-56de537095cf\walk-report-2026-11-30\REPORT.md` (2.png to 6.png beside it).
3. `H:\האחסון שלי\AMIT-Work\Resources\3d-asset-practices.md` before choosing tree and people volume (CC0 GLB, image-to-3d, budgets).

## His words
"some small problems in walking - or ingrid walking through houses and trees - or size of character and images - tree is 2d also other characters or objects"

Later the same day, with picture 7.png (the bridge): "also here -- rule - we might make a smaller village, but more accurate".
In 7.png the bridge is too big for Ingrid and floats with its legs off the banks; the river is a see-through pale sheet; she stands
in or under it.

## DECISION (Jonatan, 2026-11-30): a smaller village, but accurate
Every object that is kept is at true scale, sits on the ground, blocks walking and has volume. Cutting objects is allowed (fewer
houses, fewer props, a smaller walkable area) where they cannot be made accurate. Accuracy wins over size. Log any cut with what
was cut and why; the places the missions need (home, square, school, the mirror ledge, the cable top, Vemork, the ridge) stay.

## The fix list (each with a check that catches it again)
1. **Collisions.** Houses, walls and trees block Ingrid; she cannot leave the walkable ground (the river slope, the valley edge, the
   grey void of 3.png). Code: `src/open/places.js` (`buildObstacles`, `collide`, `BANKS`, `BOUNDS`), `src/open/walk.js`.
   Check: a walk-into-wall test that drives the keys into every house face and tree near the paths and fails on any crossing; a
   walk-off-the-edge test.
2. **Feet on the ground.** Ingrid and the villagers stand on the terrain height and slope, never floating (4.png, 5.png). Code:
   `src/open/walk.js`, `src/open/people.js`, `src/open/figure.js` (contact shadows). Check: feet height minus ground height under
   each figure, sampled on flat snow and on slopes, within 2 cm.
3. **One metre scale.** A door about 2.0 m, Ingrid about 1.45 m, a grown-up about 1.75 m (1 game unit = 10 m). Measure the houses'
   doors and the cut-outs in metres (`src/open/people.js` TALL, the walker's height, `src/plan.js` houses), don't guess. Check: a script
   that prints every figure's height and every door's height in metres and fails outside the range.
4. **Volume.** Trees (the flat birch of 6.png) and the other things she walks around get real volume (CC0 GLB from Kenney or Poly
   Haven, or the `image-to-3d` skill); people: decide with Jonatan if cut-outs stay (the round-6/8 cut-out look is his game's style,
   Thor is a decided cartoon). Run `scan-shapes.py` before delivery. Keep the size budget and fps (check against frozen8).
5. **The bridge and the river (7.png).** The bridge at true scale for Ingrid, its legs on the banks, walkable on its deck and
   blocking at its rails; the river an opaque water/ice surface at the right level, never a see-through sheet she stands in. Check:
   the deck height against the banks and Ingrid's feet on the deck; she cannot stand inside the river volume.
6. **The funicular top station and its rock (9.png, 10.png, 11.png, same folder).** Jonatan: "look at this funicular station 2d".
   The station is a flat card: from the slope its roof is a thin slab stuck in the snow (9.png), up close it is a photo cut-out
   with a blue sky edge (10.png), and the rock beside it is a flat triangle card (11.png). Make the station a real building with
   volume at true scale (walls, roof, platform, the cable entering it), sitting on the slope, blocking walking, and the rock a real
   rock or gone. Check: 4 views around it with no flat edge or sky fringe, plus the walk-into test.

## What exists to reuse
- One light rule and tags (`src/open/light-core.js`, `src/open/light.js`, `src/data/objects.json`): a new blocker (a tree) is an
  object row with ETQ_OPAQUE; the walker's collision is separate (places.js) and should read the same object list where it can.
- Checker pattern: `C:\Dev\_rjukan-frozen8\qa\check8\run.sh` + `job.sh` (routes 1-10 at both sizes, linear, hints, guess, wander,
  screen, bubble). View harness for before/after pictures: `qa/step2/v.mjs` + `h.mjs`. Preview: `tools/preview-prep.mjs` then
  publish only the changed files to the preview Artifact.

## Order (thin slices, checker after each)
Measure first (scale and feet script on frozen8), then collisions, then feet, then scale, then volume; blind A/B against frozen8
before the preview; report with the brief's five hand-over points.

## Out of scope: encounters (Jonatan, 2026-11-30)
Jonatan wants every encounter to start from a character who greets Ingrid and asks for help in their own voice, with her choices as her replies, not menu buttons. That rewrite belongs to step 4 (the dialogue engine). It is recorded at the top of `docs/round6-brief.md`. This round adds no new menu-style panels and changes no encounter text.
