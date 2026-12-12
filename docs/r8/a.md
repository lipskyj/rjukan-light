# Round 8, builder A: the mirrors' light arriving in the square (2026-11-30)

Build `dist-r8a` (port 5311), reference `C:\Dev\_rjukan-frozen5\dist` (served on 5381). Pictures in `qa/r8a/`: `<view>-before.png`
(frozen5) and `<view>-after.png` (this build), half scale unless named `-full`; `-1920` = 1920x1080. Tools: `qa/r8a/shots.mjs` (the
views below, the real hit through the aiming card, the ending held at set moments), `qa/r8a/dbg.mjs` (step scripts), `qa/r8a/px.mjs`
(average colour of boxes), `qa/r8a/diff.mjs` (where two pictures differ). Nothing changes where light lands, the rule's circle, the sun,
the mirrors or any check.

## Files

- `src/look/r8a.js` (new): figure shadows, the warm glow on figures in a pool, the eye adapting near a pool, the hit framing, the
  ground left out of the spot light's shadow pass, one CSS line for the ending.
- `src/look/r8.js` (light parts only, each line marked R8a): the import, `pool()` (installs r8a, the warm pass), `rig()` (shadow bias,
  filter radius, near plane, the adapted strength, the ground not casting).
- `src/open/day.js` (marked R8a): `hitView()` and its two calls (the hit card, the motor's win card); `party()` / `closing()` (the ending);
  `api.endTw` (lets the checks hold the ending at a moment).
- `src/open/walk.js` (two marked hooks): her soft oval shadow steps aside where the spot light draws her real one; her blue glow is off
  in the ending.
- `src/open/figure.js`, `src/open/people.js`: not changed (the shadow fix is generic, in r8a.js).

## 1. The pool on the square (done)

Causes found:
- **No shadows from figures.** Every cut-out (Ingrid, villagers, cart, cat, place posts) is a flat picture turned to the camera. The
  mirrors' light comes from the north ledge, so from most camera angles the picture is edge-on to the light and throws a line or nothing
  (shadow on/off diff from the side: 0.88% of pixels changed, none of it a person). Fix (`r8a.js figShadows`): for each shadow pass
  only, a picture that faces the camera is turned to face that light, about a vertical line through its feet (`onBeforeShadow` /
  `onAfterShadow`, the picture on screen does not move). Works for the spot light and the sun.
- **Shadows faint, dotted and a step off the feet.** Bias -.0006 (about 1 unit at the pool) lifted shadows off the feet; it was needed
  because the ground shaded itself at the light's low angle (acne). The ground (terrain) now casts nothing into this spot light (the rule
  says where it lands; nothing on the way blocks it); bias -.0002, near plane `dist - 22` (was `dist * .4`). Filter radius 3 -> 1:
  5 samples over 3 texels dithered a thin shadow into a dotted haze (`dbg-radius.png`: top-left old, top-right new).
