# Rjukan square hub, round 3: the dialogue engine and the interaction layers (brief, 2026-12-02)

## Jonatan's ask
"this Dialogue rules v3 (30 November): how characters choose what to say. // and more layers to improve interaction". Earlier: "we had a very complete document on the interactions, apply it". He did NOT mean the 23 November interaction research: use it only as background, not as the plan.

## Read first, then only what you need
1. Dialogue rules, in `G:\האחסון שלי\AMIT-Work\Projects\2026-Rjukan-Light\docs\`: `dialogue-rules-v3_planilla_2026-11-30.md` (the spec), `dialogue-rules-v2_utility_2026-11-30.md` (the hard filters, the acts), `dialogue-rules_bench-and-workshop_2026-11-30.md` (v1 lines, worked cases).
2. The layers: `rjukan-method-guide_2026-11-30.md` (same folder): characters (utility for people, a state machine for animals), world (tags, rules, events, emergence), experience (predict, feedback through characters, progression, the town that stays changed), process (debug panel, data sheet).
3. State of the hub: `docs/hub-round2_2026-12-01.md` (round 2 notes: the café talks `src/hub/talk.js`, `src/data/hub-talks.json`, the conversation grammar, Thor's intro, the today list, checks), `docs/square-hub-brief_2026-12-01.md`, the top of `docs/round6-brief.md`. Step 1 plumbing: `docs/step1-plumbing_2026-11-30.md` (light rule `src/open/light-core.js`, tags in `src/data/`, bus `src/open/bus.js`). Living-square minds, off behind `?square=1`: `src/life/`, `docs/living-square_2026-12-01.md`.
Preview now: version 12, https://claude.ai/artifact/GrHLaNetEjNDX1iK8W3gai

## What to build
1. **The dialogue engine from rules v3, two layers.**
   - Utility chooses the act: for teaching characters, stay silent, notice, scaffold, name or challenge; for villagers, what they do.
   - Then the first matching row in a lines table chooses the words.
   - The hard filters from v2 remove candidates first, so scoring can never break a teaching rule.
   - Teaching acts are deterministic (randomness 0); villagers get seeded randomness per day.
   - Every line carries its "why". Help is logged as alone, hinted or shown.
   - It reads the child's act and her stated belief from the conversation replies.
2. **The data as the authoring surface.** The tabs `Factors`, `Characters`, `Lines`, `Events`, `Filters` and `Scenarios` live as data files the game validates at start. Export them to a Claude Sheet only if that is quick; the game must not depend on it. The `Scenarios` tab is a test: each situation expects one act and one line.
3. **Events from the light rule** on the existing bus (rules v3 point 7 codes, mapped onto the step 1 bus names). Dialogue, the town, the journal and the teacher log subscribe; systems never call each other.
4. **Every encounter through the engine and the conversation grammar,** not only the café: Thor, Grandfather, the engineer and workshop, the bench, the ledge, the café. A character speaks; the children pick one of 2-3 sentences; 2-3 turns; plural address (decision 2026-12-01: keep the plural). No menu panels left.
5. **The other layers, where they make interaction better:**
   - villagers in and around the square react to what Ingrid actually changes, using the living-square minds;
   - the cat as a state machine;
   - the town stays changed after a deed;
   - prediction tracked per idea.
6. **A hidden debug panel:** current act, scores, chosen line and its why, plus the "lines that changed" view (rules v3 point 8).
7. **Later, unless time allows:** houses with one clear 3D design (round 2 part c, not started).

## Order: thin slices, a preview Jonatan plays after each
(a) The engine plus data plus scenario tests, applied to the café and Thor's intro (already in the grammar), with the debug panel.
(b) Grandfather, the workshop and the bench.
(c) The ledge and the rest; villagers react.
Before (a), tell Jonatan the plan in a few lines.

## Checks and rules
- The round 2 players (`qa/hub/round2.mjs`) and routes 1-10 at 1366 and 1920, plus the scenario tests.
- Frame rate within 5%; a fresh critic before each preview.
- Quota only, never paid credits; stop at 60% of the 5-hour window. A fix list of 3 or more items goes to `fixer`. Never a bare general-purpose helper. Kill leftover node or Chrome.
- Headless with `--mute-audio`; previews only. Past 300k tokens, write the notes and hand over.
- Standing decisions: 20 January, no weather, no live AI model, ideas saved only by deeds, no new characters, Thor a cartoon, plural address.
- Notes go to `docs/hub-round3_2026-12-02.md`.
