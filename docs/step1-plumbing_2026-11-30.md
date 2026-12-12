# New round, step 1: the plumbing (2026-11-30)

Brief: Drive `next-round-brief_2026-11-30.md`, step 1. Method: `rjukan-method-guide_2026-11-30.md`. Pattern copied (not merged) from the
playground kit v2: the light contract, the bus with change-only flags, tag rules, the tests. No visible change intended.
Snapshot before: `_pre-r9a/`. Frozen build: `C:\Dev\_rjukan-frozen7` (checks in `qa/check7`).

## What was built, and where
- **One light rule.** `src/open/light-core.js` = the physics: the sun for 20 January at 59.88 N (`sunAt(hour)` computed once per
  hour value; another date only through `sunAngles(doy, ...)`, used by the season dial and the linear game), the line-to-the-sun test
  (`sunlit`, was `world.js isLit`), the one reflection formula (`bounce`), a mirror's normal (`mirrorNormal`), the aim normal
  (`aimNormal`), the big mirrors' long throw (`longThrow`). `src/open/light.js` = the scene rule (houses, people, tools, rooms, the
  bench model), now reading the core. `world.js` only draws what the rule answers (`updateMirror` calls `longThrow`; `aimAt` calls
  `aimNormal`). Every caller (clock, day, more, finds, parts, r7c glint, index api) goes through these; `isLit` no longer exists.
- **Tags on objects, in data.** `src/data/objects.json` (30 OBJ_ rows with the game's own id), `src/data/tags.json` (9 ETQ_ rules).
  The light rule stops a ray at a thing only when one of its tags has `blocks: true` (ETQ_OPAQUE, ETQ_REFLECTIVE): the houses, the
  bench, the cart, the villagers come from the tags, never from names. A thing with no row keeps blocking and is named once in the console.
- **Events between systems.** `src/open/bus.js` (bus + change-only flags, from the kit), `src/open/lightevents.js` (the light watcher).
  Events (`src/data/events.json`, 15 EVT_ codes) carry `cause` (player / shown / clock / world) and `evidence` (one of the five ideas).
  Firing now: EVT_SUN_MOVED (every 5 game minutes), EVT_MIRROR_LIT / SHADED, EVT_SPOT_MOVED (big mirrors and her small mirror: when the
  landing thing changes), EVT_LIGHT_ON / OFF_TARGET (places by the big mirrors; her tools' targets), EVT_LIGHT_HELD, EVT_BEAM_BLOCKED /
  CLEAR (the cart), EVT_DAZZLED (operator, neighbour), EVT_CREATURE_STATE (the cat), EVT_NEW_DAY. Defined for later: ice, villager choice.
- **For listeners (the living-world goal).** `light.at(p)` → `{ kind: sun|mirror|torch|shade, source: OBJ id, cause }`;
  `light.patches()` → every lit patch now with its source and cause; `bus.onTag(ETQ_..., fn)` hears events about things with a tag.
  The cat (`town.js`) already reads `patches()` instead of the raw spot.
- **Data checked at start.** `src/open/lightdata.js`: `validateData()` (every tag, idea, number referenced exists; ids follow the
  guide's prefixes; the error names file and row) stops the start; `checkGame()` after the systems are built names any row whose game
  id the game does not have (console error, so the checker catches it).
- **No idea is saved by an event.** `gain()` and the deed logic in `day.js` are untouched; nothing listens to the bus to save.
- **Developer log.** `?devlog=1` shows the last 14 events in a corner; `RJ.open.day.bus.log` holds the last 400.

## Numbers moved to data (same values)
`src/data/light.json`: latitude 59.88, the day (doy 20), the line-to-the-sun march (700 units, sky at 260, step 1.5), the long throw
(start 1, step 0.5, max 1200, lit test step 2), short rays (0.02 step, far above 40 units = 0.5 step), sun-on reach (6 units, start
0.03), torch (cone 0.12, reach 3), the big mirror's patch (radius 1.5, height 1, blocker reach 3). Not moved yet (later steps): the
call sites' own check resolutions (isLit steps .3/.5/1 in the checks), drawing numbers, people and cart sizes.

## Checks
- `qa/step1/probe.mjs` old vs new build: sun window, 175 place/time checks, 135 mirror landings, 280 sun-line tests all identical;
  30 s idle = 0 events; a probe (landAt) = 0 events; a day of clock = 72 sun news, mirrors lit 3 / shaded 3, square lit 1, no duplicates;
  `at()` on the lit square says OBJ_MIRROR_2. No console errors.
- `node --import ./test/json-hook.mjs --test test/step1.test.mjs`: 13 tests (data errors named by row, tags decide blocking, change-only,
  cause and evidence, show-me never 'player', probes silent, listeners by tag, and a grep that no second sun / march / bounce exists).
- Routes 1-10 at 1366 and 1920 pass with last round's counts (58, 57, 22, 67, 37, 21, 20, 50, 53, 65), no console errors; linear 4/4; hint-taker wins day 1 at 13:55; guess and wander cannot win; screen check clean; bubble clean at 1920, at 1366 the known intermittent name tag failed once and passed on rerun (C:/Dev/_rjukan-frozen7/qa/check7).
- Frame rate vs frozen6: 60/60 in town, valley, ridge, lit square (check7/fps.txt).
- No visible change: the same five views, old build twice and new once (qa/step1/same-look.mjs, pictures in qa/step1/look). A blind critic picked an odd one out only among the first old run (trees still loading), never the new build, and saw no difference in beams, patches, shadows, sun, mirrors or sky.
- Preview https://claude.ai/artifact/GrHLaNetEjNDX1iK8W3gai version 7 (only the page and assets/main-DD60GiMI.js changed; smoke-tested locally in the Artifact wrapper).

## Debts and notes
- The linear game (parts 1-4) still runs on 1 December (doy 335) and the old month clock in `clock.js` still offers other days:
  left as they were (a visible change); question for Jonatan.
- The cat is not tagged ETQ_OPAQUE (the rule never counted it); give it the tag when the toys arrive in step 3, with a check.
- Reflectance values (mirror 0.9, tag 0.6, sign 0.5) are data only; nothing reads them yet (step 3, the ice and the neighbour).
- Rooms and the bench model use `makeRoomLight` in the same file with the same formula (one rule, two scenes).
