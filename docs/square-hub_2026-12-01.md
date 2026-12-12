# Rjukan: the square hub, slice 1 (2026-12-01)

Brief: `docs/square-hub-brief_2026-12-01.md`. Frozen copy before the slice: `C:\Dev\_rjukan-frozen11` (src, content, tools, test; node_modules a junction).
Runs behind `?hub=1` (`src/hub/flag.js`). The preview turns it on (`SEARCH=?open=1&intro=0&hub=1 node tools/preview-prep.mjs ...`). With the flag off the game is as before (the old routes run that way).

## What a child plays (v3's loop, brought by a person)
1. **Outside the café** the cook (the café owner, an existing character) greets Ingrid: the generator is noisy and burns fuel; if she unplugs it, will the candle go out too? Ingrid's two replies are the bet (and "later", free).
2. She asks Ingrid to measure, and sends her to the engineer for his lux meter. **The engineer** at the workshop door gives it, in his words; it goes into the bag (`meter`, v3's picture).
3. **The café door** ("go into the café", key E) opens the dining room: v3's 3D café (`src/hub/cafe-room.js`, Poly Haven CC0 models and textures in `public/models/cafe`, `public/tex/cafe`). The valley stops while she is inside; no minutes pass.
4. **Hands:** she puts the meter down where she clicks (any surface; the number shows over it and on the bar); by the candle with the bulbs on is the "before". She clicks the generator: the plug is pulled, the bulbs die, the candle burns on, the meter by the candle reads the "after" (124 → 7 lux at the first spot). The room's one rule is `luxAt(p)` (v3's numbers: 100/d² per bulb, 1/d² for the flame, the nook ×0.03, the torch 60/d² in its cone).
5. **Why:** the cook asks (v3's three options), retried; the wrong ones are struck out with v3's hint. Two misses in a row inside a question bring the support question first; two first-try "why"s in a row (the level kept in `S.hub.lv`) bring v3's challenge.
6. The idea is named; she plugs the generator back (the bulbs need the current); from then on there is a candle on every table (the café remembers).
7. **The cat:** the camera turns to the dark nook; the cook asks; Ingrid bets (v3's two answers). With no torch in the bag: "it's at home, we'll bring it" (she leaves; on return the café opens straight at the corner). With the torch: she aims it with the mouse; the eyes flash only while the beam is on them (in its cone, in clear view); when the beam has been on them and moves off, the deed is done; the "why", support and challenge as above.
8. **Ideas:** only the deeds feed "returns": the candle deed is `evid('src')` (a source goes on with every other light off), the cat deed is `evid('dark')` (eyes give nothing without light reaching them). Both = "returns" HELD through `gain()` in day.js (unchanged).
9. **Free transfer:** after the cat, her torch resting on the square's road sign (or the cat's-eye post) while the street lamp is off: a line of her own ("like the cat's eyes...") and one `EVT_TRANSFER` on the bus. No credit.
10. **Hints:** after 12 s without a move in a hands-on step, hint 1, then 2 (the tool's button pulses), then 3 (a ring on the candle, the generator or the cat). A "hint" button climbs the same ladder. Logged per deed: alone / hinted / shown (`S.prof.help.hub_candle`, `hub_cat`).

## Files
- New: `src/hub/flag.js`, `src/hub/cafe.js` (the flow), `src/hub/cafe-room.js` (the room), `src/hub/hub.css`; `public/models/cafe/*` (12 GLBs, 1.5 MB, LICENCES.md), `public/tex/cafe/*` (1.2 MB), `public/img/hub/{cat,cafe-view,meter}.webp`; `qa/hub/slice1.mjs`, `qa/hub/job.sh`.
- Changed: `src/open/day.js` (makeCafe behind the flag, the meter's picture and bag card, the café's ids for the start check), `src/open/rooms.js` (with the flag, the café door is the dining room's), `src/data/events.json` (EVT_SOURCE_OFF, EVT_REFLECTOR_LIT, EVT_TRANSFER), `src/data/objects.json` (OBJ_CAFE_CANDLE, _BULBS, _GENERATOR, _CAT_EYES), `content/rjukan.content.json` (95 lines under `open.day.hub.*` and `t.meter`: v3's reviewed lines marked `V3:`, new ones `D (square hub slice 1, ...)` for Nitzan), `tools/preview-prep.mjs` (SEARCH env).
- With the flag on, the old café mirror job (the menu board) is not reachable: the café's door is the dining room's. Its idea "reflect" has its other places.

## Checks (results filled in below)
- Slice 1 players (qa/hub/slice1.mjs: doer, guess, hints, wander, fetch): 92/92 at 1366 and 1920 (qa/hub/check/hub-*.txt), 93/93 at 1366 after the critic's fixes (hub2-1366.txt); no console errors. Critic (fresh eyes): "mostly"; its 9 findings fixed except "leaving mid-why resets the question" (polish, open). Scan: 4 flagged pieces, all deliberate (crafted wax candle, wick, cable and cords, textured window bars). Preview v10 published 2026-12-01 (hub on).
- Routes 1-10 with the hub off, clean rerun (qa/hub/check3): all 20 pass at 1366 and 1920, no failures (the two hand-mirror aiming fails seen earlier were load: they pass here).
- STOPPED at the 60% usage line (2026-12-01): NOT VERIFIED: linear 4/4, the hint/guess/wander audits, the screen and bubble checks, frame rate vs frozen9, and the hosted preview page itself. Next: run those (`O=qa/hub/check3 bash qa/hub/job.sh linear` etc., serve dist-hub1 on 5431 with tools/serve.mjs first) on a quiet PC.
