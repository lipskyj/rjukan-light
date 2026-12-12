# Rjukan: the walking fix round, what was built (2026-11-30)

Brief: `docs/walk-fix-brief_2026-11-30.md`. Jonatan's rule: "a smaller village, but more accurate".
Snapshot before: `_pre-walk/` (src). Frozen copy: `C:\Dev\_rjukan-frozen9` (dist, qa/check9, qa/walk). Checks: `qa/walk/`.

## What changed (by fix-list item)
1. **Collisions** (`src/open/places.js`). Everything the world drew that stands 0.6 m or taller now blocks her, read from the scene
   itself (`addSolids`, run at start and again at 3, 9 and 20 s, when the late pictures and models are in): every tree (a circle round
   its trunk), lamp post, prop and wall. Walk-on things are left out (`userData.walkOn`: the bridge decks, the plough's snow piles).
   The river's ice blocks her everywhere except on the bridges, and the bridge rails block her. She moves in steps of 3 cm at most,
   so a fast frame in the valley no longer jumps a trunk. Her radius is 35 cm (was 1.1 m); villagers keep 40 cm (was 1.2 m: that pushed
   Grandfather off his corner once the woodpile was solid). The tap-to-walk way crosses the river on the nearest bridge (`path.js`).
   The lessons' "the beam hit a house" checks read the houses only (`collide(..., true)`), not the trees or the river.
   The plough's snow piles are ground (`walkOn`); feet on a pile stand on the drawn pile (a ray onto it), on the plaza or the pile,
   whichever is higher (they were added: 2 cm too high on a pile).
   The grey void (picture 3) was the camera's near plane cutting the slope behind her: the near plane is now 2-5 cm (was up to 2 m).
2. **Feet on the ground.** The terrain rows were 27 m apart, so the drawn ground was up to 2.2 m off the formula H() on slopes. Her
   feet, the villagers' and the camera now stand on the drawn triangles (`meshH`). The rows are 4 m apart across the river (z 10-22).
3. **One metre scale.** Ingrid 1.45 m, grown-ups 1.75 m, children about 1.35-1.4 m, everywhere: the 4.4 times "travel view" in the
   valley is gone (people, Ingrid, the cart, the signposts, the cat, the benches). In the valley the camera comes closer instead (and
   closer still when the ground rises behind her). Every picture house is as wide as makes its own door 2.1 m tall (`plan.js DOORS`,
   door shares measured on the pictures: `qa/walk/doors-zoom.png`); the church door 2.6 m. Town houses: two storeys of about 3 m
   (walls 5.5-7.5 m; were 8-13.5 m with 2.3 m windows). The cable 6 cm thick (was 30 cm), the two cabins 2.9 m tall (were twice that).
4. **Volume.** Every spruce near her or the camera is the forest's own spruce picture turned to face the camera each frame (as the people
   are), so walking round one never shows the crossed cards edge-on; every tree's trunk stands on the drawn ground. The decorated square
   tree is kept as it was. Tried and dropped: a 3D spruce from the image-to-3d skill (InstantMesh draft, "a grey melted blob" in the
   merged blind A/B) and the library's Poly Haven firs (twigs packed to slivers, qa/walk/fir-compare.png). A tree between the camera
   and her is not drawn (it still blocks her walking). People stay cut-outs at true size (asked on the father's decision page).
5. **The bridge and the river** (`props.js`, `world.js buildRiver`). Footbridges at true scale: a plank deck 2.4 m wide and 50 m long,
   a little arched, its ends on the banks, log rails 1.1 m high, two trestles on the ice and two on the banks, each leg on its own
   ground. The ice is opaque, 26 m wide, lying at its banks' foot.
6. **The top station** (`walkfix.js topStation`). The owner's chalet pictures (front, side, back) on the four faces of a solid box with
   a real snowy gable roof, the 1881 way, at true scale (door 2.0 m, 11 m from the rock to the ridge); its rock base on the snow, the
   uphill end cut into the slope, the cable's end in its wheel opening (`world.js gB` lowered from 22 m to 5 m above the snow; the cable
   still clears the ground). A first rebuild in stone and timber boxes lost the merged blind A/B ("a tapered brick box") and was dropped.

