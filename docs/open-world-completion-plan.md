# Rjukan open world ("the GTA game"): completion plan

Written 2026-11-24 by the chat "Move · lipskyj account" on the new account, which builds this from here on (Jonatan: "the GTA building continues here, so I can continue in remote"). Quota only, never paid credits; check the plan limits before every heavy step (helper, long test run, fan-out). State of the game before this plan: `C:\Dev\rjukan-light\docs\open-world-plan.md` (slice 1, the day loop in the valley, round 4 with the 13 interactions), preview https://open-valley--spontaneous-daifuku-fac1fc.netlify.app/Rjukan/open/ , live v3 unchanged at https://spontaneous-daifuku-fac1fc.netlify.app/Rjukan/ .

## The pedagogy, in Jonatan's words (2026-11-24)
Learning means understanding, not frontal teaching, and it is **mostly incidental and comes from exploring**: the child wanders, tries things, notices, and picks the ideas up because the world answers what she tries, not because a card asks or explains. Exploring must pay (wandering turns up ideas), and the time pressure must not push her onto the fastest route. So: the world shows, cards are rare and come after the effect, the "why" is a reflection the child can open (journal, Thor at day end, a film on request), never a gate she must pass. The learning audit of 2026-11-24 judges the build by this.

Research behind it: `incidental-learning-research_2026-11-24.md` (same folder). Its rules for every interaction: the idea is the tool that lets her act (intrinsic integration); discovery is guided, never bare (the world answers at once, a hint ladder, finds on her way); one line names the idea after she has seen it; short films on request help transfer; the profile reads deeds, not quiz answers (stealth assessment); transfer is the evidence.

## Build order after slice 1 (from `ideas-evaluation_2026-11-24.md`, the evaluation of Jonatan's ideas inbox page)
Rule: one small light rule (`src/open/light.js`: one ray, the first thing hit, one bounce) that every tool and interaction reads; no interaction gets its own light maths or its own card again. The bag with keys 1-3 is the equipment wheel; torch and hand mirror are the two real tools, aimed freely, costing no minutes.
1. Rays visible while turning the big mirror, bet from the first send, the ridge at 20 minutes, the bag kept across days. Small.
2. The light rule plus free-aim torch and mirror, and a four-state sun chip. Medium (4-5 days).
3. The town answers her light: cat's eyes, the sign, a cat chasing the spot. Small to medium.
4. Two or three light jobs judged by light arriving: the torch set down plus the mirror round a corner. Medium.
5. After the win: the hand mirror works in the lit square, a second bounce (transfer). Small to medium.
6. Benches with a time-lapse of the shadow, two finds for explorers. Small to medium.
Refused for now: numeric light meter, camera, prism, binoculars, weather, phone, economy, counters, interiors, jumping and climbing, time layers, saboteurs, the ferry, first-person camera, a late-October day, new characters.

## What "complete" means
The open valley becomes the game a class can play without a teacher at the shoulder: every scene finishes, nothing is a placeholder, the texts are reviewed, it holds up on a Chromebook, and it beats live v3 in a blind A/B. Then, on Jonatan's yes, it goes live under the same link, with a versions list.

## Rounds (one build and one preview per round; checker after each, critic before any deploy)

