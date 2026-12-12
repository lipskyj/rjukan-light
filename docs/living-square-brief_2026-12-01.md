# Brief: the living square slice (Jonatan, 2026-12-01: "Living square first")

## Goal
Jonatan wants to WATCH the square come alive. It is 20 January, 9:00 to 13:00. The town square starts in shadow, then the mirrors'
light arrives. Six existing villagers and the cat go about their morning on their own and react to the light: where it falls, where
it is taken away, and the hand-mirror spot. No two days are alike. He watches from above in a preview build. It is NOT in the main
game routes until he says yes.

## Who and what (all of it exists already: no new characters)
- Villagers: grandfather, the baker, the kids, the plumber, the neighbour, the operator/carter. Their pictures and positions are in
  `src/open/people.js`, `src/open/town.js` and `src/data/objects.json`.
- The cat lives in `src/open/town.js` (today it chases the hand-mirror spot). It moves onto `light.at`.

## How (from Jonatan's living-world goal and the systemic pattern)
- Read first:
  - `docs/step1-plumbing_2026-11-30.md` (the listener hooks);
  - the skill `learning-game-factory`, file `references/systemic-lab-game.md` (utility-AI people, state-machine animals, rules on
    tags, event bus, a lab panel).
- Listen through step 1's hooks only:
  - `light.at(p)` returns `{ kind: sun|mirror|torch|shade, source, cause }`;
  - `light.patches()`;
  - `bus.onTag(ETQ_..., fn)`.
  Subscribe by tag, never by name. Do not change the light rule (`light-core.js`, `light.js`, `src/data/light.json`).
- People use utility scoring (warmth, task, company, curiosity). The cat is a state machine with fewer than 5 states.
- Routines, needs and reactions go in data:
  - `RUT_` (routines), `FAC_` (needs and factors) and `REA_` (reactions), in a new file under `src/data/`;
  - the file is checked at start, in the same style as `validateData()`;
  - each day is seeded: the same seed gives the same day.
- Watchable from above:
  - a camera over the square;
  - a time control (play, faster, scrub 9:00-13:00);
  - a small panel that says what each person is doing and why ("warming in the light", "going to the café"), readable at 1366x768.
- Put the new code in new files (e.g. `src/life/*`), behind a flag (e.g. `?square=1`), so the routes stay untouched.

## Look
- Reuse the existing cut-out people and their walk frames at true size (Ingrid 1.45 m, doors 2.1 m). No bare code shapes.
- The panel uses AMIT colours (navy #17365e, green #b0bc22, cyan #00aeef).
- Motion serves meaning (GSAP is in the project).

## Rules for this chat
- **Money:** quota only, no paid credits.
  - Read `get_usage` before every helper or long step.
  - At most two heavy helpers at once.
  - Stop starting things at 60% of the 5-hour window; stop everything before 80%.
  - Prefer scripts over helpers.
- **No sound on Jonatan's screen:** run headless with `--mute-audio`; never leave a game page open in the browser pane.
- **Computers only:** 1366x768 first, then 1920x1080. Never phone sizes.
- **Fixed decisions:**
  - the day stays 20 January, no weather;
  - no live AI model in play;
  - no new characters;
  - teachers stay predictable;
  - ideas are saved only by deeds;
  - Thor stays the cartoon troll in a storybook frame.
- **Shared folder, no git.**
  - The walking chat ("Rjukan · walking fixes", local_601c387a-f0b2-475b-a5c4-070c630235b5) is finishing a small list in
    walkfix.js, world.js and places: the top station's rock, a pale blob in the square view, one tree.
  - Do not edit its files. If you must hook into `people.js` or `town.js`, keep it to a few lines and tell that chat what you touched.
- **Snapshot before you start:** copy the project to `C:\Dev\_rjukan-frozen10`, with node_modules linked the way frozen9 does it.
- **Checks with the flag off:** the route checker must still pass.
  - See `C:\Dev\_rjukan-frozen9\qa\check11\run.sh`.
  - Run ONE browser at a time.
  - Copy `public` in before building inside a frozen copy.
- **Checks with the flag on:**
  - a seeded day runs 9:00-13:00 with no page errors;
  - every villager acts in at least 3 different ways;
  - the cat reacts to the hand-mirror and to the big light;
  - two seeds give two different mornings.
- **Preview:** https://claude.ai/artifact/GrHLaNetEjNDX1iK8W3gai (now version 9).
  - Publish only changed files, with the flag in the link Jonatan opens.
  - Before publishing, run one fresh-eyes critic (helper `critic`) against the goal above, on a short screen recording or a strip
    of frames.
  - One review round per chat.
- **Report** to the session that started you. Put the preview link and how to open the square first.
