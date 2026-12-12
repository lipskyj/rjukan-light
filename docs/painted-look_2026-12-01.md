# Painted-realism look test (2026-12-01)

Why: Jonatan said hyperreal 3D "might be difficult to scale" and, after the 2026 learning-games scan, "LOVED The Darkest Files"
(cel-shaded, 1950s pulp-comic noir, stepped light, ink outlines, strict palette). He chose Rjukan for the first test and said "keep it small".
This is a look ALTERNATIVE next to the photoreal one, never a replacement. The photoreal look stays the default until Jonatan decides.

## What was built (one scene, one preset, one A/B page; nothing deployed)
- Scene: the valley around the square, the open-valley world that `look.html` renders (the terrain, town, square, mirrors, Vemork).
  Chosen because the notes (v3-vs-open-valley) say most play time is walking there. The open valley's people and props (src/open) are not on the look page.
- Preset: `src/look/painted.js`, a `PaintPass` (one full-screen pass after the RenderPass, reading the colour and the depth of the frame).
  No material, cutout or GLB changed. It (1) steps the light into four tones of a five-colour palette: ink `#0a1020`, AMIT navy `#17365e`,
  slate `#6f8aa8`, paper white `#e9e6da`, lamp gold `#e2a93b` (warm bright pixels: windows, lamps, the gold sun on the wall);
  (2) draws ink outlines where the depth jumps (silhouettes, relative to distance so far slopes stay clean) and where the tone jumps hard;
  (3) lays the valley haze in three flat bands by distance, navy at night, slate by day; (4) halftone dots where one tone turns into the next.
- Switch: `world.ad.look` (0 photoreal, 1 painted) with three painted sliders `key` (which brightness counts as paper white), `ink`, `tone`.
  `setAD({ look: 1 })` at runtime; the tuner (`tuner.html`, src/adpanel.js) has a "Look" chip row and the three sliders, saved to the db like the rest.
  `look.html?painted=1` opens the QA page in the painted look.
- world.js: the composer now always exists (render target with a depth texture, 4x MSAA on desktop), passes: Render → Paint (off) → GTAO (desktop) → Output.
  `frame()` still renders directly when `look` and `ao` are 0, so the photoreal path is byte-for-byte the same render as before. Backups in `_pre-painted/`.
- Not toon-shaded per material: a MeshToonMaterial swap would have meant touching 88 MeshStandardMaterials and the terrain shader; the post pass gives the
  stepped light, outlines and palette on everything at once, including the terrain shader, the instanced trees and the cutouts.

## Capture (`tools/ab-painted.mjs`, headless Chrome, GPU, muted, one page, same camera and moment for both looks)
- Views: square at dusk (part 1 standing view), a house and the lamp at dusk, the valley at noon with the mirrors on (part 2), the Vemork approach at noon.
- Output: `look/ab-painted/raw/<view>-<look>.png`, blind pairs `look/ab-painted/pairs/<view>-A|B.png`, `key.json` (which letter is which), `fps-1366.json`, `fps-1920.json`.
- Console: no errors (the only 404 is the missing favicon of the QA page).
- FPS (Intel iGPU, D3D11, medians of 3 alternating runs): every view, both looks, 60–61 at 1366×768 and at 1920×1080 (the vsync cap). No measurable cost from the pass.
- Build check: `LOOK=1 vite build` (dist-painted-check) compiles with the patched world.