## After the merged blind A/B (lost 5 to 10 against frozen8)
- Trees: the 3D spruce dropped (see 4); the decorated square tree kept; trunks on the drawn ground.
- Station: the chalet pictures on a box (see 6).
- The cyan disc under her in the valley removed (the closer camera shows her).
- The square: where the true-width houses left gaps of 11-16 m in a row, a narrower house of another picture fills each gap
  (`world.js buildRing`, `ringFilled`); streets and lanes stay open. Heights stay true (2-3 storeys by the door rule).

## After merged blind A/B try 2 (new 7, old 8; new won the bridge, the white house door, station-near, the beam landings)
- Station: the black was the roof slabs' undersides and the inside box seen through the whole pictures' clear margins. Now each picture
  is cropped to the building above its platform (texture repeat/offset, no new images) on a closed box (walls 11.2 x 10.6 m, eaves 3.3 m,
  front gable 7.7 m), a closed snowy gable roof inside the front's roof outline, and a level stone plinth (stone cut from the front
  picture's own platform wall, snowy top) down into the slope. The +x side picture is mirrored so the wheel end faces the cable on both
  sides. Cable end in the wheel. Pixel probe used: `qa/walk/dbg14.mjs` (what object is at a pixel), `dbg16.mjs` (parts hidden in turn).
- Church: its 3D roof ran across the front and stood up behind the picture as one big blank slab. Now it runs back along the nave,
  low (5 % of the picture over the eaves), hidden behind the picture's roofs, its texture repeated.
- Picture houses (`world.js buildFacades`): the box only as wide as the picture's own walls (`wallSpan`: solid columns between the
  ground and the eaves), so no grey strips beside them; the roof's eave behind the picture (it poked 2 cm through: the black line
  across the white house once it was true size).
- Near trees never use the sparse spruce picture (its bare lower trunk read as a spike up close).
- Valley "pale disc": not found in this build; what stays under her is her soft contact shadow. The "leaning" slope trees are the
  pitched camera's perspective (all trees stand upright); not changed. Town scale: not changed (the step-1 chat puts it to Jonatan).

## Merged blind A/B try 3 (new 6, old 9; qa/merge11). ON HOLD until Jonatan answers the village-scale question
- New won: bridge, tree, white-house door (true size praised), the 3 beam views. Old won all 3 station views: its big rock read as a
  real crag; the plinth station read as "half buried in a bare slope". The town-scale views (square, street, valley, lit-square result,
  aim-before) lose every try until the scale question is answered.
- Likely next item (the step-1 chat sends the final list): a rocky crag under the new chalet station. Also named: a pale glow blob
  behind the roofs on the right in the square view.

### Jonatan ruled "judge on accuracy" (2026-12-01): try 3 counts new 6, old 4; preview v9 published by the step-1 chat. Fix list for v10:
- **Station on a rocky crag** (`walkfix.js cragUnder`). The cable's end is 13 m above the snow (`world.js gB`, was 5 m), so the chalet,
  its closed box and its level plinth stand 10.5 m above the snow in front. Under the plinth's top 1.2 m of stone, a rock mass steps
  down and out into the snow: rings round the plinth, ledges that wander round it (their height and depth change with the angle), two
  more scales of noise. Real rock: the slope-rock photo laid three ways by world position (no smeared stripes), grey, snow on every ledge
  that faces up and round its foot; its lit colour greyed (the gold morning sun made it glow orange, the slope's own shader tones that
  down). Tried and dropped on the way: four regular ledges (read as a stepped pyramid). One walking box in `places.js` is the crag's
  outline where it leaves the snow (25 x 17 m); the spots she visits beside it stay free.
- **Square glow blob:** the street lamp's glow sprite was 9 m wide (`world.js`); with the true-size houses behind it, it stood over the
  dark hill. Now 3.5 m, a little fainter.
- **Valley spike:** the valley floor's trees (|z| < 45 units, below 30 m) never use the sparse spruce picture (`walkfix.js noSpikes`,
  run at start and again as the yard trees come); 243-256 swapped. The far forest on the walls keeps it.
- Check: `qa/walk/try3.mjs` (crag drawn and 8 m+ high, blocks her, the four station spots free; glow at most 4 m; no spike tree on the
  valley floor): new PASS, old (frozen9 try 3) FAIL 4. `measure.mjs` now also measures her feet at station-front and station-near.

### Round closed (2026-12-01): hand-over 4 passed the version 10 gate (blind A/B new 5, old 0; all routes at 1366 and 1920; frame rate not lower)
- Version 10 was not published separately: the hub chat's live preview carries these files.
- For a later round (the critic, no action now): streaks on the dark rock's left side near the top station; Ingrid's red house reads
  about 2.5x too big; a glow blob on the signpost lantern. The step-1 chat's notes: docs/beam-round_2026-11-30.md, last three sections.

