# Rjukan: the 3D build loop (2026-10-29)
A copy of `C:\Dev\rjukan-light` (taken 12:20 on 29 Oct) where only the look of the 3D world changed. Nothing deployed.
Merge it into `C:\Dev\rjukan-light` only after the pending preview (team versions, film editor, offline download, automatic team changes) is official.

## Result
- Blind A/B against today's live world (fresh critic, labels shuffled): new won 10 of 10 views (7 critic views + part 1 dusk, part 2 ride, part 4 blue flag), 90% sure, "somewhat meaningful for a child".
- Strict critic: 3 → 4.5 (round 1) → 4 (round 2, a stricter read); it sits at 4–5 for any hand-built scene, so the A/B is the measure.
- Whole game played by real clicks (`tools/play.mjs`) at 1366×768 and 1920×1080: END, journal 4/4, no errors.
- Lesson visuals checked old vs new: part-4 flag under blue light (red goes dark), red, white; part 1 dusk lights; cable-car ride.
- Load: look page 0.7 s (old 2.5 s). Download +0.6 MB (`public/img/3d`, 13 baked WebPs).
- FPS (`tools/fps.mjs`, headless, medians of 4 alternating runs, one page at a time): 1366×768 new 59–61 = old 60 (vsync). 1920×1080 new 25–31 vs old 29–40 while other chats loaded the GPU (quiet run, valley view alone: new 46). The terrain shader was the cost (8 texture reads → 4 doubled 1920 fps).
- Final blind A/B was re-run on this exact build (blind4): won 10/10 again. After it, only the square fountain was hidden (judged a dark slab from eye height).
- Comparison page: https://claude.ai/artifact/YM386duMjYRDxToJ2btvD8 · Tuner (db `ad/<viewer id>`): https://claude.ai/artifact/GijpiB4wAN3nCDyxDRDhco

## Files to merge
Changed: `src/world.js` (the whole look; physics untouched), `vite.config.js` (LOOK=1 adds look.html for QA; TUNER=1 builds the tuner).
New: `src/plan.js` (2D plan in metres; world.js reads it), `src/tex3d.js` (code-painted textures; loads the baked WebPs), `public/img/3d/*.webp`, `src/look.js` + `look.html` (QA page), `src/adpanel.js` + `src/tuner.js` + `tuner.html` (art-director tuner), tools `views4.mjs`, `moments.mjs`, `plan-svg.mjs`, `bake-tex.mjs`, `fps.mjs`, `sheet.mjs`, `pack-tuner.mjs`. `_baseline/world.js` = the world before (do not merge).
Untouched: `src/content.js`, `src/parts.js`, `content/`, the storyboard editor, films, UI.
`tools/offline.mjs` already packs everything under `public/img`, so the offline game carries the new textures.

