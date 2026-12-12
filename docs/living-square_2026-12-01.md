# The living square slice: what was built (2026-12-01)

**STOPPED 2026-12-01 ~10:03 on Jonatan's decision ("i dont need the square, i need hands on experimentation as in v3"). Not published.
The code stays behind its flag, off. Next direction: `docs/v3-vs-open-valley_2026-12-01.md`. The flag-off route check was not finished.**

Brief: `docs/living-square-brief_2026-12-01.md` (Jonatan: "Living square first"). Snapshot before: `C:\Dev\_rjukan-frozen10` (src as it was,
node_modules linked). Check copy: `C:\Dev\_rjukan-sqcheck` (frozen10 + only this slice's files, public copied in, built, routes in `qa/check12`).

## How to open it
`?open=1&square=1` on the game page. Optional: `&seed=N` (a morning), `&paused=1`, `&speed=4`, `&t=700` (jump to 11:40).
Watch-only: the open valley starts as usual but with no intro and no arrivals, and it never writes the child's saves or the mute choice
(`src/life/flag.js`). No sound (muted, not saved).

## Files (all new except four lines in index.js)
- `src/data/life.json`: the data. `RUT_` routines (six villagers: when they are out, door, tasks with times and places, traits), the big
  light's plan (`RUT_LIGHT`: which mirrors, offsets, aims, how many moves), the cat (`RUT_CAT`) and Ingrid's visit (`RUT_INGRID`); `FAC_`
  needs (warmth, task, company, curiosity: how each rises and falls per game minute, the panel's words); `REA_` reactions by tag
  (light arrives / noticed / gone, dazzled, the cat at play) and one perception (`REA_SEES_LIGHT`: coming out and seeing the light).
- `src/life/lifedata.js`: `validateLife()` in the style of `validateData()`: names the list, row and id; the square refuses to start on one.
- `src/life/brain.js`: pure minds. Seeded stream (mulberry32), `planDay(seed)`, utility scores (need x trait/50 x context + a keep bonus;
  an action with nothing on offer is never drawn), softmax with the randomness knob, needs by the minute, the cat's state machine
  (curl, prowl, bask, chase: four states, a short hold so a spot that slips under someone does not make it flicker).
- `src/life/square.js` + `square.css`: the glue. Fixed steps of 15 game seconds; 1x = half a game minute per second (4 hours in 8
  minutes), 4x, 10x; scrub 9:00-13:00 (back = replay from 9:00 with his own changes, logged with their minute). Camera over the square
  (drag turns, wheel zooms, click someone to follow). Panel (AMIT navy, green, cyan; the light's warm yellow): each one's line, why, and
  the four utility shares; the cat; Ingrid; "intervene" (aim the big light at five places, no light, back to plan; Ingrid out now; aim
  her small mirror by a click; randomness); "what happened" in words. Tags over heads, kept apart.
- `src/open/index.js`: `squareMode()` (flag + save guard), no intro and no arrivals when on, `startSquare(G, api)` at the end. A static
  import, so the game stays one bundle (a dynamic import split it in two).
- `test/life.test.mjs` (9 tests), `qa/square/seeds.mjs` (the flag-on checks), `qa/square/shot.mjs` (frames).

## How it listens (the light rule is unchanged)
- `light.at(p)` for each villager every step (their own cut-out and the carter's real-time cart left out of the answer, so a seed stays a
  seed): in light or shade, and which mirror. Warmth need rises in the shade and falls in the light.
- `light.patches()`: where people go to warm up (each to its own slot of the nearest patch; light-bothered people stay at the edge), what
  the cat basks in, and Ingrid's small mirror's spot (the cat chases it; curious villagers come to look).
- `bus.onTag`: `ETQ_REFLECTIVE` + EVT_SPOT_MOVED (the big light lands on / leaves the square), `ETQ_BOTHERED_BY_LIGHT` + EVT_DAZZLED (the
  square calls `lightEvents.dazzled()` when a big patch reaches the neighbour or the operator; the bus answers with the reaction),
  `ETQ_MOBILE` + EVT_CREATURE_STATE (the cat starts a chase: those near come to watch).
- Ingrid's small mirror: the same reading as tools.js (the light that reaches her hand: sun, or a big mirror's patch she stands in; one
  bounce by `light.bounce`, `light.cast` 6 units), sets `light.spots.hand`, and tells the light watcher (`onTools`) like her tools do.
  In the shade she sends nothing (said in the panel); when the big light moves away she walks into it.
- The big light: the plan turns the three mirrors on one by one once the ledge is lit (11:25 on 20 January) and moves the aim once or
  twice; `W.aimAt` + `W.setSun`, the world draws and publishes as always.

## Checks
- Flag on, `qa/square/seeds.mjs` with 12 seeds (20 21 3 7 42 99 123 500 1 2 8 77): every morning runs 9:00-13:00 with no page errors;
  every villager acts in 3 to 6 ways; the cat basks and chases on every seed; 12 different mornings; the same seed twice and a scrub back
  to 10:30 give the same morning.
- Flag off: routes in `C:\Dev\_rjukan-sqcheck\qa\check12` (see the report).

## Debts and notes
- The carter keeps his own real-time route (finds.js): he crosses the square at his own pace, not the time-lapse's; he is not one of the six.
- People move as the game's cut-outs do (a glide with a light step bob; Grandfather turns front, side or back); no walk loops exist for
  them yet. The cat uses its walk frames.
- Not in the main routes. Nothing here saves an idea; no live AI; the day stays 20 January with no weather.
