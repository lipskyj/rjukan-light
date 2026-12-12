# Rjukan: the square as the hands-on hub (brief, 2026-12-01)

## The decision (Jonatan, 2026-12-01)
- "i dont need the square, i need hands on experimentation as in v3". So the living square as something to watch is dropped.
- Then he chose a hybrid: the square is where most of the learning happens, and the village is where Ingrid walks freely, fetches tools and talks to people. His words: "We can keep the most of the experiments in the square, but the user might walk around the village trying to bring the tools, trying to grab and have other conversations".
- Background and reasons: `docs/v3-vs-open-valley_2026-12-01.md`. Read it first.
- The goal (Drive, `AMIT-Work/Projects/2026-Rjukan-Light/docs/next-round-brief_2026-11-30.md` and `rjukan-method-guide_2026-11-30.md`): the learning path stays scripted, the world around it runs on rules, and what she learns about light becomes a tool that works anywhere.

## What "hands-on as in v3" means: the loop every experiment keeps
1. A real thing in front of her, in the place.
2. A person asks for help, in flow (decision 2026-11-30: a character greets Ingrid and asks in their own voice; her choices are her replies, never menu buttons). The question carries a yes/no prediction: "the power's gone, will my candles go out too?" Her reply is her bet.
3. One action with her hands, in the 3D scene: unplug, switch off, point the torch, wrap the lantern, put the meter down. No "do it" button.
4. The world answers at once and visibly. The lux meter reads before and after.
5. "Why?", asked by the person, three options, retried; the person reacts.
6. Support after two misses in a row, a harder challenge after two hits (v3 `core.js` about lines 221-247). A hint after 10-12 s idle, then hint levels 1-3.
7. The idea is named after she has done it. Only the deed saves it (`gain()` stays the one place).
8. The person remembers, and the square changes and stays changed.

v3 source to reuse as data, not code: `C:\Dev\rjukan-v3-3d\flow\content\p1.json`-`p4.json` (texts, predictions, why options, supports, challenges) and `p1.js`-`p4.js` (what each action does). A row-by-row map of v3's 30 tasks is in the comparison doc.

## Where each experiment goes
- **The café** (a room off the square, one step through its door, dark inside): the candle and the bulbs on the generator (a flame makes light; a bulb needs current), and the cat in the dark corner (eyes reflect, they don't glow; seen only in the torch beam).
- **In the square, which is in shade on 20 January:** the car's headlights and the road sign (the sign reflects); the three kids' lanterns in clear, cloudy and stone wrappers (transparent, translucent, opaque); the burst pipe at the water pump (light goes straight and doesn't get round a bend; a mirror at the bend sends it on).
- **The finale:** the mirror on the mountain lights the square, as now. The ledge and aiming stay; the square is where she sees it land.
- **Left out unless Jonatan asks:** the moon behind the curtain and the plankton jar.

## The village (the free part)
- **Tools are fetched, not given:** the torch from home, the lux meter from the workshop, the mirror from Grandfather. People in the square send her for them.
- **Her tools work on anything tagged** (one light rule, `src/open/light-core.js`, tags in `src/data/`): a sign or window reflects, a wall blocks, a puddle of ice glints. Unmarked finds on the way count as evidence through the bus, never as credit.
- **Talk on the way,** existing characters only. No new characters.

## Reuse
- The living square's villagers, routines and minds (`src/life/`, `src/data/life.json`, notes `docs/living-square_2026-12-01.md`, flag `?square=1`, off) can become the people in the square who bring the experiments. Reuse what fits and leave the watch-only panel off. Its flag-off route check was never finished: run it first.
- The light rule, tags and bus from step 1, the walking fixes (true scale, collisions), the existing day, journal, bag and deed logic.

## Build order: thin slices, and Jonatan plays each one
1. **Slice 1, one experiment end to end:** the café cook (candle and generator) with the lux meter fetched from the workshop. In flow: the cook greets her, asks, she bets by reply, unplugs by hand, measures, sees, the cook asks why and reacts. Then her torch finds the cat's eyes in the café corner, and the road sign in the square, as free transfer. Publish a preview and stop for Jonatan to play it before slice 2.
2. Slice 2: the road sign and car properly, then the kids' lanterns.
3. Slice 3: the pipe at the pump.
4. Slice 4: tie the experiments to the finale, with the square changed by what she did.
Before each slice, show Jonatan the plan in a few lines. Before building, list every object the player will see; no bare code shapes (`scan-shapes.py` before delivery).

## Checks per slice
- Routes 1-10 at 1366x768 and 1920x1080 still pass, or a route is updated on purpose with a note why.
- A new route per experiment: a player who guesses, one who takes every hint, one who wanders. None can save the idea without the deed.
- Screen check at both sizes, bubble check, frame rate within 5% of the last frozen build.
- A fresh-eyes critic plays the slice against this brief before the preview.
- Preview: `tools/preview-prep.mjs` then republish https://claude.ai/artifact/GrHLaNetEjNDX1iK8W3gai. Previews only, never the live Netlify site.

## Rules
- Quota only, never paid credits or extra usage. Check the plan limits before every heavy step and stop at 60% of the 5-hour window.
- At most two heavy helpers at once, each with a tool-call budget. TaskStop every one when stopping.
- No sound: every browser headless with `--mute-audio`, never a game page left open in the browser pane.
- Decisions that stand: 20 January only; no weather; no live AI model; ideas saved only by deeds; no new characters; Thor stays a cartoon; computers first (1366x768).
- New Hebrew lines are drafts under their own key, for Nitzan to review. Reuse v3's reviewed lines where they fit.
- Freeze a copy before you start (`C:\Dev\_rjukan-frozen11`). Write notes to `docs/square-hub_2026-12-01.md`.