## Knock-on fixes found by the routes
- Light that starts from her (her hand, the vantage points of the ridge flash) starts above the higher of the drawn ground and H
  (`places.js lightGround`): on the ridge crest the drawn ground lies a little lower and her hand started inside the light rule's hill.
- Her tools' short rays and the mouse aim meet the drawn ground (`light.js rayDrawn`); the sun and the big mirrors keep H (the
  lesson's numbers). Without it the hand mirror's spot missed the ring on the ridge by 3.5 m.
- The baker's kitchen window (`more.js KITCHEN`) is the same lit window of the café picture at its true width.
- The cat stops 2 m from the spot it chases (at true size it sat in the beam and stopped the light).
- Frame rate: the bridges' and the station's parts are merged by look (`walkfix.js mergeByLook`); the near 3D spruces cast no
  shadow and are the nearest 12 within 70 m.

## Cuts (smaller village, but accurate)
- The seven flat birch cards by the square's houses (one flat picture each).
- The round-8 top station (photo cut-outs with a sky fringe, a thin roof slab) and its rock skirt (the flat triangle of picture 11).
- The flat bench pictures (look/r7d.js laid them over the 3D benches): the 3D benches are back, at their true size.
- The four kick-sled cut-outs round the square (flat pictures she walked round as cards).
- The picture houses round the square are about half as wide as before (true size), so the town is visibly smaller with real gaps.

## Checks (each catches its fix again; old = frozen8, new = frozen9 final build)
| Check | Old (frozen8) | New (frozen9) |
|---|---|---|
| qa/walk/walkinto.mjs: keys held into 70 solids taken from the drawn scene; river, valley ends, cliffs; camera under the ground or its near plane in the slope | FAIL 20 (16 solids, 3 river, the station rock) | PASS at 1366 and 1920 |
| qa/walk/measure.mjs: body heights, every door, feet minus the drawn ground within 2 cm at 17 places and every villager | FAIL (Ingrid 1.7-7.5 m, villagers 2-3.5 m, feet -22 to +9 cm, no door list) | PASS at 1366 and 1920 (doors 2.02-2.18 m, church 2.6 m) |
| qa/walk/flat.mjs: flat cards standing within 40 m at 10 places (people listed apart: cut-outs by decision) | FAIL 7 places | PASS at 1366 and 1920 |
| scan-shapes.py (image-to-3d) | 22 in src (all replaced at run time) | 26 in src: the same 22 + 4 textured (bridge beams, station walls and gables, cable rope) |
| Frame rate, tools/r6a-fps.mjs, low tier, 1366 | 60 in town, valley, ridge, lit square | 60, 60, 60, 60; draw calls fewer (town 342 vs 433), triangles more (town 446k vs 321k, valley 492k vs 280k, ridge 401k vs 247k: mostly the near 3D spruces, 9.8k each). NOT VERIFIED on a Chromebook |
| Routes 1-10 (qa/check9, then reruns of 4, 8, 10 on the final build in qa/check9-final) | all pass | 1, 2, 3, 5, 6, 7, 9 pass at both sizes; 4 and 8 pass at both sizes after the knock-on fixes; 10 passes at 1366, at 1920 the cafe step fails on timing (the light has rested 1.1 s of the 2.5 s the route waits; with 1.5 s more it passes; the room's frame rate is the same as frozen8, 60.7, and the walk round did not touch the room) |
| Linear 4/4, hint-taker wins day 1 at 13:55, guess and wander cannot win, screen check clean, bubble 20/20 at both sizes | pass | pass (run before the last knock-on fixes; the merged gate reruns them) |

## Hand-over (2026-11-30)
- The merged gate (the step-1 chat, Jonatan's parallel round) runs the full checker, the frame rate, ONE blind A/B covering walking and
  the beam, and publishes preview v9. This chat ran no blind A/B and did not publish (agreed with that chat to save tokens).
- Open: people stay cut-outs at true size unless Jonatan says otherwise (asked on the father's decision page). The café's room step at
  1920 is a timing edge to watch. The square tree's Christmas lights now sit inside the fatter 3D tree (fewer show).
- The image-to-3d spruce is a draft (InstantMesh, vertex colours): a Hunyuan run needs an HF token on this PC (none set).
