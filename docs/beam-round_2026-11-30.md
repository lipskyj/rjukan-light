# The beam round (2026-11-30), run in parallel with the walking fixes

Jonatan asked "why not in parallel?", so the step-2 leftovers ran here while the walking chat works (same folder, no git).
File split: this round owns `src/look/r8.js`, `src/look/r9.js` and two lines in `src/open/day.js` (hitView, markTick); the walking
chat owns places, walk, people, figure, plan, world, parts, `src/data/*`, trees, the bridge and the station. Look only; the light rule
is unchanged.

## What changed
1. **The beam over the white town** (`src/look/r9.js` `tintOver()`, numbers in `LOOK9.tint`). The additive shaft could not brighten
   white snow, so from the ledge the beam stopped at the forest edge. Each big mirror's haze beam now carries a second layer in
   multiply blending (snow times warm gold): a gold veil on white, almost nothing on the dark forest. From far only (25 to 80 units),
   soft edges, and it fades just before the landing so it hands over to the gold pool (no brown disc at the end).
2. **The cyan mark steps back when the light sits on it** (`day.js` markTick): the mark's glow drops to 28% while a live spot is
   within 25 m of it, so the gold pool reads.
3. **"The success view shows no light" was the test, not the game.** In 3 runs of 3 the hit view flies down to the warm pool
   (camera about 3 m up, 10 m from the pool, the pool filling the space above the card). The step-2 pictures were shot during the
   1.6 s fly-down. The view harness (`qa/r9c/v.mjs`, a copy of `qa/step2/v.mjs`) now waits for the camera to land.