## Known limits
- The colour lesson in part 4 (the Norwegian flag under blue light: red goes dark) needs true colour. Under a five-colour palette the lesson object would have to be excepted (a sixth colour, red, or the palette off on lesson objects). Not done; it is a decision for Jonatan if the look goes further.
- Footprints and fine snow relief vanish in the painted look (they are below the band step). The lamp's light pool on the house reads as a gold disc.
- Lesson visuals (shadow edge on the town, the mirrors' lit patch) were not re-checked in the painted look beyond these four views.

## Blind A/B (critic helper, Fable, the eight images only, letters shuffled per view; key in look/ab-painted/key.json)
| View | Reads better for 13–17 on a Chromebook | Carries the gravity of 1943 |
|---|---|---|
| square-dusk | photoreal | tie |
| houses-dusk | photoreal | painted ("a wartime woodcut") |
| valley-noon | photoreal | photoreal (the painted look lost the town, and with it the lesson: town in shadow, ridge in sun) |
| vemork-noon | photoreal | painted (the dark plant with glowing arched windows "looks ominous") |
Tally: readability photoreal 4–0; gravity painted 2, photoreal 1, tie 1. Critic's recommendation: photoreal, 80% sure; the difference would matter to a child ("they will not find the town in part 2").
Its idea worth keeping: borrow the mood as a grade (cooler tone, darker sky, fewer lit windows = blackout, outlines only, no posterising).

## Result and recommendation
Do not switch the default. The painted look gains gravity and loses readability, and in the part-2 overview it erases the lesson. If the direction continues:
(1) a cheap "noir grade" on the photoreal look (cool tone, dark sky, blackout windows, ink outlines only), or (2) a second test with per-material toon shading
(MeshToonMaterial on the 88 materials and a stepped terrain shader) which keeps the town and the relief. Jonatan decides.
Summary page for Jonatan: https://claude.ai/artifact/HFik6JMZDFseN8KusijxN5

## Round 2 (same day): Jonatan rejected the pulp look ("not good, need clarity as hyperrealistic, without the cost of realistic images where every mistake is easy to perceive")
Three readable grades added to the same pass (`world.ad.look` 2 ink over real, 3 painted realism, 4 stepped colour; tuner chips; `look.html?painted=1` still opens look 1):
ink over real (full render, navy shadows, contrast, ink on silhouettes), painted realism (edge-keeping smoothing, two-hue harmonisation, light outline, grain), stepped colour (six light steps, hue kept).
All keep the town and the lesson; all at the 60 fps cap at 1366; no console errors. Frames: `look/ab-grades/`. Choice page with picks to Claude: https://claude.ai/artifact/7FJfrzvrzbqUfu2ybAys9o
Recommendation: painted realism (the only one that lowers the asset bar without touching clarity); ink over real if mood matters more. Default still photoreal.

## Round 3 ("try both"): ink over real and painted realism vs photoreal, clean and with deliberately rough textures
- `look.html?rough=1` shrinks every picture texture to 1/6 with blocky filtering (a stand-in for cheap or flawed assets). Captures: `look/ab-both/clean`, `look/ab-both/rough`, blind triplets in `trip/`, key in `look/ab-both/key.json`.
- Grades tuned: ink over real a touch lighter; painted realism a wider brush and a slightly stronger silhouette line. All at 60 fps (ink 57 once on the square), no console errors.
- Blind judging (critic helper on SONNET, because the Fable weekly window stood at 85%; it identified the three looks by eye, confidence 60%):
  readability (4 clean views, first place): photoreal 4, ink 0 (second 3 times), painted 0 · gravity: ink 3, painted 1, photoreal 0 ·
  rough textures least noticeable (3 views): painted 2, ink 1, photoreal 0 (last in all three; checkerboard snow, a grey block on the white house, banded plant walls) · still readable with rough assets: yes, yes, somewhat (square).
  Critic's pick: ink over real, with brighter foreground snow in the dusk square. It also noted a huge cream pole mid-frame in houses-dusk and a mountain strip at the top of square-dusk that looks upside down (both looks, pre-existing).
- Recommendation: ink over real as the base, plus the painted look's gentle smoothing on textures only (a hybrid) as the next test. Default still photoreal; Jonatan decides.

## Decision (2026-12-01, Jonatan): painted realism (look 3) is the direction to go deeper on
Picked on the choice page (db picks: pick_painted) and in chat. Default still photoreal. Round 2 of the painted look (sharp windows and lamps, no smoothing across depth edges, less haze, lifted dark foreground, then blind A/B clean + rough vs photoreal) is queued as night-queue job `rjukan-painted-r2` because the Fable weekly window stood at 85%.

## Cable-car scenario in the painted look (2026-12-01, Jonatan: "Ingrid comes to the telepheric and walks into the cabin, how does it look inside, to the window?")
- `look.html?cabin=1&ih=.28` (src/look/cabin-qa.js, QA only, not game content): a minimal interior added to the existing Krossobanen cabin (inner walls with the window band open, painted plank floor, two benches, handrails, a ceiling lamp) and Ingrid's existing cutouts (ingrid-back / ingrid-side, drawn .28 units tall). `tools/cabin-shots.mjs` takes five shots in photoreal and painted realism: the station from the slope, Ingrid at the cabin, inside, the window at dusk, the window at noon. Frames: `look/cabin-qa/`.
- Result: the interior reads well in painted realism (walls, benches, windows become one drawing; the town stays readable through the window). The approach shot is weak (the station hides Ingrid); the cabin has no boarding platform at the lower station (floor 3 m above the snow); the door side was not matched. No console errors.
- On the choice page (same link) as a new section.

**Jonatan (2026-12-01 evening): "we are just testing, don't merge."** All of the above stays a test: `world.ad.look` defaults to 0, `?cabin=1` and `?rough=1` are QA flags on look.html only, the game's content and the live site are untouched. The night job tunes and judges only.

## Playable test scenario (2026-12-02, Jonatan: "build the full immersive scenario of Ingrid running from the square to the funicular... playable")
- `run.html` → `src/look/run.js` (its own page, not merged; `RUN=1 vite build` adds it). Reuses the game's world, the open valley's walker (keys, touch stick, collisions, her walk and run loops, the camera behind her), the cable car, the QA cabin interior. Painted realism on (P toggles photoreal).
- Flow: start card → 90 s to reach the lower station (clock, edge-of-screen cue with the distance in metres: the GTA borrow) → board with E / the button / on arrival in autopilot → fade → inside the cabin, drag to look around, 45 s ride up, snow crunch under her feet and a cabin hum (small synths, no files) → the top station card. Missing the cabin: "it left without you", try again.
- Fixes on the way: the cabin group is drawn at half scale, so the ride eye is placed in the cabin's own frame (localToWorld); the 30 cm cable hidden during the ride (a black wedge through the back window); hum fade-out null.
- QA (`tools/run-qa.mjs`, autopilot, headless, muted, 1366×768): run → board → ride → top in 44–47 s, 60 fps, no console errors beyond the favicon 404. Recording: 77 s MP4 (`docs/look-alternatives/run-autopilot.mp4` in the Drive project folder). Built page played on `vite preview` with the same result; the 100 files it loads (7.2 MB) are listed in `look/run-qa/built-files.json`.
- Published as an Artifact from `Projects/2026-Rjukan-Light/docs/run-test/` (GLB models renamed to `.glb.wasm` because artifacts do not serve .glb; paths rewritten in the built chunk). NOT VERIFIED inside the artifact viewer (private page, no headless login): verified on the local build only.

## Painted street test (2026-12-02, brief Projects/2026-Rjukan-Light/docs/painted-street-brief_2026-12-02.md)
- `street.html` → `src/look/street.js` (own page, dev server only, not in the build): the row of six picture houses north of the square (z -11.4, seeded town) hidden by zeroing their instance matrices, six colour-block houses from `makeHouse(params)` in their place (7–9 m fronts on the old centres, two colour blocks, roof, trim, recessed door, one window, shutters on two, snow caps, chimney), five Library props (Poly Haven CC0 shapes, each material one flat colour: lamp, bench, barrels, crates, bucket), Ingrid (the walker; the page blocks every `rjukan-*` localStorage write so the game save is safe). `N` new/today, `P` painted/photoreal.
- `painted.js`: palette snap (`ad.snap`, look 3 only, default 0): a coloured pixel takes the nearest palette hue (ochre, Falu red, white, green, navy, gold) and its saturation at its own brightness. First try (nearest colour by chromaticity) turned shaded ochre grey.
- Capture `tools/ab-street.mjs`: 4 views × new/today × painted/photoreal, 58–61 fps medians, no errors but the favicon. Blind critic: new street 0 of 12 first places; today photoreal reading + finish 4–0; today painted 1943 mood 4–0. Break-it critic: 9 faults fixed after judging (props sunk, crates overlapping, shutters, buried step, door colour, collisions, the save). Files: `look/ab-street/` (critic.md, critic-blind.md, critic-break.md, judged-v1/). Page: https://claude.ai/artifact/KYinWYyuhAGtwUNdPd9sFE