### Round 5 (reordered by the learning audit of 2026-11-24, `learning-audit_2026-11-24.md`, page https://claude.ai/artifact/7QzSM8pFjQrqnb7n5tDFk6)
Verdict: partly. The day can be won with no idea held (a guess-first player won at 12:05); ideas 1 and 3 are drawn, never shown; the fastest route is the emptiest. Must fix first, in this order:
a. An idea is saved only when the world confirmed it under her own action (the edge watched, the spot run, the lamp switched, the flash landed), never from a card answer; the "why" cards become free reflection in the journal. The gate counts deeds.
b. Live two-ray drawing while aiming and in the flash: the sun ray into the mirror, the reflected ray out, the normal between them (`W.setBeam` exists). The angle rule becomes visible at every send.
c. The operator only hints; "the sun moves" is saved by watching the spot run (rows 21, 28, 32).
d. Exploring pays: the ridge costs 20 minutes, not 50; two more finds between the places (ideas met by wandering).
e. Transfer: a second target after the win (the cellar window, two bounces with the small mirror), which also starts the light-model round below.
Then the small items that were open before the audit:
1. Shadow tag becomes a played game at the cable-car top: the children run, Ingrid tags a child's shadow in the sun, no shadow in the shade (the question today, see round 4 #11).
2. The plumber's day-2 speech: a second line for a child who met him before (profile knows).
3. A warning before the 30-minute frost wipe when fewer than 35 minutes of ledge sun remain, with the choice to go for the scraper first.
4. The "shade" chip on the ledge: say "the mirrors above are in the sun" when they are.
5. After the win: a short walk down into the lit square with the villagers (today the day ends at the ledge).
6. Radar places reachable by keyboard (Tab and Enter) for a PC without a mouse.
7. Trips that eat an explorer's day: a "day plan" line on the day card at 9:00 (the hours of sun on the ledge), so the pressure is known, not discovered.