## Not done (small)
- A faint pale band still runs a little past the square from the ledge (another mirror's beam in); hardly visible after the veil.
- The haze over the forest is still a little tan.

## Checks so far
- Group c views at 1366 on build `dist-r9d` (port 5422): no console errors; before/after crops in `qa/r9c` (cmp2, cmp3).
- The routes, frame rate and ONE blind A/B are left for the merged gate with the walking chat (one A/B for both, not one per chat),
  then one preview version 9.

## Merged gate, try 1 (walking + beam, build C:\Dev\_rjukan-frozen9)
- Checker (qa/check9 + C:\Dev\_rjukan-frozen9\qa\check10): all pass. Route 10 at 1920 65/0 on rerun (the café timing was load);
  linear 4/4; hint-taker wins day 1 at 13:55; guess and wander cannot win; screen clean; bubble 20/20 at both sizes.
- Frame rate (walking chat, low tier, 1366, vs frozen8): 60 everywhere.
- Blind A/B, 15 pairs, frozen8 vs frozen9 (`qa/merge9/blind`, key `qa/merge9/blind-key.json`): **new 5, old 10. Not published.**
  New won: the bridge (2 views), the door scale (white house), the lit square with three mirrors and Ingrid in the light (the veil).
  New lost: the 3D spruce (a grey melted blob, taller than the houses; floating in the valley view), the top station (a tapered brick
  box, the cable a black pole, a blob on the ridge), a cyan disc under Ingrid in the valley, the square and street (houses read
  small and far back: the "smaller but accurate" trade-off), and the beam from the ledge (the veil a wide grey slab).
- Sent back: the spruce, station, disc and square items to the walking chat. Beam: the veil is now narrower (its own widening, 0.6
  and up to 2.5 times) and warm gold (0xf2b060, at most 26%); checked in qa/r9c/veil4.png.
- Next: the walking chat's hand-over, then the gate and the blind A/B again, then preview version 9 only if new wins.

## Merged gate, try 2 (walking hand-over 2 + beam, 2026-12-01)
- Build: `C:\Dev\_rjukan-frozen9\dist` (gate-1 dist, same code as the hand-over-2 src). A first build `dist-gate2` had NO pictures or
  models (frozen9 has no `public` folder), so the first checker run (`qa/check11-nopublic`) timed out everywhere: discarded.
- Blind A/B, 15 pairs, frozen8 vs frozen9 (`qa/merge10/blind`, key `qa/merge10/blind-key.json`): **new 7, old 8. Not published.**
  New won: both bridge views, the door scale (white house), station-near, and all three beam-landing views (the gold veil reads:
  the beam can be followed to the square; the old pale beam is lost on the snow).
  New lost: square, street, tree, valley and the lit-square result (houses further back, the square looks big and empty: the
  "smaller village, but accurate" trade-off), station front and slope (a picture on a box; a black underside/backing shows), and
  the aiming view before the send (the old town looked denser behind the mirrors).
- Defects named (not trade-offs): the station's black backing under the chalet picture; a big grey slab behind the church in the
  lit-square result (both builds, bigger in new); a pale disc under Ingrid and a spike trunk under one tree in the valley view;
  the beams run on past the square to the top of the screen (both builds).
- Checker (`C:\Dev\_rjukan-frozen9\qa\check11`): all pass. Routes 1-10 at both sizes (route 10 at 1920 65/0 on a solo rerun, the
  café step again); linear 4/4; hint-taker wins day 1 at 13:55; guess and wander cannot win; screen clean; bubble 20/20 at both.
- Sent the four defects to the walking chat. The town-scale trade-off goes to Jonatan (his own rule), not changed by the chats.

## Merged gate, try 3 (walking hand-over 3, 2026-12-01)
- Build `C:\Dev\_rjukan-frozen9\dist` (complete, src synced; walking checks walkinto/measure/flat PASS; no route files touched, so no
  full checker). Views: `qa/merge11` (old views reused from merge10, version 8 unchanged).
- Blind A/B, 15 pairs, fresh flip: **new 6, old 9. Not published.**
  New won: bridge, tree, white-house door, and all 3 beam-landing views (as in try 2).
  Old won: the 5 village-scale views (square, street, valley, lit-square result, aim-before: the same 5 in both tries), all 3 station
  views (old's rock crag reads real; the new plinth station looks sunk in a bare slope), and bridge-side.
- Noise: bridge-side and tree swapped winners between tries 2 and 3 on the SAME old pictures, so about ±1 is critic noise.
- Without the 5 village-scale views (Jonatan's "smaller but accurate" rule): new 6, old 4. The loop is stopped until Jonatan rules on
  the scale; the walking chat is on hold. Likely next fix: a rocky crag under the new chalet station.
- **Jonatan, 2026-12-01: "Judge on accuracy".** The village keeps its true, smaller scale; the town views are judged by the walking
  chat's true-size measure (PASS), not by how big the houses look. With that rule try 3 is new 6, old 4.
- **Preview version 9 published** (https://claude.ai/artifact/GrHLaNetEjNDX1iK8W3gai, version id 1796108874-d875): page +
  assets/main-BvuVu1ZH.js (old main-CVwOe-au.js removed), prepared in `_preview-r9d` from `C:\Dev\_rjukan-frozen9\dist`; smoke test in
  the Artifact wrapper clean (only favicon 404), `qa/merge11/preview-smoke.png`.
- Next (walking chat): a rocky crag under the new chalet station, a pale blob behind the square's roofs, the spike-trunk tree.

## Version 10 gate (walking hand-over 4 + beam, 2026-12-01): passed, NOT published
- Build `C:\Dev\_rjukan-frozen9\dist`. Blind A/B, 5 pairs (`qa/merge12`, key `qa/merge12/blind-key.json`): **new 5, old 0.** The critic
  flagged in old: melted mound under the station, Ingrid sunk, the station tilted, oversized square houses, the cyan disc, the spike tree.
- Checker `C:\Dev\_rjukan-frozen9\qa\check12` (one browser at a time): routes 6-10 at 1366 and 1-10 at 1920 all pass (routes 1-5 at
  1366 passed in the walking chat's own run); linear 4/4; hint-taker wins day 1 at 13:55; guess and wander cannot win; screen clean at
  both sizes; bubble 20/20 at both. First runs of hints, screen and bubble timed out on page load while another chat ran two game
  browsers; the scripts now wait 120 s for the page (`audit-hints.mjs`, `screen-check.mjs`, `qa/r6d/bubble.mjs` in frozen9) and pass.
- Frame rate, 1366, medians open/linear (town, valley, ridge): old 25/31/32, new 27/43/46. Not lower anywhere.
- Preview prepared in `_preview-r10` (only the page and `assets/main-BiME2r_A.js` differ from `_preview-r9d`); smoke clean in the
  wrapper (favicon 404 only), `qa/merge12/preview-smoke.png`.
- **Not published:** the chat "Rjukan · square hub: hands-on experiments" had already published version 1796116906-ddbe on top of
  version 9. Its build comes from `rjukan-light/src`, whose walkfix, world, places and r9 files are identical to frozen9, so it already
  carries this round's walking and beam work. Publishing version 10 would have overwritten the hub's version. Left for the parent.

## Small items still open (from the v10 critic)
- A glowing blob on the signpost lantern (both builds).
- Stretched streaks and shards on the dark rock's left side near the top station (new).
- Ingrid's red house reads about 2.5 times too big (both).
- A yellow button showing under the time tooltip.
- From earlier: a faint pale band past the square from the ledge; the haze over the forest a little tan.

## Round closed (2026-12-01)
The beam round and the walking fixes are done. Next round: v3-style hands-on experiments (`docs/v3-vs-open-valley_2026-12-01.md`),
run by the hub chat. The living square stays switched off (`?square=1`); see the living-square hand-over note.