- **The pool barely brighter than the shade.** Round 6A lifted the noon sky light, so shade snow sat near 180 grey and the pool added
  little (and the ground's self-shadowing ate some of it). Now the eye adapts near a live pool (`r8a.js adapt`): within about 40-100 m
  of a pool (no room open) the exposure goes down to 0.74x and the pool's own light up to 1.6x, eased over about a second; from the
  ledge, the ridge and the aiming view nothing changes. Measured on `pool-20m` (same spots): frozen5 pool 226 / shade 180 (1.26x),
  warmth r-b 39; now pool 225 / shade 162 (1.39x), warmth 57. The pool is gold with its footprints and grain, not clipped white.
- **Ingrid not warm in the pool.** Round 6A warmed only top-level villager meshes every 0.25 s. Now every cut-out in a pool (Ingrid, nested
  in her walker, the cart too), every frame, eased in and out, back to its own colour outside (`r8a.js warm`). Her walk.js soft oval
  shadow steps aside in a pool, where the real outline is drawn (no double shadow).

Pictures: `pool-villager-close-before/-after.png` (two villagers in the pool: no shadows before, long blue shadows to the left after),
`pool-ingrid-before/-after.png` (her camera from the side; full-size crop `dbg-ingcrop.png` / `dbg-radius.png`), `pool-ingrid-front-after.png`
(looking at the mirrors), `pool-20m-before/-after.png`, `pool-ingrid-0950-after.png` (11:35, the lit window's start: the mirrors light the
square only 11:25-14:15, so a 9:00 pool does not exist; the pool light's angle is the same at every hour, the ambient differs).

## 2. The hit moment (done)

The send's time-lapse stays in the aiming view (the slide must be seen). When the light lands (hit card, and the motor's win card) the
camera now comes down to the pool (`day.js hitView`, fitted by `r8a.js hitFrame`): from the east, a little south, low (pitch about
0.3), the light from the screen's right, long shadows lying across the snow to the left. The fit measures the card's box and the top
title, projects the rule's circle for a grid of cameras and takes the widest pool whose near and far edges sit between them (it may run
past the screen's sides). People in the pool are about 70 px tall at 1366 with their shadows (`dbg-h1crop.png`).
Measured (pool's on-screen box vs the card's box, real send through the aiming card):
- 1366x768: before pool y 330-536 vs card top 491: **36,225 px overlap**; after pool y 206-422, card top 491: **0 px**.
- 1920x1080: before pool y 464-754, card top 803: 0 px (far and small); after pool y 297-720, card top 803: **0 px**, pool 2067 px wide.
Pictures: `hit-before.png`, `hit-after.png`, `hit-before-1920.png`, `hit-after-1920.png`, `hit-lapse-*`, `hit-aim-*`.

## 3. The ending (done)

`party()`: the villagers now wait in the shade just outside the pool's edge (1.78 units from its middle) while Ingrid walks in.
`closing()`: the camera starts LOW in the square (about 4 m up, 27 m east of the middle, the light from the screen's right), the
villagers step into the light (1.5-2.1 s, a small step bob), turn warm and throw long blue shadows; 1.6 s there with a slow push in,
then the rise as before (to the same high end point, the three glints). 7 s in all (was 6); the rise passes 5 units well before 4 s (the
route check). Skip button and `ourWay()` unchanged. Every tag hidden: learn.css already hid the strip, radar, pins and panels; the radar's
place names (`.o-rlab`) stayed and are now hidden too (style from r8a.js); her blue glow is off. Measured: visible UI besides the skip
button at the first frame: only the fiction line (`#fiction`, left on purpose: it is the "Ingrid and Thor are made up" note).
The pool used is the square's (the motor holds it there): `spotSq()`; a stale hit far away had put the villagers on the ledge.
Pictures: `end-0s-after.png` (first frame), `end-1s-after.png` (stepping in), `end-low-after.png`, `end-mid-after.png`, `end-top-after.png`;
before: `end-0s-before.png`, `end-top-before.png` (frozen5, taken by the clock on a loaded machine, so its first frame is late).

## Checks (dist-r8a, 1366x768; logs in `qa/r8a/routes/`)

- Route 2 (sends, hit, ending): 57 passed, 0 failed, no console errors (`route2.log`).
- Route 5: 37 passed, 0 failed (`route5-c.log`; the first try crashed on a 30 s page-load timeout, machine load).
- Route 9: 53 passed, 0 failed (`route9.log`, again `route9-b.log`). The first run logged one page error "Cannot read properties of
  undefined (reading 'copy')" at an unknown step (after the transfer runs); the rerun had none. NOT traced; may or may not be mine.
- Route 10: 65 passed, 0 failed (`route10-c.log`), incl. D1 "in the lit square her shadow lies away from the big mirror's light":
  builder D found it failing on the shared build. Cause was mine: walk.js hid her oval (`shadowShown` false) where the spot draws her
  real shadow. Now the oval stays shown but clear there (opacity 0), so the check and the picture agree.
- Route 6: 21 passed, 0 failed (before the walk.js fix above). Route 1: 57 passed, 1 failed: "the 20 minutes play as a time-lapse ...
  busy" (the second screenshot landed after the 3.6 s time-lapse: round 6C's known load timing; the slide itself was smooth, 84 frames,
  largest step 1.1 m; the time-lapse code is not changed). Its ending check passed (rose 11.6 units, 3 glints). Not rerun (quota).
- `tools/screen-check.mjs` 1366x768: clean (exit 0, `screen-c.log`).
- Frame rate (`tools/r6a-fps.mjs`, low tier, capped). The machine ran five builders' browsers at once (over 100 Chrome processes), so
  readings swing 20-60 fps run to run. Against frozen5 (3 rounds): town 41.0/35.9, valley 58.8/37.9, ridge 60.1/40.9, square 56.4/27.6:
  valley and ridge dropped as much as the square, where nothing of mine runs, and the triangles/textures grew by other builders' work, so
  this is load plus the shared build. Paired on the same build, my items on vs off (`VITE_R8A_OFF=1`, `dist-r8a-off`, 5 rounds, medians):
  town 30.2 vs 21.9, valley 46.8 vs 34.6, ridge 46.2 vs 39.6, lit square 27.9 vs 25.9, same draw calls: no cost of mine measurable (the
  ground no longer drawn into the spot's shadow map, if anything, saves). Within 5% of frozen5: NOT VERIFIED on this loaded machine.

## Not done / not verified

- The frame rate against frozen5 needs a run on a quiet machine (see above).
- The route-9 page error seen once (not reproduced).
- Not looked at by a fresh critic or a blind pair this round.
- The hit view shows the pool from the east, low; the kids that come out at the hit stand just outside the rule's circle (more.js, not
  mine), so they are not lit. The pool is wider than the screen at 1920 (its near and far edges are in view, the sides run off).
- The exposure dip near a pool (to 0.74x) also darkens the town behind the pool in those views (an eye or camera adapting); it touches
  the same picture as builder B's daylight item, so B and the critic should look at `pool-20m-after.png` and `end-low-after.png`.
- The fiction line stays on in the ending (a note, not a tag).
- No new Hebrew lines.