## Rules kept
- `H()` (terrain heights) is the lesson's physics: the sun's return on 15 March, the shadow edge, every mirror hit. Not changed; all detail is texture and normal relief.
- Positions parts.js taps or aims at (lamp, sign, candle window, torch, the mirrors' M.pos, the cable line) unchanged; new props stay at the square's rim, clear of the part-1 sight lines and the part-4 flag view.
- Shadows: three r186 dropped PCFSoft (it silently falls back to PCF), so PCF stays. GTAO is built but off by default (−40% fps at 1920); the tuner can try it.
- Sky reflection (PMREM) only on metal materials: as scene.environment every material sampled it.

## Gotchas met (for the family's kit)
- A `//` comment written into the middle of a one-line statement swallowed the rest of the line twice (once it removed `sc.add(this.hemi)` and the whole shade went black). Use `/* */`.
- Code-painted textures took ~20 s at load (a 1024² fbm plaza alone 16 s): bake them once to WebP (`tools/bake-tex.mjs`), load the files.
- Lossy WebP has no safe alpha: read relief from brightness, and decode sRGB first in the shader (`pow(lum, .4545)`), or the relief vanishes.
- The old `gableRoof` slopes were wound inside-out (culled from outside). Fixed in the new geometry.
- 7,500 trees of 62 triangles = 1.2 M triangles with the shadow pass; open 3-skirt spruces of 21 triangles keep the frame rate.
- A coarse "skirt" terrain beyond the detailed one must have a hole under it, or its chords cut through the slopes as white sheets.
- Busy ports: 5191 and 5297 were other chats' servers; use unusual ports.

## Photo targets (step 2): ready, not run
Screenshots A–D, the Drive job doc (https://docs.google.com/document/d/1EhdKpyETDareuF0qQuxsM8Prjilltl-BiuVLL4Ooa-Y/edit) and the channel file are in `H:\האחסון שלי\AMIT-Work\Projects\2026-Rjukan-Light\photoreal-3d\`. Waits for Jonatan to start Claude in Chrome (2 min at the PC). Then: match the 3D to the 4 photos (`tools/views4.mjs` p-* angles), target-match critic, A/B again.

## Open (from the last critics)
Empty-looking square floor from eye height (the square is 140 m, the eye 1.7 m); trees still cone skirts (a CC0 spruce GLB or cut-outs next); heliostat close-up weakest (not a game view); far town still reads as rows of boxes from above; river is a straight line; Vemork sits on the flat floor (the real one is on a ledge over a gorge, which would need H() changes west of town — safe for the physics, but not done).

## Round 2 (29 Oct evening, after the photo targets)
Jonatan started Claude in Chrome; ChatGPT made 4 targets (A valley, B square, C mirrors, D Vemork), all GOOD, in `raw/targets/` and the Drive folder `photoreal-3d`.
- Closeness to the photos (fresh judge, 0–10 per view): new 5 / 5.5 / 4.5 / 5 against live 3 / 4 / 3 / 1.5.
- Blind A/B: round 7 beat round 4 6–3; round 8 beat round 4 9–1 and live 10–0 ("meaningful for a child: yes", 92%); round 9 beat round 8 8–1 (1 tie). Round 9 is the build in the copy.
- Play test (round 9 and the final build): END 4/4 at 1366×768 and 1920×1080, no errors.
- FPS (quiet GPU, after the automatic quality step): 1366 new 60 = old 60; 1920 new 54–59 vs old 60.
What changed: painted forest crowns in the terrain shader (two jittered layers, faded near the camera), 9,500 ragged-tip spruces (36 triangles, no shadows on the slopes) plus 900 valley-floor trees, gold low sun and greyer rock with more sunlit snow, brighter sky light, snow caps on roofs and chimneys, Vemork's windows lit (baked `vemE` glow map) and thicker penstocks, a frozen river with three bridges (`ice` texture), long workers' row houses, footprint relief on the square, rock shelves under the mirrors, a silver sheen on the mirrors, snowman face and stick arms, a waving flag, a lattice pylon fix, and `autoQuality()` (thins the forest to 55% / 30% and caps pixel ratio when a view runs under 50 / 38 fps in the first 90 s).
Tuner values: none saved yet (ArtifactData `ad` empty).

## Merged into C:\Dev\rjukan-light as a PREVIEW (2026-11-01, Jonatan: "Yes, as a preview")
- Base: live deploy 6ae3ad3a (Rjukan index a19805f3); world.js was unchanged since the copy, so the merge was clean. Backups of the two changed files: `_pre-3d/`.
- Preview deploy 6ae6e07971ee5c903c4dc16b: https://6ae6e07971ee5c903c4dc16b--spontaneous-daifuku-fac1fc.netlify.app/Rjukan/ (Rjukan index fc0e3b02; root 90a8144c and Caesarea da3d41b9 kept; live untouched).
- QA on the preview: filmed 44/44, versions 40/40, sb 28/28, follow 16/16, kit 12/12, added 19/19 (first run timed out under load, re-run passed); play.mjs END 4/4 at 1366 and 1920, no errors.
- Blind A/B of the real game (?from=, UI hidden) preview vs live: 8 of 8 moments, "meaningful for a child: yes", 90%.
- Lesson risks the judge named: p1.find snow patches on the dark slope could look like lit spots and the lamp halo is weaker (a bench sits near the lamp); p2.months the ridge shadow line on the town is hard to see in both builds.
- Going live: needs Jonatan's separate yes; then deploy --prod and run `node tools/mark-live.mjs`.
