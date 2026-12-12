# Round 8, builder C: no bare code shapes the child can see (2026-11-30)

Build `dist-r8c` (port 5313); frame-rate twin `dist-r8c-off` (same source, `VITE_R8C_OFF=1`, port 5334); frozen5 served on 5333 for the
before pictures. Files: `src/open/props8.js` (new), `src/open/props.js` (two lines: import and call), `src/parts.js` (the crowd, and one
`craft8(W)` call at the start of each part, marked `R8C`). Not touched: world.js, look/*, rooms.js, model.js, day.js, index.js.
No new picture files: every texture is drawn in code (props8.js `textures()`), or is a picture already in the repo (the snow photo
`img/look/snow-clean.webp`, the villager cut-outs `img/v02/*`, `img/open/baker.webp`, `img/open/kids.webp`), so no manifest or licence entry.

## Step 1: what the child really sees (measured)

`qa/r8c/seen.mjs` draws each candidate in flat magenta (depth-tested against the whole scene) in 22 views of the open mode at
1366x768 (16 walker spots, 4 frames of the cable ride, the aiming view, the look-out) and counts its pixels. Result on frozen5
(`qa/r8c/seen-frozen5.json`):

| Object (scanner line) | Seen? (largest) | Verdict |
|---|---|---|
| cable, world.js `buildGondola` (Tube, black unlit) | yes: 466x188 px at the top station, 643x768 on the ride, from the square and the look-out | replaced (scanner never listed it: a Tube with a "lat" map nearby) |
| cabin hanger, yoke, trolley (`side` 701-705) | on the ride only, small: trolley 19x23 px, hanger 2x13; close in the cabin view | replaced, both cabins (the game's and the look-only twin) |
| pylon cross arms (Box, no map; not listed) | 246x156 px box from the look-out, small | textured + saddle sheaves |
| heliostat glass (flat quads, round 6 critic) | 550x78 px from the ledge, 395x68 in the aiming view | framed |
| road-sign post `sp` (457 group) | 9x58 px near the lamp | textured |
| lamp pole `pole` | never (hidden when the street-lamp GLB loads) | fallback only, left |
| lamp head `head` | 14x10 px near: the bulb glowing inside the GLB lamp's glass | a light source, left |
| cat's eye `eye` | 11x47 px (the post) | already textured (honeycomb `eyeTex`): scanner false positive |
| Vemork blocks `ab`, valve house `vh` | specks: 62 px, 36x13 px | already textured (concreteTex, facade `endM`/`roofM`): false positives |
| moon disc `md` | not in the open day's views (hidden while the sun is up); in linear part 1 it is a "find" target | textured (seas) |
| mirror pads `padGeo` | never (r7d hides them) | hidden, left |
| town body, square banks | everywhere | already textured (house atlas, snow photo): false positives |
| slope trees `add` (Cone) | the whole forest | crafted (drooping 36-triangle skirts, vertex-coloured snow): not a bare cone |
| festival (snowman, flag pole, stage lamp, prism), prism's snow wall `bank` | never in open mode (hidden); linear part 4: large | replaced / textured |
| finale crowd `makeCrowd` (parts.js) | linear part 4 finale, 40 px pegs | replaced |

## Step 2: what changed (most visible first)

All in `src/open/props8.js` `craft8(W)`, run once per world (open mode: props.js `makeProps`; linear game: the start of each part in
parts.js). Each new mesh has `userData.r8c`, ignores raycasts, and the old code shape is hidden (`visible = false`), not removed.
Build switch `VITE_R8C_OFF=1` turns all of it off (for the frame-rate A/B).

| Item | Done | What it is now | Before / after pictures (`qa/r8c/`) |
|---|---|---|---|
| Cable | done | a laid steel rope: 6 strands and wires (drawn texture, one strand pitch = 7 radii), greased dark steel, lit by the sun and the sky (was an unlit black bar); same curve, sag and radius, casts its shadow as before | `ride-10-*`, `ride-35-*`, `cable-top-*`, `cabin-close-*` |
| Pylon arms | done | painted-steel texture; under each arm a saddle: two hanger plates and a grooved galvanised sheave the rope rests on (was a rope hanging free under a bare bar) | `ride-10-*`, `look-*` |
| Cabin hanger, yoke, trolley (both cabins) | done | a bolted roof yoke with two straps, a bent painted hanger arm round the rope, a pin, and a trolley of two six-sided plates with lightening holes and two grooved sheaves on the rope, tilted with the rope; merged per material (2 draw calls a cabin) | `cabin-close-*`, zoom `_z1.png` |
| Heliostat faces | done | brushed-aluminium frame with depth round each glass (laps its edge) and the 4 x 3 panel mullions, one mesh per mirror on the glass itself (turns with it). The glass, its sky picture, the frost state and every light rule untouched | `mirror-close2-*`, `mirror-ledge-*`, `aim-*` |
| Road-sign post | done | galvanised texture (the sign plate itself is a flat shape, not counted) | `sign-close-*` |
| Moon | done | a full moon with grey seas and a darker limb, drawn after its glow and outside the tone curve (the glow had washed the disc to pure white) | `lin-moon-*`, `_z3.png` |
| Finale crowd (linear part 4) | done | the townspeople's cut-outs (mother and child, sledding children, worker, girl, baker, running children; the same ChatGPT people as the square's villagers), on their feet, turned to the camera, a little taller or shorter, some mirrored, soft contact shadows; spread .5 to 1.7 from the middle (was 0 to 1.2: stacked pegs) | `lin-crowd-*`, `lin-crowd-mid-*`, zoom `_z2.png` |
| Snowman (linear part 4) | done | three packed snow balls with the ground's snow photo and soft lumps, coal lumps, a ridged bent carrot, crooked twig arms; same sizes and places (its shadow and the coloured-light lesson unchanged: still white snow) | `lin-flag-*`, `_z2.png` |
| Flag pole, stage lamp (part 4) | done | painted wooden pole with a gilt ball; the lamp's black parts scuffed black metal, a ribbed Fresnel lens (the game still sets its colour) | `lin-flag-*`, `lin-flag-red-*` |
| Prism's snow wall (part 4) | done | a wall of cut snow blocks (snow photo with joints), lumpy back, wavy top; the face where the rainbow lands stays flat; same mesh, size and place | `lin-prism-*`, `_z2.png` |
| Vemork anchor blocks, valve house | not changed | they are already textured (concrete, the hall's facade) and are specks: 62 px and 36x13 px at most | `vemork-*` |
| Lamp head, lamp pole | not changed | the pole is never shown (hidden when the GLB street lamp loads); the head is the bulb glowing inside the GLB lamp's glass | - |

Step 3 (helpers): the scanner has no marker of its own. It calls a shape a helper when a nearby line says helper, collider, proxy,
`visible = false` and so on, and textured when a nearby line has `map:` / `map =`. My own file passes (17 shapes, all textured).
The world's own shapes (22 left, all in world.js, which I may not edit) need a marker on their line in world.js. **For the owner of
world.js (builder B)**, one end-of-line comment each would make the scanner agree with what the child sees (helper = hidden or replaced
at run time; map = it is textured):

| world.js line (now) | shape | comment to add |
|---|---|---|
| 101 `add` Cone | slope forest trees | `// crafted, vertex-coloured: not a bare cone` (the scanner has no word for this: see below) |
| 112 `padGeo` Box | mirror pads | `// helper: hidden at run time (look/r7d.js)` |
| 234 `md` Circle | moon | `// map = moon seas, set at run time (open/props8.js)` |
| 331 `body` Box | town houses | `// map = the house atlas (set below)` |
| 440 `ab`, 443 `vh` Box | Vemork blocks, valve house | `// map = concreteTex / the facade (conc, endM above)` |
| 457 `pole` Cylinder | lamp pole | `// helper: hidden when the GLB lamp loads` |
| 459 `head` Sphere | lamp bulb | `// helper: the bulb inside the GLB lamp's glass` |
| 472 `sp` Cylinder | sign post | `// map = galvanised, set at run time (open/props8.js)` |
| 511 `eye` Circle | cat's eyes | `// map = eyeTex (above)` |
| 535 `bank` Sphere | snow piles | `// map = snow photo (snowM)` |
| 701-705 hang, yoke, trolley, wheels | cabin | `// helper: hidden at run time, replaced (open/props8.js)` |
| 722-724 coal, nose, arms | snowman | `// helper: hidden at run time, replaced (open/props8.js)` |
| 734 can, back | stage lamp | `// map = scuffed black metal, set at run time (open/props8.js)` |
| 756 `pg` Extrude | prism glass | crafted glass (physical, iridescent, edges): `// crafted glass` |

A cleaner way is one marker in the scanner itself (for example `scan:` followed by `replaced`, `crafted` or `helper`), so the comments do
not have to borrow the words "helper" and "map". The scanner is the image-to-3d skill's file, not this repo's: not changed here; for
Jonatan or whoever owns the skill.

## Scanner count

`python ~/.claude/skills/image-to-3d/scripts/scan-shapes.py src`: before (`_pre-r8a/src`) 29 bare; now 22 bare. Mine: parts.js crowd 2
to 0; props8.js 17 shapes, 0 bare. The other 5 went with builder D (rooms.js headS, model.js house). All 22 left are world.js lines
from the table above: by measurement none is a bare shape the child sees (each is hidden, replaced or textured at run time, or was
already textured), but the scanner reads the source, so it keeps counting them until world.js carries the markers.

## Checks (dist-r8c, 1366x768, headless, muted)

- Routes (with a copy of the route runner whose only change is a 150 s page-load timeout, `qa/r8c/play-open-day-slow.mjs`: the PC was
  shared by four builders at 75-90% CPU and the first runs of the plain tool crashed on its 30 s load wait before playing a step):
  route 3: 22 passed, 0 failed; route 7: 20 passed, 0 failed; route 8: 50 passed, 0 failed; no console errors (`qa/r8c/routes/`).
  Same counts as frozen4/frozen5.
- Linear game (`qa/r8c/play-slow.mjs`, same one change): end reached, 4/4 parts, certificate shown, no errors (`routes/linear.log`).
- screen-check: clean, 15 of 15 states (`routes/screen-check.log`).
- Seen after (`qa/r8c/seen-after.json`): the old cable, hanger and yoke are never drawn; the new parts show where the old did.
- Frame rate (`tools/r6a-fps.mjs` via `qa/r8c/fps-slow.mjs`, the same with a 150 s load wait; low tier, capped): the readings are not
  usable this round: the PC ran four builders' browsers at 75-90% CPU and single runs of the SAME build swung 12 to 60 fps
  (`qa/r8c/fps-*.txt`). Against frozen5 the medians went both ways run to run (town -4% to -15%, square -20% to -24% one run, +38% another).
  What can be measured exactly is the cost of my parts alone (same source with `VITE_R8C_OFF=1`, `dist-r8c-off`): draw calls town
  433/433, valley 370/367, ridge 300/300, square 410/410 (my small parts merged per material and kept out of the shadow pass), triangles
  +2.3k to +7k (the rope: 240 x 8 segments). In the earlier paired runs the build with my parts was as fast or faster in 11 of 12 view
  pairs. NOT VERIFIED within 5% of frozen5: needs a quiet PC (`OLD=<frozen5> NEW=<r8c> node qa/r8c/fps-slow.mjs`).
- Route 6 (builder D's crash, the plumber's "talk to" prompt over the bag's torch slot): nothing of mine moves a villager, the plumber or a
  prompt; the crowd exists only in the linear game's finale; pick.js is not mine and not touched.

## Picture requests (not needed to finish; would raise the bar)

- A sheet of 6 to 8 more generic Rjukan townspeople in winter coats (full figure, no background, front and three-quarter), so the finale
  crowd and the square's villagers stop repeating the same six people. The crowd uses the existing six meanwhile.
- A cut-out of a real 1928 Krossobanen trolley and hanger (side view) would beat the crafted one up close; it is small on screen
  (35 x 40 px on the ride), so low priority.

## Not done / not verified

- world.js markers (above): not mine to add.
- 1920x1080: not run this round.
- The stage lamp's new metal shows little: part 4 is dark round it (the lamp is lit only by its own glow).
- The rope reads warm brown-gold in the low December sun (its colour is grey steel; the light is orange). Kept: it is the light.