### Round 5b: the light model (from the research brief, Jonatan 2026-11-24: "learn from here too")
Source: `interaction-research_2026-11-23.md` in this folder (58 interactions from GTA VI and six other games, eight patterns, a ranked top 15, pitfalls). Its one big lesson: the world must answer a real light path, not a scripted sequence. The game today checks "spot within 60 m, turn only"; nothing can stand in the light, and there is no second way to light a target. So:
1. **One light rule everywhere**: a small ray model (sun or torch, mirrors as redirectors with equal angles, opaque blockers, receiving surfaces) computed when something moves or the clock changes, shown as light on surfaces (a ray overlay only as a labelled diagram aid). The same occlusion rule for crates, carts, people and the mountain. Direct sun and diffuse daylight are different: shade is visible, only the direct patch is gone.
2. **The fixed kit**: torch, hand mirror, folding white screen (today's small mirror and torch, plus the screen). Three big bag slots with number keys 1-3. The world holds tools: a docked torch keeps shining while she uses the mirror.
3. **The bench** (the grocery cellar, before the valley gets harder): steer the spot, switch the source off and on, slide a crate into the path and clear it, dock the torch and unfold the screen. The top 3 of the brief's top 15, each with the patch answering at once. A first success before any new variable (pitfall 7).
4. **Blockers in the valley**: the delivery cart on its routine crosses the beam at the square (move the cart, re-aim higher, or use a relay); the bumped stand moves the patch and shows the previous angle with undo.
5. **Two valid routes to one target**: one high mirror or a two-mirror relay round the obstruction; the folding screen probes where a relay breaks. Completion checks the incoming sunlight, never the order.
6. **Evidence that survives the day**: the journal keeps a time-stamped picture of a patch or a shadow with where and when; the next day starts from yesterday's evidence ("predict from a saved observation"). The frost becomes uncovered mirror area, so a half-cleared mirror gives a half patch.
7. **A hint ladder** replaces the direct hint: first an observation to make, then the object that matters, then one step, each only on request; a route marker is never the default.
8. **Nothing is punished with work**: dropped tools stay near, a mouse slip has undo, consequences reset at 15:00 only; the journal shows what changed, never a list of failures.
9. **The films as a resource, never a lesson** (Jonatan, 2026-11-24: learning means understanding, not frontal teaching; "we could offer the user the instructional videos we have in the online version"). The game's own films (the four act openers, the concept videos) are offered on request at the moment of a question, as the last step of the hint ladder or from the journal, and never gate a step; after a film the child still has to make the thing work in the valley. Vemork's drawn cards become the real films this way (replaces item 11 of round 6).
Build order (the brief's prototype plan): bench, then the bench's rule in the valley (the real shadow edge), then time and memory, then two routes, then one routine and one human response. Each a thin slice with a checker run.

### Round 6: no placeholders (assets, the no-bare-shapes rule)
8. Pictures for the torch, the scraper, the snow scooter (the plumber riding), as cut-outs through `codex-imagegen`; the square's sign, the cat's eyes and the kick-sled as GLB objects through `image-to-3d` (or cut-outs on billboards where the player never walks round them). Run `scan-shapes.py` before the round closes.
9. The cable-car top station that leans: fix the placement in `src/world.js`.
10. The world edge: a soft stop with Thor's line instead of a silent wall; trees and the square's props block her.
11. The films at Vemork: the game's real films (`reel`) instead of the prototype's drawn cards.

### Round 7: the look pass (`3d-build-loop`)
12. The far walls up close: slope texture, forest, heliostats seen from below. Photo targets from GPT, a 4-view critic, a blind A/B against the round-6 build, fps on the low tier checked every round against live v3.
13. Seasons: Jonatan's decision (today the valley is always winter while the clock reaches June). Default if he does not decide: keep winter, the day is 20 January anyway.

### Round 8: words and people
14. The Hebrew drafts (about 260 lines `open.day.*`, 104 from round 4) go to Nitzan in one sheet with the source mark of each line; her changes are applied by the fixer helper. Until then the game runs with `&drafts=1` showing them underlined.
15. Jonatan's three open questions, answered by play, not by discussion: is the time pressure right, is the bag choice interesting, does the repeated day feel like learning. The checker plays the three routes; a fresh critic plays as an 11-year-old.

### Round 9: gauntlet and go-live
16. `qa-gauntlet`: the written pass/fail list on the final build at 1366x768 and 1920x1080, headless and muted, plus a real Chromebook check if one is reachable (NOT VERIFIED otherwise). The transfer test from the brief is the bar: give Ingrid a new blocker and a new target and see whether a fresh player (the critic as an 11-year-old) produces and explains a working light path.
17. `gauntlet-loop`: blind A/B against live v3; loop until the open valley wins.
18. On Jonatan's yes only: `tools/deploy-prep.mjs`, deploy under the live link with `/v04/`-style versions and a versions list at the root, `tools/mark-live.mjs`. Never `--prod` before the yes.

## Needs on the new PC before round 5 can run
- Node 24 (portable zip into `%USERPROFILE%\AMIT-Tools\node`, no admin), `npm install` in `C:\Dev\rjukan-light`, Playwright's Chromium for the headless checks. Jonatan approves the downloads in chat.
- The code copy from the Drive into `C:\Dev\rjukan-light` (running 2026-11-24).
- For deploys: `netlify login` (mopamit24), which needs Jonatan in a browser once; previews can wait for it.
- For new pictures: Codex CLI signed in with ChatGPT (`codex login`), needs Jonatan once.

## Decision for Jonatan (2026-11-24)
The brief recommends starting from one bench, one outdoor mirror and one reacting villager and expanding only after children can predict and repair. The game has already expanded (13 interactions). Two ways:
- **A (recommended): add the light model under what exists.** The bench in the cellar, blockers and the relay in the valley, the evidence journal and the hint ladder; round 4's interactions stay and start using the same rule. Keeps everything built; the risk is two rules living side by side until the old aim check is replaced.
- **B: rebuild the day around the bench** as the brief's five steps, re-adding round 4's interactions one by one. Cleaner model; loses weeks of built work and the won A/B.

## Decisions taken so far that bind the build
- Free walking, not map travel (2026-11-22). Preview first, live only on his yes (2026-11-22). Computers only, 1366x768 first, no phone target (2026-11-23). Quota only (standing rule). The linear game stays untouched until the open one wins.

## The handoff folder (Jonatan, 2026-11-24): what arrived and what we do with it
Drive folder "Rjukan Learning Game – Claude Handoff" (https://drive.google.com/drive/folders/1ufJ8B7jUE_foNN2cdqq5em_3T9QKCYBN), copied to `C:\Dev\rjukan-light\assets-in\handoff-2026-11-24\`; the proposal and the workbook as text in `C:\Dev\rjukan-light\docs\handoff\`. Re-check the folder at the start of every step: he keeps adding.

| Arrived | Verdict | Use |
|---|---|---|
| Ingrid turnaround (8 sides) and field-experiment poses, transparent | Best find | Ingrid's billboard: 8 directions, and a pose per tool (mirror, lantern, journal, bag). Cut-outs in `public/img/open/ingrid2/`. New identity (red coat, cream hat, braids) replaces the open world's old girl. |
| Movement and snow-adventure pose sheets | Backgrounds may be opaque | Reference only unless they cut cleanly. |
| Screenshot + photo pairs (square, mirrors, power plant) and three valley mood photos | The photo targets of the look loop, already made | Round 7 starts now, in parallel (`qa/r7/`). |
| Portraits: grandfather, cafe owner, maintenance worker | Good identities | Villager cut-outs once the backgrounds are removed. |
| Asset pack: 40 prop GLBs | Flat low-poly prototypes with correct pivots and mirror faces | Use for the things she handles (torch, hand mirror, crate, board, clamp, cart, valley model); not for buildings, terrain or trees unless they beat today's. |
| Asset pack: 4 rigged characters | Prototype blocks | Not used: his photo cut-outs look better and match the game. |
| 32 icons, 4 panel bases | Clean | Bag wheel (keys 1-3), sun chip, journal. |
| 14 synthesized sounds | Prototype cues | Add behind a mute button in a later slice. |
| he.json (102 strings), workbook dialogue (27 nodes) | Hebrew drafts | Reuse where a line fits; all go to Nitzan with the rest. |
| Proposal v1.0 (six stations, festival) and workbook | A second design | See below. |

### The proposal against what is built
The asset pack's design notes follow the interaction research and the game we have (a 9:00-15:00 day, torch / hand mirror / white screen, the journal survives the day). The proposal is a different frame: a festival, six stations, no countdown, plus solar charging and coloured stage lights.
Taken now, because they serve "understanding by exploring" and are cheap on top of the light rule:
1. A target counts only when real light rests on it for about 2 seconds, never a crossing ray; "lit once" is stored apart from "lit now".
2. Deeds work before anyone asks for them (the glove found first; a target lit before the request becomes a reaction).
3. Up to three suggestions, never an order; the journal keeps every place found.
4. The glove and the reflective tag with Grandfather (a lamp makes light, things return it differently) goes into "the town answers her light".
5. The workshop repair (a board blocks the lamp) and the cafe display (same tool, new geometry) are the two light jobs; the cafe is the transfer.
6. The tabletop valley model, to predict before the big mirror (the pack has the model).
7. Help is logged as alone / hinted / shown; every level can finish the story.
8. The ending starts when she chooses, after the square was lit.
Kept from the built game unless Jonatan says otherwise: the day with the moving sun (it is how "the sun moves, the mirror must follow" is met), made kinder (time moves only on travel and committed actions, pauses in the journal and while she handles a tool, the bag and journal survive).
Later, after the valley game wins its A/B: the solar terrace (a new idea, energy, with a battery to manage) and the coloured festival stage (a new idea, colour, with its own model). Each is a second unit of content, not a fix.
Open for Jonatan: keep the day clock (kinder), or drop the clock as the proposal does.

### Objects: three sources, decided by Jonatan 2026-11-24
"If the 3D objects are not the quality we want, don't use them." The asset pack's GLB models are NOT used (flat low-poly). Its icons, sounds and Hebrew strings stay usable.
1. **Free library first**: Poly Haven CC0 models, fetched and packed into `public/models/lib/` (manifest and licences there; packer in `%USERPROFILE%\AMIT-Tools\gltf-tools`).
2. **GPT pictures on request**: write the need into `ASSET-REQUESTS.md` in the Drive handoff folder (newest batch on top, short IDs, exact file names); GPT saves into `generated/` there and marks `DONE:`. Batch 1 (R01-R20) sent 2026-11-24: trees, the sun mirror, hand mirror, screen, cat, glove and reflector, Ingrid walking, cart, sled, cabin, villagers' other sides and faces, building sides, snow, slope and sky surfaces, workshop bench, cafe corner.
3. **Picture to 3D** (`image-to-3d`) only for an object she walks round that neither source covers: on this PC it still needs Python and the Hugging Face token, and gives about one object a day.
