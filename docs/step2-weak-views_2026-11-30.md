# New round, step 2: the two weak views (2026-11-30)

Brief: Drive `next-round-brief_2026-11-30.md`, step 2. Look only; the light rule and its data are unchanged (positions come from it).
Snapshot before: `C:\Dev\_rjukan-frozen7` (step 1). Frozen build: `C:\Dev\_rjukan-frozen8` (checks in `qa/check8`).

## What changed, and where
- **The aiming view's rays** (`src/look/r9.js` `shaft()`, hooked in `src/open/day.js` aimRays): the sun's ray into the big mirror and
  the light out were opaque yellow sticks. Now they are shafts of light: a thin warm-white core in a soft gold glow, edges fading, the
  sky end fading out; the width grows with the distance from the camera, so the far end keeps its width on the screen. The normal
  (cyan) stays a diagram line.
- **The big mirrors' haze beams** (`r9.js` `wideHaze()` on round 8's beams): wider and brighter with distance, so from the ledge the
  beam reads as a pale shaft over the dark forest. A round-8 rule that faded the beam when looking back along it now applies only to
  a low eye (the square, the streets), not from above (`src/look/r8.js` hazeBeam).
- **The lit patch from far** (`r9.js` `farPools()`): from 100 m away and looking down (the ledge, the ridge, the hit view), a warm
  pool lies over the rule's circle in ordinary blending (the old additive disc was lost on white snow): the pool itself at the rule's
  1.5-unit circle, a glow 2.6 times wider, never under 48 px across on screen; it blooms in over 1.2 s. Round 8's white glare over the
  pool is dimmed where it shows. From the square it is off: the round-8 pool of real light (cookie spot, long shadows) speaks there.
- **The tip bubble** (`src/open/compact.js` rules tip): it slides left of the round map and of every place name around it.

## Data changes
None in `src/data/`. The look numbers sit in one block, `LOOK9`, at the top of `src/look/r9.js` (shaft width and colours, haze
widening, the far pool's size, fade distances). Debt: move them to a data file with step 3.

## How to test
- Ledge: open the aiming card. The sun's ray reads as a soft gold shaft. Send the light to the square: a pale shaft runs over the
  forest and a warm gold pool lies on the square (not a white dot).
- Square at 14:50 (or any time the clock tip shows): the tip by the clock no longer covers the place names around the round map.
- From the square itself nothing changed (the pool with long shadows as in round 8).

## Checks
- Views before/after with the round-8 critic harness (`qa/step2/v.mjs`, groups c and d): `qa/step2/shots/before` vs `shots/a5`.
- Routes, linear, hint-taker, guess, wander, screen, bubble: `C:\Dev\_rjukan-frozen8\qa\check8`. Blind A/B: `qa/step2/blind`, verdict below.

## Blind A/B (critic, 9 pairs, frozen7 vs step 2)
New 8, old 0, even 1 (the hit view: the square is under the panel in both). Key and pictures: `qa/step2/blind-key.json`, `qa/step2/blind`.
Remaining flaws named by the critic (next round, most damaging first):
1. The shafts vanish over the snowy town: strong over the dark forest, nearly invisible over white snow, so the beam seems to stop
   at the forest edge (additive light cannot brighten white; needs a warm tint over snow or a soft edge, continuous to the pool).
2. The success moment shows no light: after "יש! אור שמש בכיכר!" the hit view frames the valley with the square under the card
   (camera at about 3, 21, -7, the square 23 units away below the frame). Frame the fly-over so the pool is in the clear upper half.
3. The haze shaft looks a little tan over the forest; faint pale columns continue past the square; the cyan aiming ring sits on the pool.

## Results (frozen8, qa/check8)
- Routes 1-10 pass at 1366 and 1920 with the same counts as step 1; at 1366 two timing checks (route 1 time-lapse busy flag, route 9 walk frames) failed once while a critic shared the machine and passed on rerun (58/0, 53/0).
- Linear 4/4; hint-taker wins day 1 at 13:45; guess and wander cannot win; screen clean; bubble 20/20 at both sizes.
- Frame rate vs frozen7: 60/60 in town, valley, ridge, lit square.
- Preview https://claude.ai/artifact/GrHLaNetEjNDX1iK8W3gai version 8 (page + assets/main-CVwOe-au.js; smoke-tested in the Artifact wrapper).
