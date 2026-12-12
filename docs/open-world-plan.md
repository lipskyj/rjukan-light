# Rjukan open world: port plan (2026-11-22)

Goal: turn "השמש של ריוקן" from a 65-step journey into a valley the kid roams, where the world answers what she tries and Thor reacts to how she plays. Same physics, same texts, same look. Prototype that proved the loop: https://claude.ai/artifact/9XbNdhTnjrsbgU4ww27TER (and `docs/open-proto.html`).

Quota only, no paid credits, check the plan limits before heavy steps.

## What stays as it is

| Piece | File | Reused for |
|---|---|---|
| Terrain, real sun (`sunAngles`, `setSun(day,hour)`), `isLit`, `rayTerrain`, mirrors (`aimAt`, `mirrorNormal`) | `src/world.js` | the living world: shadow, lit square, mirror ray |
| Steps as data (65+ ids, types say/ask/task/sheet/idea/film/because/stamp) | `content/rjukan.content.json`, `src/content.js` | the encounter pool; ids unchanged so Nitzan's storyboard editor keeps working |
| Dialogue and tools (`say`, `ask`, `task`, `sheet`, `idea`, `because`, `film`, `tools`) | `src/ui.js` | every encounter plays through these |
| Camera moves (`cam.orbit`), pins layer (`pinLayer`) | `src/cam.js`, `src/parts.js` | pins become walkable signposts; the camera flies to the place |
| Parts, journal, stamps, certificate, teacher view, save | `src/main.js` | parts become acts; everything after an act opens stays |
| Headless play (`tools/play.mjs`), build and deploy chain | `tools/` | QA per slice |

The linear game stays the default until the open one wins. The open mode runs behind `?open=1`, then gets its own version folder under the same link.

## Five slices, each playable on its own

### 1. World clock, free walking and places (Jonatan 2026-11-22: free walking, as in the 3D prototype)
- New `src/open/state.js`: `{ day, hour, at, ideas:[], done:{}, visited:[], measured, guessed, clockMoves, act }`, saved under `rjukan-open-v1`.
- The month slider from part 2 plus an hour slider become a permanent clock tool (bottom bar). Every move calls `W.setSun(doy, hour)` and counts `clockMoves`.
- Free walking, GTA style, as in `docs/open-proto-3d.html`: Ingrid is a character in the valley (a billboard or a simple rig) moved by a joystick on touch and WASD or arrows on a PC, relative to a third-person camera behind her that a drag rotates. She follows the terrain `H(x,z)`. The old `cam.orbit` moves stay only for scenes.
- Radar: a round minimap bottom-right from the heightmap, blips for the places (yellow open, white done, green here), Ingrid as an arrow; a tap on a blip sets a waypoint and she walks there on her own.
- Mission markers: a glowing column and ring at each of the seven places (home, square, ridge, Vemork, mirror station, Krossobanen top, school); walking into one calls `arrive(place)`. A scene fires only there.
- While aiming the mirror the camera pulls up behind it so the beam is seen landing in the square.
- Done when: the kid can walk anywhere in any order with the clock live, on phone and PC, and the fps on a Chromebook-class machine is on par with live v3; nothing else plays yet.

### 2. Encounter pool and director
- New block in the content json: `encounters: [{ id, place, hours:[from,to], needs:[ideas], gives:[ideas], once:true, steps:[existing step ids] | script:'name' }]`.
- New `src/open/director.js`: on `arrive(place)` filter by place, hour window, `needs` met, not played; pick the one that gives the most missing ideas; play its steps through the existing play functions (the `playAdded` switch in `parts.js`, lifted into `src/open/play.js`).
- Activities that are code, not data (the lamp sort, the one-degree angle, the three mirrors, the prism) become named scripts in `src/open/scripts.js`, cut out of `parts.js` as they are.
- Villager routines: `people.js` places the plumber, the children and Ingrid's mother by hour; an encounter can require a person present.
- Done when: the prototype's path plays inside the 3D valley with the real texts.

### 3. Acts and gates
- Acts replace parts: 1 no sun, 2 the idea, 3 the mirrors, 4 the prism. An act opens on ideas, not on order: act 2 needs `low-sun` and `mountain-blocks`; act 3 needs `mirror-idea`; act 4 needs `reflection-law`.
- The mirror station is covered until act 3. Films (`reel`) open an act. Stamp, journal line and medal close it, as today.
- Rule from GTA players: a scene fires only where the kid walks in, under a minute, never takes the controls for long.
- Done when: the four stamps and the certificate come out of the open play.

### 4. Learner profile
- `rec('pred', …)` already records predictions. Add: measured (clock moved between the question and the answer) vs guessed, places visited, retries.
- Thor's text picks by profile: the content gains `hintSmall` / `hintBig` per task and a `thorLine` per stamp. A guesser gets the explicit hint; a measurer gets the smaller one and the bonus challenges (light the school at 11:00, aim three mirrors).
- The profile is never shown as a score to the kid. The teacher view shows it.

### 5. Never stuck, save, QA
- Idle 45 s with no card open: Thor appears at the kid's place with the smallest hint toward the next missing idea.
- `?from=<step id>` keeps working for the editor; `?open=1&at=<place>` opens the open mode at a place.
- `tools/play.mjs` gets an open-mode path (the prototype's check script is the model: locked mirror first, peak, month check, Vemork, mirror, aim, bonus). Chromebook fps checked against live v3.
- Delivery through `qa-gauntlet` and `gauntlet-loop`: blind A/B against live v3 with 11-year-olds in mind; deploy only when open wins.

## Step map (existing ids to places)

| Place | Steps |
|---|---|
| Home | p1.prologue, p1.no-sun, p1.welcome, p4.ingrid-hello |
| Square, evening (hour 16+) | p1.find … p1.sort-result (the lamps activity), p1.common |
| Square, day | p2.in-sun, p3.light-in-square |
| Ridge / peak | p2.side-view, p2.shadow-predict, p2.months, p2.shadow-seen, p2.when-back, p2.find-month, p2.month-found |
| Vemork | p1.vemork, p1.idea, p3.eyde, p3.mirror-intro |
| Krossobanen | p2.kross, p2.ride, p2.ride-again, p2.real-rjukan |
| Mirror station | p3.degree-predict … p3.angle-seen (aim, hour, computer, three mirrors) |
| School or home, lit hour | p4.prism-predict … p4.idea-white |
| Act openers | p1.opener, p2.opener, p3.opener, p4.opener (films) |

## Risks
- Part code is tightly sequenced (`around(id, …)` wrappers, shared `ANS`). Cut activities out one at a time, each with a play.mjs check.
- Free walking with a free camera costs fps on Chromebooks: keep the existing autoQuality tier switch, cap pixel ratio, test with the headless player at the low tier against live v3 every round.
- Texts stay word for word; new lines (Thor's profile lines, locked-mirror line) go in the content json and to Nitzan for review.

## Decisions for Jonatan (prototype defaults in brackets)
1. Open from minute one, or a 10-minute linear opener first? [open at once, after the prologue film]
0. Free walking with joystick and radar, or one saved camera per place? DECIDED 2026-11-22: free walking.
2. The profile: hidden from the kid, teacher only? [hidden]
3. Keep the four stamps and the certificate as acts? [yes]

## Who builds
Build from this plan in a fresh chat on Opus (Jonatan's routing table), one slice per round, checker helper runs play.mjs after each slice, critic helper before any deploy.

## 3D prototype (2026-11-22, later the same day)
`docs/open-proto-3d.html` is the same loop in Three.js with the GTA references Jonatan asked for: third-person camera behind Ingrid, joystick plus drag on the phone, WASD on a PC, a radar minimap where a tap sets a waypoint, glowing mission markers at the places, villagers walking their hourly routines, the real sun casting the ridge's shadow, and a mirror with tilt and yaw whose beam is visible. Artifact: https://claude.ai/artifact/6xJwghSNC2JD9gaU8hbFDi. Headless check: 61 fps on the PC, no errors, square sunlit April to August only, the win at tilt about -10 degrees in January noon, bonus school at 11:00. Look is stylised low-poly on purpose; not the delivered look.

## Slice 1: built 2026-11-22 (behind `?open=1`, not deployed)

Open it: `?open=1` (add `&fresh=1` to start again, `&intro=0` to skip the flight in). Without `?open=1` the linear game runs as before.

| Piece | File |
|---|---|
| Save `rjukan-open-v1` (the planned fields + `pos`) | `src/open/state.js` |
| The seven places, the house boxes Ingrid cannot walk through, town pace vs valley pace | `src/open/places.js` |
| Ingrid (three cut-out views), joystick, WASD / arrows, drag camera, tap on the snow | `src/open/walk.js` |
| The way round the houses when she walks by herself (A* on 5 m cells) | `src/open/path.js` |
| Light columns and rings at the places, the waypoint ring | `src/open/markers.js` |
| Round radar that turns with the camera; far places stick to the rim; tap = waypoint | `src/open/radar.js` |
| Clock: 24 half-month stops and the hour 8 to 16, `W.setSun` on every move, `clockMoves` | `src/open/clock.js` |
| Wiring, HUD, `arrive(place)` and `onArrive(fn)` for slice 2 | `src/open/index.js`, `src/open/open.css` |
| Texts (`open.*`, 23 keys: place names, months, the two chips, the how-to lines) | `content/rjukan.content.json` → `ui` |
| Checks | `OPEN=1 node tools/play.mjs [w h]` (→ `tools/play-open.mjs`; `TOUCH=1` = a touch screen at any size), `tools/fps-open.mjs`, `tools/open-ab.mjs`, `tools/open-prof.mjs`, `tools/open-probe.mjs`, `tools/open-look.mjs` |

Changes outside `src/open/`: two lines in `src/main.js` (the import and the `?open=1` start), one in `src/world.js` (`houseAt` also keeps each house's turn and depth), one in `tools/play.mjs` (the `OPEN=1` path). Step ids and step texts are untouched.

Choices made while building (each is easy to change):
- **Places stand at things the valley already has.** Home = the candle-window house, school = the ochre house on the square's east edge (the game has no school building), ridge = a spot on the south crest, 420 m west of the square's line, that really stands in the sun through a December day (straight above the square the crest is shaded by the ground behind it and by Gaustatoppen; found with `tools/open-probe.mjs`), Vemork = in front of the hall, mirrors = 40 m in front of them on the slope, facing them, Krossobanen = the top station.
- **Town pace and valley pace.** In the town she walks at game pace with the camera about 10 m behind. Out in the valley she moves up to six times faster, the camera pulls back to about 70 m and she is drawn up to 4.4 times bigger, with a blue ring under her (otherwise the longest trip, cable-car top to the ridge, takes minutes; now every trip is under 45 s). Near a far place it eases most of the way back. When she walks by herself she goes 30% faster than by hand.
- **The camera rides the ground.** On the steep walls it looks along the slope (up to the sky, or down over the town) instead of into the snow.
- **On arrival the camera turns** to what is worth seeing: the house, the hall, the station; from the mirrors and the ridge, the town below.
- **Names float over the columns** and each radar blip has its own small picture (house, ring, flag, peaks, bolt, mirror, cabin).
- **The clock has all twelve months** in half-month stops (part 2's slider has September to April), so the summer sun on the square can be found too.

Fresh-eyes review (critic helper, 2026-11-22): works, no blocker. Fixed from its list: she walked under the river bridges (now on the deck); the ridge place was never in the sun in December; the first month move froze the page for over a second (the world compiled its sky reflections late: now done while the valley comes up); she was a speck in the valley; a held key stuck after Alt+Shift; identical radar dots; the evening moon hung in the noon sky; a damaged save broke the mode; the wheel could zoom her out of the picture; "ומורק" alone read as "and Morek".

Checked on the final build (2026-11-22): the open path passes 37 of 37 checks at 1366x768, 36 of 36 on a touch phone upright, and on a touch phone on its side, with no console errors; every radar walk takes 2 to 26 s. The whole linear journey still reaches the end (4/4 parts, certificate). Frame rate equals the linear game in the same views on the low tier (56/60/60 against 52/60/60 fps, headless on this PC); the open mode's script costs under 0.35 ms per frame per piece. Not verified on a real Chromebook.

Open for the next slices:
- **The valley is always winter.** The clock reaches June, the sun is right, but the snow stays. Seasons are a look decision for Jonatan.
- The world edge is a silent wall, and trees, villagers and small square props do not stop her.
- The far walls are seen closer than the valley was painted for: the slope texture is coarse up close, the forest trees are plain cones, and the heliostats from below look like dark blocks. Slice 2 flies the camera to a framed view on arrival (the existing `cam.orbit`), which hides most of it; the rest is a look pass (`3d-build-loop`).
- No villagers on routines, no scenes, no acts, no profile lines, no idle hint: slices 2 to 5.
- The radar's places cannot be reached with the keyboard alone (Tab); the snow tap and WASD cover a PC, the radar needs a pointer.
- New Hebrew lines (`open.*`) have not been to Nitzan.

Preview link (2026-11-22, a Netlify draft deploy with the alias `open-valley`; the live site and its deploy id did not change): https://open-valley--spontaneous-daifuku-fac1fc.netlify.app/Rjukan/open/ . Made from `_preview-open/` (= `dist-open` without the storyboard, plus a one-line `Rjukan/open/index.html` that forwards to `?open=1`). Update it with the same `netlify deploy --alias open-valley` command, never `--prod`. Putting the open valley under the live address is a production deploy: it needs Jonatan's yes, `tools/deploy-prep.mjs`, and `tools/mark-live.mjs` after it (the team's apply-worker builds from the live source copy).

Run cycle (Jonatan, 2026-11-22: "one leg behind and the other in front, then the other way"): while she moves Ingrid alternates two frames per view (`public/img/open/run-<back|side|front>-<1|2>.webp`), 3 to 6 changes a second; standing still she shows the old pictures. The frames come from one GPT sheet per view with both poses in it (`raw/open/gen-run.sh`), cut and aligned by `tools/open-frames.py`; `tools/open-run-check.mjs` checks the alternation in all four directions. The preview link carries it.

## Day-loop prototype: "one day in Rjukan" (2026-11-23)

Jonatan asked (2026-11-23) for more than an open valley: a full non-linear game the child plays by the MAP, with a mission against time, people and tools that are where they are by the hour, information to take or leave, and "discover what helps and why". This is a clickable 2D prototype of that loop, one standalone file, to feel on a phone before anything is built into either real game. Neither game was changed.

- File: `docs/day-loop-proto.html`. Check: `node tools/day-loop-check.mjs` (headless Chrome, `--mute-audio`, real clicks, 390x844 and 1366x768). Add `#drafts` to the address to see the new Hebrew lines underlined; `#fast` removes the animations.
- Artifact link (phone-first, private to Jonatan until shared): https://claude.ai/artifact/RhQxvA5bB1QDBtrkdxqNip

### The loop
- **Mission** (first screen, one line): bring sunlight to the square before the sun leaves the mirror ledge.
- **Seven places on a top-down map**, north up: the red house, the square, the grocery cellar, Vemork, the cable-car top, the mirror ledge, the south ridge. A tap on a place is the trip; the minutes are written on each place before the tap.
- **The clock is the sun.** 9:00 to 15:00, drawn on the map's south edge. It moves only when the child acts: a trip 5 to 110 minutes (the ledge is 60 from the square: 40 by cable car, 20 on foot), a talk 10, a film 20, a look, a try or a word with Thor 5. Taking, leaving, reading a sign and the journal cost nothing.
- **By the hour:** the moon from the room until 10:00; the plumber in the cellar until 11:30, in the square until 13:00, then gone (and his wrench with him); film 1 at Vemork until 11:30, film 2 after; the cable-car operator until 13:00; sun on the cable-car top 9:25 to 14:35 and on the mirror ledge 10:10 to 13:50.
- **Six things, three places in the bag.** Help the mission: the ice scraper (frost scatters light; without it wiping takes 30 minutes instead of 5) and the plumber's wrench (the frozen joint; without it every aim costs 20 minutes instead of 5). Help to learn but not to light the square: the small mirror (the law of reflection in any sunny place; only a small spot) and the torch (light stops at the bend of the pipe in the cellar; too weak for a square). Do not help: the magnifying glass (gathers light to a near point) and the white tablecloth (scatters light every way). Each answers with its true reason and is written in the journal.
- **Five ideas, each in two or three places:** light travels straight (the pipe with the torch, film 1, the ridge); the mountain blocks a low sun (the golden peaks from the square, the cable-car top when it is in the sun, the ridge); a mirror returns light at the angle it arrives (asking the plumber, trying the small mirror in the sun); the sun moves so the mirror must follow (the operator, film 2, the spot that runs away at the mirror itself); some things make light and some only return it (the moon, the big mirror in the shade, the small mirror in the shade).
- **The mirror task opens by ideas, not by order:** Thor wakes the mirrors for whoever has three ideas, wherever they were found: why the square is dark, how light travels, what a mirror does to light. "How light travels" is only down in the town, at Vemork or on the ridge, so the cable car and the ledge alone are not enough. Then: clean, loosen, aim (turn, send, see where the spot lands). After the first hit the child chooses: move the hour 40 minutes and watch the spot run away, or switch on the motor at once (the reason is asked either way).
- **"Why does this help?"** One card with three options at the five uses that carry the mission (the ledge on the north side, the scraper, the wrench, the hit, the motor). Right: "worked, and we know why". Wrong: the world still answers and the journal says "worked, no reason yet", with a button to try the reason again at any time, also from the end screen (thinking costs no minutes). An idea that was only met and not yet used shows as "seen".
- **The day ends** at 15:00, or earlier by choice once the sun has left the ledge. The sheet lists the ideas that were not in the journal this morning; things go back to their places, the journal stays.
- **The end:** the route of each day drawn on the map with the stops numbered, what was taken, what was seen and left, places never visited, the number of days. No score.

### What is true and what is simplified
- The sun is computed, not drawn by hand: latitude 59.88 N, late January (the sun 20 degrees south), the usual hour-angle formulas. A point is in the sun when it stands higher than the straight line from the sun over the south crest (800 m above the valley floor; the square 1700 m north of it, the ledge 2600 m north and 450 m up). With these numbers the square gets its first noon sun in early March, close to the real 12 March.
- The valley is taken as the same all along, so the edge of the ridge's shadow is a straight east-west line on the map; it climbs the north wall in the morning and after noon.
- One liberty: the sun's swing from east to west is drawn at 0.72 of the real angle so it stays on the map. The mirror obeys the law of reflection exactly in the map plane (turning only; the tilt down to the valley is not played).
- The frozen joint, the frost, the operator's bench and Thor as keeper of the mirrors are story devices, not facts about Rjukan.

### Texts
- Every line is in one block `T` at the top of the file with its source. 107 lines are from Nitzan's v3 (`flow/content`) or from the older game (`content/rjukan.content.json`), word for word; 17 of them are a real line cut shorter with no word changed (marked `~`). 156 lines (most of them short labels) are drafts. Everything marked `D` is a draft and has not been to Nitzan: the mission line, the three rules, place and thing descriptions, the plumber's and the operator's speech, Thor's gate, all reasons for the things, the day-end and end screens.
- The players are addressed in the plural, as in both games.

### Open for Jonatan
1. Is the time pressure right? A planned day wins around 12:05. A careless first day (straight up to the ledge, then back down for what is missing) reaches its first hit around 13:15, with 35 minutes of sun left. A wandering day runs out.
2. Is choosing what to take interesting with six things and three places?
3. Does the repeated day feel like learning or like punishment?

### Checks and review (2026-11-23)
- `node tools/day-loop-check.mjs`: three routes with real clicks, headless and muted, at 390x844, 1366x768 and 360x780: a planned win on day 1; a wandering day that runs out and a win on day 2 with a wrong reason on every "why" card; only the things that do not help until the day ends. It also checks the hours (ledge in the sun 10:10 to 13:50, the square never), costs before the tap, the bag, a double tap, the journal retry, no console errors, every tap target at least 44 px, no emoji, no sideways scroll. The result is in the hand-over note.
- Fresh-eyes play by the critic helper (goal and file only). It broke nothing by rough handling and confirmed the geometry. Fixed from its list: the day was too easy (now three ideas at the gate, a longer way to the ledge, dearer aiming without the wrench); a hit followed by a forced wait could take the day away (now a choice, and a late wait shows what happened); wrong reasons could not be repaired (retry from the journal); a double tap answered the next question unread (350 ms guard); the glow stayed on the square after the spot left; 360 px phones overflowed; the flag on the sun track had no label; Hebrew drafts that misread ("מפה לבנה", "לשמשות", "ישנות", "השמש שקעה"); the game went silent if the animation library did not load.
- Left as it is, on purpose or for later: taking a thing costs nothing, so a child can fill the bag at home before knowing anything (the choice bites later, at the plumber and at Vemork); the plumber's and operator's dots on the map have no names; the raw file has no doctype by the Artifact convention (open it through the Artifact link, or add one line when hosting it elsewhere). NOT VERIFIED: play by a real 11-year-old, and a real phone (only an emulated 390 px and 360 px screen).

## Day loop in the valley (2026-11-23)

Jonatan (2026-11-23), after the flat prototype: "I thought I was going to play running with Ingrid in Rjukan as GTA", then yes to joining the two. The running valley is the world, the prototype's day loop is the rules, the radar stays as the shortcut. Behind `?open=1` as before; the linear game is unchanged.

Open it: `?open=1` (`&fresh=1` = a new game, `&intro=0` = no flight in, `&drafts=1` = the new Hebrew lines underlined).

| Piece | File |
|---|---|
| The day: clock, costs, places' panels, encounters, bag, ideas, journal, Thor's gate, frost, wrench, aiming, motor, day end, end | `src/open/day.js` (the prototype's functions, mostly word for word) |
| The plumber and the cable-car operator, standing where their hour puts them (the game's own cut-outs `worker.webp`, `grandpa.webp`) | `src/open/people.js` |
| Wiring: the day replaces the month/hour sliders; minutes on the floating names and the radar; arrive/leave hooks | `src/open/index.js`, `src/open/radar.js` |
| A scene may hold the camera (`st.hold`), walking pauses while the clock runs, a guard so she is never stuck on her own way | `src/open/walk.js` |
| Styles (day card, place panel, cards, sheets; phone and phone-on-its-side) | `src/open/open.css` |
| Texts: the prototype's whole `T` block as `open.day.*` (260 lines), each line's source mark in `openSources` | `content/rjukan.content.json` |
| Checks | `OPEN=1 node tools/play.mjs [w h]` → `tools/play-open-day.mjs` (three routes); `tools/day-lit-probe.mjs` (sun hours per place); `tools/day-spot-probe.mjs` (how far the spot moves per degree and per minute) |

Choices made while building (each is easy to change):
- **The day is 20 January**, 9:00 to 15:00 (the sun about 20 degrees south, as in the prototype). In the 3D valley the mirror ledge has sun from **11:25 to 14:15** (computed at load with the world's `isLit`, not copied from the flat model's 10:10 to 13:50). The square has none all day; the ridge 9:40 to 14:40; the cable-car top 9:00 to 10:10 and from 11:40 (a peak hides it in between).
- **A trip costs its minutes on arrival**, from the last place she stopped at (the prototype's table, shortest way). Running in between costs nothing, so a slow runner, a fast runner and a radar tap pay the same; running through a place on the way to another is not a stop. The minutes are on each place's floating name and under its radar blip before the tap, and on every action button.
- **The clock moves only when the children act**; while it runs (0.5 to 1.6 s) Ingrid waits, and the real ridge shadow moves over the valley (`W.setSun`).
- **The school marker is the grocery cellar** (name and icon); the marker moved 11 m north along the house front because a small square prop stands at the door line. The mirror place is now called "מדף המראות", the name in the mission line.
- **Aiming**: the camera pulls up behind the three heliostats so the beam is seen landing in the town; the children turn the middle mirror with two arrow buttons or a slider (turn only; the tilt follows by itself, as in the prototype). The light counts as in the square within 60 m of its middle. One degree moves the spot about 29 m; the sun moves it about 20 m during a 5-minute aim and 80 m during a 20-minute stiff one (without the wrench), so without the wrench the children have to correct for the sun.
- **Frost**: a frosted mirror sends seven short rays every way and no spot.
- The films at Vemork are the prototype's small drawn cards, not the game's real films.

Checks (headless, muted, real clicks and taps; on the final build): see the hand-over note `side-session-notes/local_abb50cfc-882a-46b7-994f-e60a024febec/rjukan-day-loop-valley.md`.
- On the final build at 1366x768: 83 of 83 checks pass over three routes (a planned win on day 1 at 12:25; a day that runs out, then a win on day 2 at 12:40 with wrong reasons; only the useless things), no console errors. The linear journey still reaches the end. Low-tier frame rate not below the linear game (53/60/58 vs 41/57/56). Phone sizes passed before the last fix round; Jonatan said on 2026-11-23 the phone is not needed.
- Fresh-eyes review: "yes with fixes", no blocker. Fixed from it: a "wait for the sun" button at the mirrors with the hour, camera views for the peaks / the valley from above / the side view, wrong answers corrected, the team "?" kit hidden, radar taps during a card ignored, one "here: sun/shade", shuffled answers, the journal closes with Escape, the place panel folds. Left: no picture for the torch and the scraper, no walk down to the lit square after the win, the cable-car top station leans (a world issue).
- Preview (draft, alias `open-valley`, the live site unchanged): https://open-valley--spontaneous-daifuku-fac1fc.netlify.app/Rjukan/open/ . Deploy: `npx -y netlify-cli@27 deploy --no-build --dir _preview-open --site 88ddc5a4-7dce-4849-bf80-4d32458b2124 --alias open-valley` (never `--prod`).
- Questions for Jonatan: is the time pressure right; is choosing what to take interesting; does the repeated day feel like learning or punishment.

## Round 4: the valley answers how you play (2026-11-23)

Jonatan on round 3: "a nice experience, but not intelligent enough, and we missed all the experimental elements… not just running from one side to the other." From the GTA 6 analysis 30 interactions were proposed (https://claude.ai/artifact/Nxz6Q4UzctzvkJt1uT78k8); he picked 13 to build first. All 13 are in, behind `?open=1` as before; the linear game is unchanged.

| # | What the child meets | Where and when | Cost shown before the tap | Reuses |
|---|---|---|---|---|
| 1 | Thor reads the way of playing: two sends without a bet → from now on only "bet first, then send"; two right bets → a harder target, the small ring in the middle of the square (bonus; the square still counts) | the mirror ledge, aiming | the send's own minutes | — |
| 2 | A wrong "light bends over the mountain" on the ridge is kept; at noon the plumber comes with his bent pipe: "let's check" | the square, 11:30 to 13:00 | 10 min ("later" is free) | p2.bend-predict, p2.ray-seen |
| 3 | A careless beam: across the cable line the operator is dazzled and the cable car stops 20 minutes; on a house the neighbour comes out | after a send | saying sorry 5 min | — |
| 4 | Three minutes of running about without trying anything: the nearest villager (or Thor) says where the nearest missing idea is | anywhere | free | — |
| 5 | Flash the baker's kitchen window from the sunny ridge with the small mirror; from 11:00 she remembers and tells where the forest path starts | ridge before 11:00; square from 11:00 | 5 min each | p4.ch-mirror |
| 6 | Three ways up: the cable car (20 min, while the operator works and is not dazzled; tap when the cabin leaves the shadow), the forest path (40 min, straight to the ledge, once the baker told it; it crosses the shadow edge), the plumber's snow scooter (10 min, before 11:30, for the torch) | square / home / cellar | 20 / 40 / 10 min | p2.ride |
| 10 | The shadow edge: running freely on the north wall she stops right on it; a flag keeps where it was; predict and watch it crawl for 20 minutes | the north wall, not on a radar trip | 20 min ("run on" free) | — |
| 11 | Shadow tag at break time: no shadows in the shade; the children go up by cable car and play in the sun at the top | square or cellar 11:00 to 11:40; the top until 13:00 | 5 min | — |
| 15 | A lit square comes alive: the baker, the children and the café's table and chairs come into the spot; the next day they wait there at that hour | the hit; the square the next day | — | — |
| 18 | The lamp switch at dawn: predict, switch off, the sign and the cat's eyes go dark, the candle window stays lit | the square before 10:00 | 5 min | p1.lamp-predict, p1.switch, p1.lamp-seen |
| 20 | The season wheel: September to December first (the shadow's length), then find the first month with sun on the square | the ridge | 5 min | p2.shadow-predict, p2.months, p2.shadow-seen, p2.find-month, p2.month-found, p2.real-rjukan |
| 23 | One degree is 29 metres: the big mirror turns one degree; the baker walks from the old spot to the new one, counting steps | the ledge, after a send near the square, from 11:00 | 5 min | p3.degree-predict, p3.one-degree, p3.degree-seen |
| 24 | Keep in the light: after the first hit, run down and stay inside the moving spot while 20 minutes pass; then the motor holds it and the day is won standing in the lit square | after the hit | 25 min, then the motor 5 | p3.hour-predict, p3.hour-seen, p3.computer-intro, p3.computer-seen |

| Piece | File |
|---|---|
| The 13 (profile, scenes, villagers by the hour, the edge, the hints, test hooks) | `src/open/more.js` (new) |
| Hooks into the day: panel actions, arrivals, the send, the hit, the motor's target, `dev.set` for tools | `src/open/day.js` |
| Villagers anywhere (`put`), the baker, the children, the café set, the neighbour | `src/open/people.js` |
| Styles: the hint bubble, the keep-in-the-light bar, the flag, the wheel, the switch | `src/open/open.css` |
| New cut-outs (codex-imagegen, ChatGPT team plan): `public/img/open/{baker,kids,cafe-set}.webp`; the neighbour is the game's `img/v02/mother.webp` | sources in `raw/r4/` |
| Texts: 104 new lines `open.day.x.*` (103 drafts "D", one reused tag) | `content/rjukan.content.json` |
| Checks: route 4 in `tools/play-open-day.mjs` (`ONLY=4`, `R4=a|b|c` for one part) | |

The learner profile lives in the day's save (`S.prof`, kept across days: sends, bets, right bets, wrong ideas kept, hints given, the hour the square was lit, the forest path known) and today's facts in `S.x` (reset every morning).

Choices made while building (each easy to change):
- Scenes that fire on arrival offer "later" for free, so a child on a plan is never held.
- The shadow edge stops her only when she runs freely on the wall (keys, stick or a tap on the snow), not on a radar trip to a place: a trip is travel, and the stop would break it.
- The harder target is the small ring the linear game's part 3 uses, not a window: with the turn-only aim the spot moves along one line across the town, and no window lies on it.
- "Keep in the light": Thor carries Ingrid down (5 of the 25 minutes). If the sun has pushed the spot off the square, she runs back to its middle with the light when the motor starts.

Fresh-eyes review (critic helper, goal and build only): "ship with fixes", nothing broken (no errors, no dead ends, costs always shown, no stuck camera). Fixed from its list:
- The baker's window was told, not done: the children now turn the small mirror themselves (arrows or slider) until the spot sits on the kitchen window, seen up close.
- The plumber's proof was a second quiz: now predict, then shine the torch into a straight pipe (light comes out) and a bent one (stops at the bend), then what we saw.
- Wrong answers earned ideas: a wrong "light bends" on the ridge (round 3's encounter), a wrong shadow-tag answer and a missed tap in the cable car no longer write the idea; the wrong "bends" waits in the profile for the plumber.
- People filmed from too far: the baker, the children, the lit square, the next-day wait and the one-degree walk are framed close.
- Bets: a cyan ring keeps where the last light landed while turning; Thor's line is softer; one verb for it ("לנחש") instead of "להמר".
- One degree was hidden: it is also on the aiming card (spot within 120 m of the square).
- The shadow edge was almost never met: it now also stops her on a radar trip over the north wall, and "run on" continues the trip.
- Keep in the light: its own camera from above, so the moving spot never leaves the screen (standing still scores about 22%, following it 100%).
- A hint at the place she already stands says "right here".
Left (not fixed): shadow tag is still a question, not a played tag; the snow scooter has no picture (the plumber rides beside her); the square's sign, cat's eyes and kick-sled are simple code shapes (the world's, round 1); the place chip says "shade" on the ledge while the mirrors above are sunlit (Ingrid stands below them); the linear game's own step texts the critic flagged ("יזהר", "נסעה בקו ישר", "כי ההר גבוה כל כך") are Nitzan's, kept word for word.

Blind A/B (critic helper, versions labelled X and Y, not told which is new): the new build won, "clear on the experiments, slight on the valley answers". Its reasons: the lamp switch, the season wheel, "bet first", the scooter trade and a shortcut that changed the day. Its open points: the plumber repeats his day-1 speech on day 2 (round 3's), no warning before the 30-minute glove wipe with 5 minutes left, trips eat the day for an explorer.

Checks on the final build (headless, muted, real clicks): `tools/play-open-day.mjs` 182 of 182 at 1366x768 and 182 of 182 at 1920x1080, no console errors (round 3's three routes plus route 4, where each of the 13 is triggered and answered). The linear journey still reaches the end (4/4 parts). Frame rate at the 60 fps cap in every view, low tier and PC size, for this build and round 3 alike. Not verified: a real Chromebook, sound, a real 11-year-old.

Preview (draft, alias `open-valley`, deploy 6b04b4c027cf8883b38b30c5; the live site's published deploy unchanged, 6b02c5d787a0ed8a47a620e5): https://open-valley--spontaneous-daifuku-fac1fc.netlify.app/Rjukan/open/ . Hand-over: `side-session-notes/local_abb50cfc-882a-46b7-994f-e60a024febec/rjukan-round4-handover.md`.

## Round 5, slice 1: deeds, not cards (2026-11-24)

A learning audit found the day could be won with no idea held: any card answer, right or wrong, wrote the idea, and Thor's gate only counted journal lines; "light travels straight" and "a mirror returns light at the angle it arrives" existed only as drawings and multiple-choice cards. This slice makes an idea count only when the world answered something the children did. Behind `?open=1` as before; the linear game is unchanged.

| Piece | What the child meets | File |
|---|---|---|
| Two states for an idea | `gain(id, deed)`: a card, film, villager line or drawing makes an idea only "seen" (soft toast, no "aha", the line under the card says "seen, not tried yet"); a deed makes it "held" (the old toast and sound). `holds(id)` next to `knows(id)`; the HUD counts held ideas; an old save (no `deed` field) counts as held | `src/open/day.js` |
| Which source is which | blocks: the look from the top in the sun, the shadow edge watched, the season wheel, the cable-car tap (deeds); peaks and side-view cards (seen). straight: the torch bench, the plumber's pipes on the bench (deeds); film A, the bend question (seen). reflect: the small mirror, the baker's window flash, a big-mirror hit (deeds); the plumber's card (seen). moves: the spot leaving the square (the watch, keep-in-the-light, a hit that drifts off) (deeds); the operator, film B (seen). returns: the lamp switch, the small mirror in the shade, the big mirror checked in the shade (deeds); the moon card (seen) | `day.js`, `more.js` |
| Thor's gate | opens at once for whoever HOLDS blocks, straight and reflect; for each one missing he names two deeds and where (`r5.try.*`); no "why" quiz | `day.js` |
| No "why does this help?" on the path | the gate, scraper, wrench, first hit and motor just work; the journal marks them "worked" and offers "say why" for free (the old retry); the day-end and end sheets invite once, in one line; `S.prof.refl` / `reflOk` count reasons opened and right, for the teacher only | `day.js`, `more.js` |
| The operator only hints | the motor needs "moves" held; after the first hit the child who lacks it may watch the spot (20 minutes, was 40); if the sun leaves the ledge meanwhile the day ends and the motor is there at once tomorrow | `day.js` |
| The torch bench | in the grocery cellar (5 minutes to open, once a day; free inside): torch switch, crate slider with arrow buttons, a place in the beam for nothing / straight pipe / bent pipe; 33 rays traced against the crate, the pipe walls and the bend, so the wall patch, the crate's lit face and its shadow follow continuously; held when the patch went away and came back under her hands, or both pipes were tried; one line then names the idea. The plumber's noon proof opens the same bench on the bent pipe | `src/open/bench.js` (new) |
| The small mirror in the sun | in any sunny place the hand mirror's spot lands on the snow about 6 m away; she turns it (arrows or slider, the flash's mechanics) onto a cyan ring; thin lines draw the sun ray in and the ray out, "show the angles" adds the normal in the world and a live diagram of the two equal angles; held when the spot sits on the ring. In the shade: no spot (the "returns" deed) | `src/open/more.js` (`handMirror`) |
| Styles | seen ideas dashed, the bench, the angle diagram | `src/open/open.css` |
| Texts | 38 new lines `open.day.r5.*`, all drafts "D"; no existing line or step id changed | `content/rjukan.content.json` |
| Checks | routes 1-4 now do the deeds; route 5 "cards only"; route 6 "deeds, no reading"; a log of every card with right/wrong options or a "why" tag | `tools/play-open-day.mjs` |

Choices made while building (each easy to change):
- The small mirror is in 3D (not a second bench mode). Its target is a new thin cyan ring on the snow, the same look as the aiming ring, not a villager or a sign: in every sunny place the ring can be put where the mirror can reach, which no fixed object allows.
- The ring is reached at one setting of the slider (the exact mirror angle); the spot moves continuously from the true reflection, so the target is honest geometry but the "win" is one notch.
- Watching the shadow edge crawl now counts for "the mountain blocks a low sun" (it was "the sun moves" in round 4), as the brief's table says.
- Shadow tag still gives only "seen" (it is still a question, not a played tag).
- The end sheet lists any idea only seen, with where to try it; held ideas stay in the journal as before.

Checks on the final build (headless, muted, real clicks), `tools/play-open-day.mjs` at 1366x768 and again at 1920x1080, the same at both sizes: route 1 46/46, route 2 43/43, route 3 12/12, route 4 100/100, route 5 15/15, route 6 19/19 (235 of 235 at each size), no console errors. Route 5: every card, film and villager line met by 12:50, all five ideas "seen", none held, Thor names deeds for all three, mirrors asleep, the day ends at 14:20 unwon. Route 6: bench, small mirror (41° in, 41° out shown), the look from the top, gate, hit, watch, motor: won on day 1 at 13:10 with no quiz card and no "why" card on the path, journal never opened. The learning audit's guessing child (`MODE=guess`): reaches the ledge at 11:20, Thor keeps the mirrors asleep, no aiming, not won (the audit had found the day winnable without a held idea). The linear game reaches its end, 4/4 parts, no errors. Frame rate (`tools/fps-open.mjs`): the open valley at the 60 fps cap in town, valley and ridge, 100% of the linear game, as in round 4. Screenshots: `qa/r5/bench-crate-half.png`, `qa/r5/hand-mirror-angles.png`.

NOT VERIFIED: the frame rate of the pre-round-5 snapshot was not re-measured side by side (compared with round 4's recorded 60 fps cap instead); keyboard-only play of the bench and the small mirror (the controls are buttons and a range input, reachable by Tab, but no route drives them by keys); reduced motion; sound; a real 11-year-old; Jonatan's review of the 38 draft lines.

Left: the bench's look is a flat side-view drawing (no 3D cellar); shadow tag is still a question; prediction cards in the side interactions (wheel, edge, lamp, degree) still have right/wrong options, though none gates progress; the audit's player maps held ideas as "seen" in its own log (its judgement not rewritten).

## Round 5, slice 2: the big mirror shows its light (2026-11-24)

The evaluation (`docs/ideas-evaluation_2026-11-24.md`, section 4, slice 1) asked for the big mirror to show its light while the children turn it, betting as a free choice, a shorter ridge trip and a bag kept overnight. Behind `?open=1` as before; the linear game is unchanged.

| Piece | What the child meets | File |
|---|---|---|
| Live rays on the big mirror | while turning (before a send) a thin sun ray comes down into the middle mirror and a thin reflected ray goes out to where it lands, with a small mark on the snow there; they follow every notch. Nothing is drawn when the ledge is in the shade; a frosted mirror shows its seven scattered stubs instead of a ray to the town. "Show the angles" (the hand mirror's button and diagram, the same words) adds the mirror's normal and the live diagram of the two equal angles. The rays read the light rule (`light.mirrorRay`), not their own maths | `src/open/day.js` (`aimRays`), `src/open/more.js` (the shared rods, mark and diagram) |
| The aiming view | from the same place behind the heliostats, a little steeper (pitch 1.065, was 0.8), so the mirror where the two rays meet shows above the card and the town is still in view | `day.js` (`takeAim`) |
| Bet as a free choice | "send" and "bet first, then send" are both on the card from the first send. Thor's hint after two blind sends still comes, but it only marks the bet button; sending at once stays (round 4 had removed it) | `more.js` (`sendBtns`) |
| The ridge | 20 minutes from the square (was 50), 25 from home (was 50); the ledge from the ridge is 80 through the square and the cable car (was 110). The table is still the shortest way between places | `day.js` (`EDGES`) |
| The bag overnight | what is in the bag stays in the bag on the next day; things left elsewhere go back to their places; the plumber's wrench is lent for the day and goes back to him (the round-3 rule: a new day put it back). The day-end line says so when the bag is not empty | `day.js` (`newDay`, the end sheet) |
| Texts | 1 new line `open.day.r5.end.bag`, a draft "D" (the old "things go back to their places" line is kept for an empty bag) | `content/rjukan.content.json` |

Choices made while building (each easy to change):
- The reflected ray is drawn all the way to where it lands, as asked. This makes "bet first" a reading of the drawing rather than a guess. The evaluation suggested only a short stub out of the mirror; that is one line in `aimRays` (the `end` point) if the bet should stay a real guess.
- The rays stay on while the card is open and disappear on "send": after a send the real beam, spot and light on the snow take over (the world's own heliostat drawing, unchanged).
- The bag rule: the wrench returns to the plumber each night. No other lending rule existed in the code; the new day had always reset it.

Checks: see slice 3 (the same runs). Slice 2's own checks in `tools/play-open-day.mjs`: during every aim with the ledge in the sun and the mirror clean, the in-ray, the out-ray and the landing mark are visible; "show the angles" gives two equal angles (28° / 28° on route 1); the day-2 bag is the day-1 bag without the wrench; after Thor's hint both buttons are there and the bet is the marked one. Routes changed because the ridge is cheaper: route 2's day-burning loop no longer looks from the cable-car top in the sun (that would hold "blocks", and this route is about an idea only seen); route 4 moves the clock to 9:40 before the ridge and to 10:40 before the square (the baker is there from 11:00); route 6 goes to the cable-car top first, while its morning sun lasts. Screenshot: `qa/r5/big-mirror-rays.png` (half scale).

NOT VERIFIED: whether a real child still guesses before sending now that the ray shows where the light lands.

## Round 5, slice 3: one light rule, two free tools (2026-11-24)

Every light interaction in the open valley now reads one rule; none keeps its own light maths or its own card. The torch and the small mirror are tools the child holds and aims anywhere, for no minutes.

| Piece | What it does | File |
|---|---|---|
| The light rule | `cast(o, d)`: the first thing a ray meets: the terrain through the world's own `rayTerrain` (5 m steps for the big mirrors' long throw, 20 cm for her tools), the house boxes with their heights (the walking grid's boxes, now with a top), the villagers' cut-outs as upright cylinders, and a list for extra blockers. `sunOn(p)`: `isLit` and no wall or person toward the sun within 60 m. `bounce(d, n)`: the one reflection formula. `reflectSun`, `mirrorRay(M)` (the big mirror, terrain only), `aimHand`, `torch`. `reading(p)`: sun, mirror light, torch light or shade. `lit(target)`: is a spot of hers in a receiver. It runs on events only (the pointer moved, at most 30 times a second; she moved; the clock changed) | `src/open/light.js` (new, about 110 lines) |
| Heights for the boxes | each obstacle box keeps its ground and top (houses: their walls and half the roof; the picture houses round the square 15 m; the heliostats are not blockers) | `src/open/places.js` |
| A finer terrain step | `rayTerrain(o, d, max, step)`: a step argument, default 0.5 as before (the linear game calls it unchanged) | `src/world.js` |
| Two free tools | a click on the bag slot or keys 1 to 3 (the slot's number is shown on it) take the small mirror or the torch in hand; the same key, Escape or the bar's button put it away; "leave here" stays on the bar. While held, the mouse aims (hovering; dragging still turns the camera). The torch throws a patch on the first thing in its way, up to 30 m; in full sun the patch is washed out and counts for nothing. The small mirror sends the light that arrives at her hand toward the point aimed at: in the sun the sun's light, in the big mirrors' spot their light; it lands on the first thing in the way, up to 60 m; in the shade it gives no spot. Light is drawn on the surface; the thin rays are a diagram aid while held. Other things in the bag (scraper, cloth, lens, wrench) open their card as before | `src/open/tools.js` (new), `open.css` |
| Deeds through the rule | "reflect" is held when her mirror's real spot lands on a target: the cyan ring on the snow (placed as in slice 1 when she takes the mirror in the sun, and gone once "reflect" is held), a villager, or a place's marker. "returns" is held when she aims the mirror in the shade and it gives nothing. The first torch patch in the shade writes the torch's journal note, as "try" did | `tools.js` |
| The old special cases moved | the steered hand mirror and its slider card are gone (the free tool replaces them, ring included); the baker's-window flash now puts the spot where the real reflected ray first meets a wall, roof or the snow (each notch sweeps the light about 1.6 m at the window); the big mirror's hit test (`spotDist`) reads `light.mirrorRay`; the "here" chip and the place panel's chip read `light.reading`, with two new states | `more.js`, `day.js` |
| The bench | the torch bench in the cellar keeps its own 2D tracer (indoors, a side view, tested in slice 1); it does not read the light rule | `src/open/bench.js` (unchanged) |
| Texts | 8 new lines `open.day.r5.here.*`, `open.day.r5.tool.*`, all drafts "D"; no existing line or step id changed | `content/rjukan.content.json` |
| Checks | route 7 "free tools"; routes 1, 2, 3 and 6 now take the mirror and the torch in hand instead of the old "try" card; `tools/fps-open.mjs` takes `TOOL=mirror|torch` (holds it and sweeps the mouse while counting) | `tools/play-open-day.mjs`, `tools/fps-open.mjs` |

Choices made while building (each easy to change):
- The mirror's aim is "point where the light should go": the mirror turns itself halfway between the light's source and the point aimed at, and the rule then bounces the light and finds where it really lands. So the spot can stop short on a wall or a villager in the way, and in the shade nothing comes out. The child does not set the mirror's angle by hand any more; "show the angles" shows the two equal angles of whatever she aims at.
- The baker's flash: from her hand on the crest the snow just in front hides the town (the rule finds the line blocked within 2 to 4 m at every spot of the ridge's marker), so the scene first steps her to the nearest sunny spot at the crest's edge from which the window can be seen (searched once, within 60 m), and steps her back after. If no such spot is found, the spot honestly lands on the snow and "back" (new on that card, the existing word) leaves the scene.
- The big mirrors' long throw stops at the terrain only (as the world draws it): a house in a beam tens of metres wide would be false physics. Houses and people block only her hand tools and her own sun.
- The big mirrors' beam is still drawn by the world's heliostat code (shared with the linear game, untouched); the open day's hit test and the live rays read the rule, and a route check asserts that both land on the same point (0.00 m apart in every send).
- Spot and patch are drawn on top of the wall they land on (no depth test): the light rule's boxes sit a little inside the drawn houses.
- The tool bar sits at the top of the screen, under the place's name, so it never covers the clock and the bag at the bottom.
- Keys 1 to 3 do nothing while a card or a sheet is open; Escape puts the tool away.

Checks on the final build (headless, muted, real clicks, keys and mouse moves): `tools/play-open-day.mjs`, route by route, the same at 1366x768 and at 1920x1080: route 1 50/50, route 2 52/52, route 3 13/13, route 4 100/100, route 5 15/15, route 6 23/23, route 7 18/18 (271 of 271 at each size), no console errors. Each route ran in its own browser (`ONLY=n`, a few at once) against a private dev server with file watching off: another chat was writing a hand-off pack with HTML pages into `assets-in/` during the runs, and each write reloaded the pages on the shared dev servers mid-route (the crashes it caused were re-run, not counted). Route 7: key 2 on the ridge at 9:50, outside any card; the spot sits on the ridge's marker and its place equals `light.aimHand`'s answer (within 1e-6); "reflect" held; down in the ridge's shadow no spot, the chip says shade, "returns" held; key 1 by a house front at the square, the patch lands on the house and `light.reading` there says torch; with the big mirror holding the light in the town, the chip says mirror light and the small mirror sends that light on to a wall 21 m (1366) / 23 m (1920) away; no minutes spent by any tool use. Every big-mirror send in routes 1, 2 and 6: the world's beam and the rule's hit 0.00 m apart. The linear game (`node tools/play.mjs`) reaches its end, 4/4 parts, no errors. Frame rate (`tools/fps-open.mjs`, `TOOL=` holds the tool and sweeps the mouse while counting): low tier (phone-size touch context) with the mirror held 60/60/60 in town, valley and ridge, with the torch 60/60/60, the pre-slice snapshot 60/60/60; 1366x768 with the mirror held 60/60/60, the snapshot 60/60/60; the open valley 100% of the linear game in every view. One tool update costs about 1.5 to 2.5 ms on this PC (the camera pick 0.4, `sunOn` 1.1, the mirror's cast 0.1), at most 30 a second, only while something moves. Screenshots (half scale): `qa/r5/big-mirror-rays.png`, `qa/r5/hand-mirror-wall.png` (the small mirror's spot on a house wall in the town, in the big mirror's light), `qa/r5/torch-patch-shade.png` (the torch's patch on a doorway in the shade).

NOT VERIFIED: keyboard-only aiming (with no mouse the tools aim two steps ahead of her; there is no key to move the aim); touch screens (aiming needs a mouse; the brief says computers only); a real Chromebook's frame rate; the villagers as targets in play (the rule and the target list include them, but no route puts the spot on one: route 7 uses the ridge's marker, where no villager stands); reduced motion; sound; a real 11-year-old; Jonatan's review of the 9 draft lines; no fresh-eyes (critic) review or blind A/B was run on slices 2 and 3.

Left: the bet is now easy because the ray shows where the light lands (see slice 2's choices); a torch set down that keeps shining, the town answering her light (cat's eyes, the sign) and the light jobs are the evaluation's next slices; the shadow-tag question is still a question.

## Round 7 look pass, slice 1 (2026-11-24)
Look only, towards the owner's photo targets (`assets-in/handoff-2026-11-24/sheets/`). No height, sun path or direction, mirror position, pivot or light check changed; nothing under `src/open/` touched.
- **Files:** new `src/look/r7.js` (all of it), hooked into `src/world.js` with two lines (import + `applyLook(this)` after the builds). Backups in `_pre-r7/`. Tools: `tools/r7-shots.mjs` (fixed views b square, c wall, d Vemork, e mirrors close, f cafe eye level; canvas only, markers hidden), `tools/r7-atlas.mjs` (builds `public/img/look/spruce-atlas.webp` and `mirror-*.webp` from the GPT cut-outs). Shots: `qa/r7/*-old.png` vs `*-after.png`; blind pairs `qa/r7/ab-blind1..5/`, key `qa/r7/ab-key.txt`.
- **Forest:** the code cones are now the owner's snow-laden spruce cut-outs (R01 a, c, b) on crossed cards, instanced, one atlas, a random picture and mirror flip per tree, alpha-tested, alpha shadows. Same instance matrices and counts (every tree where its cone stood); the quality step still thins them. Triangles in view: about 509k -> 314k.
- **Terrain shader:** rock crags with snow on the ledges on the upper wall; snow within ~45 units of the camera is cooled (white with blue, not gold sand); the valley floor gets soft drifts and faint trodden paths.
- **Square:** a canvas decal of trodden paths, footprints and a sled track over the plaza; small warm window-light pools in front of the cafe, the candle house and the four picture houses (artificial light, kept small and orange so they never read as sunlight).
- **Birches:** seven bare birches from the owner's R02 cut-outs (`public/img/look/birch-atlas.webp`, `tools/r7-birch.mjs`) at the square's corners and beside the cafe and the candle house, close to the walls and clear of everything parts.js taps. No collision added (as for every tree).
- **Mirrors:** the rock under each heliostat is grey with snow on top. The 3D heliostats stay (they turn with the sun maths; the R03 pictures cannot).
- **Sky:** slightly deeper blue at the top by day.
- **Tried and dropped** (lost blind A/Bs): a desaturated sun (lost the gold that marks the sun line from afar), snow chutes and a white forest floor (the wall read bare and blurred the shadow line), fading the painted crowns far away (the shaded wall became a black void).
- **Blind A/B (fresh critic, same cameras, old vs new):** round 1 lost 1/5, round 2 1/5, round 3 2/5, round 4 won 5/5, round 5 (with the spruce cards) won 5/5.
- **fps, 1366x768, paired old/new runs (`tools/fps-open.mjs`, ROUNDS=1, twice each):** 60 / 60 / 60 in both (town, valley, ridge), at the 60 Hz cap; a slower GPU was not available, so a small shader cost would not show here. A first unpaired baseline under GPU load from other chats read 27-39.
- **Still far from the targets:** the sunlit band reads mustard/khaki (the painted crown grain under the gold sun), not pink-orange alpenglow on snow and rock; the wall texture shows stretched stripes up close; the mirrors stand on floating brown low-poly rock in a pale clearing rectangle; trees in the sun band look shaded (card normals lean up); the square is a large empty field and many house side walls are black; Vemork's penstocks are thin black strips; the sky has no blue-hour gradient; house fronts from the new building pictures not used yet (their skies need keying); cable-car cabin still waiting (no cut-out yet); birches added after blind round 5, so not in a blind A/B.
- **Game check (`OPEN=1 node tools/play.mjs 1366 768`, run on a static build of this state served on 5205, because the dev server reloaded the page whenever src/open changed):** 320 passed, 1 failed, no console errors. The failure is a timing check, "8g: a real spot of sunlight on the snow: the cat chases it" (the cat came 0.07 units closer, the check wants 0.1); the next checks (it reaches the spot and pounces) passed. Not re-run on the old look, so whether the look pass slows the cat there is NOT VERIFIED. Log: `qa/r7/play-open.txt`.

## Round 5, slice 4: Ingrid's look and the town answers (2026-11-24)

Behind `?open=1` as before; the linear game is unchanged (no file it loads was edited except `src/open/*`, which it does not load). One idea is met by deed here: a lamp or her torch makes light; other things only send back the light that reaches them, each in its own way ("returns": sources against reflectors).

| Piece | What the child meets | File |
|---|---|---|
| Ingrid's new picture | the owner's cut-outs (`public/img/open/ingrid2/`): eight standing views chosen by the angle between her heading and the camera (with a little hysteresis), two alternating frames per moving view (side: stride + run, mirrored for the left; front: walk + standing front; back: run away + standing back). Every picture is scaled by its own figure height and stood on its feet anchor (numbers from `manifest.json`, inlined), so her body is always the same height. Poses while she stands: hand mirror held / steered (the pointer moved in the last 0.7 s) / flashed up (the reflected ray climbs), journal open, a bag thing's card open. Torch: the standing view. `walker.view` keeps its old names (`back`, `side-run1`...) plus the new ones; `walker.pic` names the picture | `src/open/walk.js`, `day.js` (`walker.pose`) |
| A real bet | "bet first" no longer opens a card after turning: it hides the reflected ray, its landing mark, the frost stubs and the angle diagram's outgoing half (a "?" there) while she may still turn the mirror; the three bets are the send buttons; "no bet: show the light" brings the live rays back; the send reveals the real beam | `more.js` (`sendBtns`, `angleArt(th, blind)`), `day.js` (`aimRays`, `aimPanel`) |
| Light must rest | a target lit by the torch or the hand mirror counts only after the light rule's light has rested on it for `LIT_HOLD` = 2 s; a sweep never does. `state.litNow` (is lit now) is apart from `S.x.litOnce` (was lit once, today). The old instant "reflect" on the ring / villager / marker now waits the same 2 s | `tools.js` |
| Light rule additions | `clear(a, b)` (nothing in between) and `inTorch(o, d, maxT, p, r)` (a small thing inside the torch's cone, nearer than where the beam lands, in clear view); the bench seat is a thin blocker (light from above stops, from the side goes under). A small thing of the town's under the mouse is what she aims at (the tool sits at her hand, so aiming at the snow behind a near sign would pass beside it) | `light.js`, `tools.js` (`aimPoint`) |
| Grandfather's glove | Grandfather (`people2/grandfather.webp`) by a bench (Poly Haven "Painted Wooden Bench", meshopt) in front of the red house on the square's north-west corner, by the woodpile. His dark wool glove lies in the dark corner under the seat; a round reflector on a strap hangs on a 2 m kick-sled (a copy of the square's own). Torch off: the tag is lit only by the scene, never glowing by itself. Torch on it: the same picture brightens and a small glow shows. The glove: almost black in the corner, faint under the torch. Found = the torch rested 2 s on it; picked up when found, lit and within reach (a "pick up" button by her, key E too). Found before his request: D02, then the return D04. His request is an offer (D01, "later" free); a hint only on request (D03), then "show us" (a cyan ring at the corner). Returned once, kept in the save (`S.gf`), also after a reload; then D05 as an optional revisit. Shining on it completes nothing. Bright tag (or sign, cat's eyes) + faint glove, both rested: one line names the idea, and "returns" is held | `src/open/town.js` (new), `people.js` |
| Help per deed | `S.prof.help.gloveFound` and `.glove`: alone / hinted / shown; every level finishes the favour | `town.js` |
| The sign and the cat's eyes | the street lamp is on at dawn (the round-4 switch still works before 10:00) and off from 10:00 to 14:30; while off, the sign and the cat's-eye post are dull and bright only while her torch is on them | `town.js` (`onTime`) |
| The village cat | comes when she takes the small mirror in hand; walks (two frames) toward the mirror's real spot (the mirror in the sun or the big mirrors' light, a spot on the ground within 30 m), crouches, then pounces; sits when there is no spot; never follows the torch; stays home when she goes far. A short toast the first time; no idea saved | `town.js` |
| Pictures | the owner's GPT cut-outs R07_glove, R07_reflector, R06_cat_sit_front / walk_1 / walk_2 / crouch / pounce (sit_side converted, not used), R04_handmirror_front / angled / back, trimmed, max 384 px WebP in `public/img/open/props2/` (manifest there). The hand mirror's picture replaces its icon in the bag, lying at a place and on the tool bar | `props2/`, `day.js` (`svgI`) |
| Texts | 22 new lines `open.day.r5.bet.*`, `r5.gf.*`, `r5.cat.*`, all drafts "D", girl-neutral plural; D01-D05 from the workbook turned to plural ("תוכלו", "מצאתם") | `content/rjukan.content.json` |
| Checks | route 8 "the town answers" in `tools/play-open-day.mjs`; route 7 and the hand-mirror helper wait 2 s for the rest | `tools/play-open-day.mjs` |

Choices made while building (each easy to change):
- Standing views use the real left-facing pictures (the bag stays on its shoulder); only the running side frames are mirrored, as asked.
- The street lamp now goes off at 10:00 in open mode (it was on all day): with it on, the sign and the cat's eyes were bright from the lamp and the torch could not show anything. The linear game's lamp is untouched.
- The glove's corner is made dark by a soft shadow under the seat, and the glove's picture is drawn unlit (dark in the corner, faint in the torch); the tag is lit by the scene like everything else.
- The cat is a companion that appears beside her with the mirror (anywhere, not one fixed home), and it chases only the mirror's spot, not the torch's patch.
- Talking to Grandfather and picking up are free (no minutes), as the tools are.
- The idea line appears under the tool bar for 7 s (not a card).

Checks on the final build (headless, muted, real clicks, keys and mouse moves; a private dev server with file watching off, port 5197): `tools/play-open-day.mjs` route by route, the same at 1366x768 and 1920x1080: route 1 50/50, route 2 52/52, route 3 13/13, route 4 100/100, route 5 15/15, route 6 23/23, route 7 19/19, route 8 51/51 (323 of 323 at each size), no console errors. Route 8: W and D keys change her picture (back-run → back; side-run → a side view); the mirror in hand "pose-mirror-hold", steered "pose-mirror-tilt"; torch off the tag dull, on it bright; a sweep across the glove (lit on the way) does not count, 2 s on it does; the idea line and "returns" held; picked up before the request → D02 → D04, returns 1, help "alone"; after a reload still returned, D05 offered, returns 1; the request path: D01 with "later" (not forced), hint (D03, "hinted"), "show us" ("shown"), found and returned → D04 directly, help "shown"; 10:20 the sign dull / bright in the torch / dull; the cat chases a real spot (0.74 → 0.14 units), crouches and pounces there, sits when the mirror goes away and does not follow the torch; "bet first" hides the way out and the landing mark, the diagram shows one angle and a "?", a notch keeps them hidden, the bet sent reveals the beam. The linear game (`node tools/play.mjs`) reaches its end, 4/4 parts, no errors. Frame rate (`tools/fps-open.mjs`, low tier: touch context at 1366x768, mirror held and the mouse sweeping): this build 60/60/60 in town, valley and ridge; the pre-slice snapshot (`_pre-r5c/open` served over today's world) 60/60/60. Screenshots: `qa/r5c/` (ingrid-back, ingrid-side, ingrid-mirror, tag-dull, tag-lit, glove-found, cat-spot at 2x, bet-blind).

NOT VERIFIED: a real Chromebook's frame rate (headless here sits at the 60 cap both ways); keyboard-only aiming of the torch at the tag or the glove (mouse only); Ingrid's front and diagonal pictures in play by eye (checked by name, the screenshots show back, side and the mirror pose); the bench does not stop her walking (it is not in the walking grid); sound; reduced motion; a real 11-year-old; Jonatan's review of the 22 draft lines; no critic review or blind A/B.

## Round 5, slice 5: the light jobs (2026-11-24)

Behind `?open=1` as before; the linear game is unchanged (no file it loads was edited; `src/world.js` not touched in this slice). Two favours that need the small mirror, the second the transfer of the first. Nothing requires them for the day's goal; no day-card suggestion was added.

| Piece | What the child meets | File |
|---|---|---|
| Ingrid walks | 8-frame loops from the owner's R08 sheets (`ingrid2/walk-back-1..8`, `walk-front-1..8`, `walk-side-1..4`: the side sheet is a 4-pose cycle drawn twice; mirrored for the left), driven by the distance walked (one loop per 0.62 body heights), so the feet do not slide; every frame scaled by the sheet's standing body height (457 px), so her size equals the standing pictures'. The loops carry their own bob (the code bob is off while walking). Torch in hand while she stands: `torch-back / -side / -front` by the camera's sector | `src/open/walk.js`, `tools.js` (`pose()` returns `torch`) |
| Villagers turn | Grandfather, the engineer and the café owner have a facing; the picture is front, side (mirrored when they face the screen's left) or back by the angle to the camera. Talk panels use `faces2/<who>-<mood>.webp` (Grandfather's lines: worried / curious / pleased / neutral by line; the rooms' lines likewise) | `people.js` (`face`, `view`, `FACE`), `town.js` |
| One light rule indoors | `makeRoomLight(set)`: turned boxes (the same slab test as the houses, now module-level), one lamp (point, axis, cone, on/off), one mirror (point, normal); one ray lamp -> mirror (off, outside the cone, blocked or on the mirror's back = nothing), one bounce by the same `bounce`, the first box hit, a finite patch (mirror size + 4.5 cm per metre). Success is only `patch.id === 'target'` on the side facing the person, rested `LIT_HOLD` = 2 s | `src/open/light.js` |
| The workshop | the white house on the square's east edge (door at 8.2, -4.7; the engineer waits outside it). The owner's R19 photo with a three.js set in front: an invisible bench and wall matched to the photo's perspective (outline overlay), a library crate (wooden_crate_01) between the brass lamp and the lantern (Lantern_01, the thing repaired), the hand mirror's picture (front and back) held in bench_vice_01; the lamp is a real spot light with shadows at the photo's lamp; shadows are caught on the photo's bench and wall; the bench hides the engineer's legs (depth-only box). The crate slides along the bench by drag and can stand in the reflected path | `src/open/rooms.js` (new) |
| The café | the café front on the square's north side (door at 4.3, -7.25; the owner waits outside). R20 photo; the hanging lamp lights the counter, the dark board on the wall stays dark; the mirror stands in a small wooden pot (wooden_bucket_01) on the counter; an upright crate (wooden_crate_02) slides along the counter; the owner stands behind the counter. Lamp high and board high on the wall: the bisecting angle is yaw 163 / tilt 54 against the workshop's 168 / 9 | `rooms.js` |
| Controls | drag anywhere turns the mirror (both axes, 0.25 deg per px; on the crate the drag slides the crate), arrow keys 1 deg (Shift 5), four step buttons, lamp switch (off dims the whole photo and removes the patch), "show the path" (the two rays and the normal, off by default), reset (mirror and crate only), leave (Escape). A cyan ring marks the mirror until she first turns it. Entering and leaving cost no minutes; inside, the valley's rendering and clock stop. State per room in the save (`S.rooms.ws`, `.cafe`) | `rooms.js`, `open.css` |
| Help | on request only: 1 what to look at (D08 / D11 when the lamp's path is blocked), 2 which objects matter, 3 one step, then "show me" (the mirror turns to the bisecting angle). Logged `S.prof.help.job_ws` / `job_cafe`: alone / hinted / shown. Every level finishes the favour; "reflect" is held only when not shown | `rooms.js` |
| Texts | 41 new lines `open.day.r5.job.*`, all drafts "D", plural; D06-D12 from the workbook adapted (the board in D06 is a crate until R21 arrives) | `content/rjukan.content.json` |
| Checks | route 9 "light jobs" | `tools/play-open-day.mjs`; `tools/r5d-probe.mjs` (outline overlay of the rule's boxes on each photo), `tools/r5d-all.sh` (all routes, both sizes) |

Choices made while building (each easy to change):
- The workshop's blocker is a crate, not a board: no board model or picture yet (R21 not delivered). The repair "spot" is the lantern's side facing the engineer, which the lamp (behind it) cannot reach directly.
- The jobs need the small mirror in the bag (taken at home); without it the person explains the problem and nothing turns. The café is available as soon as she has the mirror, done or not done in the workshop.
- After the café is done the owner says she will fix her own mirror at that angle (D12); the state stays as solved.
- The photo's own lamp light cannot be switched off, so "lamp off" dims the whole photo (a multiply veil) and removes the bulb's glow.
- The rooms are full-screen 16:9 overlays with their own small renderer that draws only on change.

Waiting for better pictures: R21 board (the workshop blocker), R22 radio (the repaired thing, now Lantern_01), R23 stand mirror (now the hand mirror in a vice / a pot), R24 worker pointing and woman at the counter (now the plain people2 cut-outs).

## Round 7 look pass, slice 2 (2026-11-24)
Look only. No height, sun path, mirror position, pivot, light check or anything under `src/open/` changed; `src/world.js` not edited (slice 2 hooks in from the end of `src/look/r7.js`). Snapshot before: `_pre-r7b/`.
- **Files:** new `src/look/r7b.js` (`applyLook2`, pieces A-E; build flag `VITE_R7B_OFF=A,B,...` switches pieces off for paired A/B and fps). Pictures in `public/img/look/`: `slope-forest`, `slope-rock`, `snow-clean`, `snow-tracks` (1024, from R17/R16), `sky` (2048x1024, R18), `mirror-face` (512, the R03 face), `cabin-side` (512x384, R12 body), `walls/<kind>_<side|back>.webp` (the wall part of the R15 pictures). Tools: `tools/r7b-tex.mjs`, `r7b-face.mjs`, `r7b-cabin.mjs`, `r7b-walls.mjs` (crops by hand-read rectangles), `r7b-shots.mjs` (views b c d e f + g cabin, h red house; seeded Math.random so every build has the same town and forest), `r7b-ab.mjs` (blind pairs), `r7b-fps.mjs` (paired old/new fps, low tier, triangles, texture MB), `r7b-build.sh`.
- **A. Mountain:** the forest band is the owner's forest photo surface on an "unrolled" slope coordinate (x, (height + |z|) x .75: no stretch on the 45-degree walls), two scales picked by slow noise; the painted crown discs are off. Above it (north wall from y 47-57, south from 64-76) the owner's rock with its own snow, by steepness; the old crag reads now sample the same rock on the same coordinate (one read less). Alpenglow: the sun's direct light only (`reflectedLight.directDiffuse`) is recoloured pink-orange above y 10-26 while the sun is under ~14-28 degrees, so the lit/shadow line is the shadow map's own. The 3D spruce cards show only within 40-70 units of the camera (thinned per tree; vertex collapse beyond), their normals bent to the sun (lit trees are lit warm). The terrain bump is gentle above y 12-26: the photo textures' relief speckled the slope with blue pixels.
- **B. Mirrors' ledge:** the pale rectangle is gone (a ragged snowy rock ledge drawn by the shader); the floating low-poly lumps are hidden; a Poly Haven "Rock Face 01" outcrop (CC0) under each heliostat, snow on its top faces, no shadow casting; the pad tucked inside it in the same rock; the glass shows the R03 sky face (same material object, emissive kept).
- **C. Sky and ground:** the R18 panorama by day (mirrored around the sun's bearing, so no seam and the warm side toward the sun), the dome's dusk colours, sun glow, clouds and stars kept; R16 clean snow on all snow, R16 tracks on the floor's trodden paths near the camera.
- **D. Town:** the six kinds (cafe, church, cable-car station, red, white, ochre houses: the six facade houses and the four instanced ring kinds) get the R15 side pictures on their gable sides, the back pictures on their backs, gable triangles from a bare corner of the side picture; the ring boxes take the front's own tint. Footprints untouched. Boxes regrouped to three material groups.
- **E. Cable car:** the R12 body on the cabin's long sides, a grey steel roof. The game's cabin is parked inside the valley station at rest, so a look-only twin (Krossobanen runs two) shuttles the cable every 150 s while the game's cabin is parked and hides during the ride; nothing in the game reads it.
- **Ground at walking height (coordinator, from the r5c check):** the terrain bump fades with distance (and stays gentle on the mountain), the R16 snow has a finer read near the camera plus a large soft brightness variation, the trodden-path lines are soft-edged, the plaza disc's hard procedural bump is now the R16 snow at bump .6. Shots `qa/r7b/r-*.png` (south ridge), `qa/r7b/s-*.png` (square), zooms `r-zoom.png`, `s-zoom.png`, `walk-compare.png` (before / mid / after). Blind A/B (same critic, key appended to `qa/r7b/ab-key.txt`): ridge won (about 5x less pixel noise measured near the camera), square a tie (it was clean before and after); the square snow now reads too flat and blurred, with soft-smudge footprints.
- **Blind A/B (fresh critic, same cameras, seeded town, cumulative builds):** A won 4/4, B 2/2, C 3/3 (low confidence: only the sky differs), D 2 wins + 1 tie, E 2/2 once the cabin trait was in the critic's goal (first pass: 2 ties). Nothing dropped. Pairs `qa/r7b/ab/`, key `qa/r7b/ab-key.txt`.
- **Still far (critic and own look):** the shaded slope near the camera is a texture with sparse same-size cards, not a dense forest; the mirrors are a few pixels from the square; the sunlit band is dusty pink-beige with vertical rock streaks close up; hard-edged fog lumps at the wall's foot; the town grid from above is plain boxes; the gold cone tree and flat snow-bank polygons in the square; the cabin twin glows too bright in the shade and the steep cable crosses its front (hanger too short); the square view (b) still shows no sky (camera and wall, not a texture question).

Checks on the final build (a private static build served on 5211, headless, muted, real mouse and keys): `tools/play-open-day.mjs`, every route in its own browser, the same at 1366x768 and 1920x1080: route 1 50/50, 2 52/52, 3 13/13, 4 100/100, 5 15/15, 6 23/23, 7 19/19, 8 51/51, 9 41/41 (364 of 364 at each size), no console errors. Logs `qa/r5d/logs/`. Route 9: the walk loops (8 back frames, 4 side frames seen), the torch picture, the engineer's front / back / side by where the camera stands; the café reached and solved first; the lamp off = no patch; the crate in the reflected path = the patch on the crate, no success; a sweep across the lantern does not count; a lantern painted bright does not count; left and back = same mirror; the help ladder 1/2/3 and "show me" finish the favour, logged; reflect not held from "show me" alone; both jobs done once, also after a reload; no minutes spent.
TRANSFER audit: (a) the workshop's solving angle (yaw 167.8, tilt 8.9) in the café lands on the counter; the café's (162.9, 54.1) in the workshop lands nowhere; (b) a rule user (the bisector from the lamp, mirror and board positions, one real drag) solves the café in 1 move; (c) a random turner with 3 moves (3x): 0 of 20 seeds; allowed 30 moves: 5 of 20 (first hits at moves 9, 12, 12, 22, 26), 15 never. The linear game (`node tools/play.mjs`) reaches its end, 4/4 parts, no errors. Frame rate (`tools/fps-open.mjs`, low tier, mirror held, mouse sweeping): this build 60/60/60 (town, valley, ridge); the `_pre-r5d` snapshot 60/60/60. Screenshots `qa/r5d/`.

NOT VERIFIED: a real Chromebook's frame rate (headless sits at 60 both ways; the rooms' own renderer draws on change only); the cafe and workshop at other aspect ratios than 16:9 (letterboxed); keyboard-only crate moving (drag only); sound; reduced motion; a real 11-year-old; Jonatan's review of the 41 draft lines; no critic review or blind A/B. The rule user's "1 move" is one long, exact drag: a child cannot read angles, so (b) shows the rule is sufficient, not that children will find it in one move.
- **fps, 1366x768, low tier (touch context), paired old/new (`tools/r7b-fps.mjs`):** capped at 60 Hz: 60/60/60 in both (town, valley, ridge), `qa/r7b/fps-paired.txt`. Uncapped render time (MODE=gpu, 4 pairs): new/old town 91%, valley 109%, ridge 92%, `qa/r7b/fps-gpu.txt`; other chats loaded the GPU heavily (the old build alone read 49-170 fps at the same spot), so a 5% limit could NOT be verified; a split run pointed at the mountain shader (A), which was then cut to one value-noise and branch-only texture reads. Triangles in view: town 229k -> 229k, valley 219k -> 232k, ridge 211k -> 210k; draw calls 341 -> 379 (town), 344 -> 377 (valley), 231 -> 256 (ridge): the wall pictures (3 groups a box) and the rock outcrops. Texture memory (estimate, unique textures, mipmapped): 190 -> 232 MB.
- **Game check (`OPEN=1 node tools/play.mjs 1366 768` on a static build served on 5248):** 362 passed, 0 failed, no errors (`qa/r7b/play-open.txt`; built before the walking-height ground fix, which touches colours only).
- **QA gotcha:** another process bound 127.0.0.1 on ports this helper had opened on 0.0.0.0 (5211, 5212): requests to 127.0.0.1 went to it. Check `netstat -ano` for a 127.0.0.1 listener on the port before trusting a static server.

## Round 5, slice 6: the model, the clock, the finds (2026-11-24)

Behind `?open=1` as before; the linear game is unchanged (only `src/open/*`, the content file and the tools were edited; `src/world.js` and `src/look/*` not touched). Snapshot before: `_pre-r5e/`.

| Item | What the child meets | File |
|---|---|---|
| A1 workshop | the hand mirror at its true size next to the vice (12.6 cm in the set = about 25 cm at the vice's scale); its far side shows the angled picture, never the wooden back; the engineer's picture (R24 pointing) fades out just above the bench line (no hard cut); the repaired thing is the owner's radio with its back open (R22), the blocker the plank board (R21) | `rooms.js`, texts `r5.job.ws.*` changed from crate/lantern to board/radio |
| A2 café | the set framed closer (a crop of the photo with the same camera, `setViewOffset`), the mirror's stand nearer on the counter and inside the lamp's cone; the blocker is the folding screen picture; the owner is the R24 picture behind the counter | `rooms.js` |
| A3 loan mirror | both rooms work without her own mirror: the R23 stand mirror is lent (the picture that fits its turn: front, turned left, turned right); nothing is added to her bag (`S.rooms[id].loan`) | `rooms.js`, `r5.job.loan` |
| B1 clock | time moves only on trips and on actions with the cost shown; verified: 20 s in a room, 20 s with the journal open, a tool in hand, a card open = no minutes | route 10 |
| B2 day plan | the day card shows "the sun is on the mirror ledge today from 11:25 to 14:15" | `day.js` (`#dPlan`) |
| B3 warning | an action that would leave the ledge under 5 minutes of sun asks first ("go on anyway" / "fetch the scraper first" / back); the 30-minute frost wipe warns under 35 minutes and not above | `day.js` (`warnFirst`) |
| B4 day end | one warm line of what she keeps (journal, bag, favours, ideas held), no list of what was missed | `day.js`, `r5.end.keep` |
| B5 ending | after the win nothing ends by itself (time stands still, no end screen, no 15:00 end); an "invite everyone to the square" button stays on the HUD (also after a reload); taken, the villagers gather in the lit square, Ingrid walks down into it, the owner's "Golden Light in a Snowy Village" (`public/img/open/story/golden-light.webp`) with one line; then "go on exploring" or "our way" (the old summary with the route map) | `day.js` (`party`, `closing`) |
| B6 suggestions | at most three (the thing she chose to follow, a near place or room not yet seen, a useful return), never an order or a number; on the day card (open at 9:00, on request after) and in the journal, which also lists every place found | `day.js` (`suggestions`) |
| C valley model | a second station on the workshop bench ("repair / valley model"): the valley cut from x -50..50, z -95..140 at 0.24 mm a unit (no vertical exaggeration), built from `H()`; snow, spruce band and rock by slope, the cut-away sides, the square's gold ring, six tiny houses (one slides in a groove across the mirror's path), the lamp on a brass arc 4-62 degrees (start 10, the winter noon sun). Every lit vertex, the tiny mirror's patch and the house's cut are `makeRoomLight` (now with a directional lamp and a height field). Bet first (a flag), save a plan (arrangement, worked or not and why, a 192x108 picture) into the journal; the engineer and Thor mention a saved plan once; reset always solvable; the label "the lamp is a model sun, not the real sky" | `model.js` (new), `light.js`, `rooms.js` |
| D1 her shadow | wherever the rule reads direct light at her (sun, or the big mirror's patch) her own current picture lies dark on the snow, away from the light, length height / tan(elevation); none in the shade; the first step into the sun brings a soft notice she may open (one line, nothing saved) | `finds.js`, `walk.js` |
| D2 the cart | the hand cart (cart pictures by view) crosses the square every minute or so with a stop in the middle; it is a blocker in the light rule (`light.extra`), a dark copy of its picture lies on each big mirror's patch along that beam, a point behind it reads "shade"; "ask to move the cart on" when near | `finds.js`, `light.js` (`reading`) |
| D3 benches | the square's west edge and the ridge path: "sit and watch for an hour" (60 minutes shown), Ingrid sits (R25 pictures), mark first with a flag, a 6 s time-lapse; marked first = "moves" held | `finds.js` |
| F1 hint ladder | per idea: 1 where and what to discover; once she went there without the idea, 2 what to look at there, 3 the one step, 4 "show me" (walks there and marks the one control; the torch bench marks its next control). A missing thing (the torch for the bench, the small mirror) is named with where it lies. A followed hint never repeats | `more.js`, `day.js`, `bench.js` |
| F2 help log | one place, `S.prof.help[deed]` = alone / hinted / shown, raised at each level as it happens: glove, job_ws, job_cafe, model, and the ideas the ladder helped with | `day.js` (`helpUp`), `town.js`, `rooms.js`, `model.js` |
| F3 the cat | chases only a spot within 14 m of her (scaled in the travel view), 30 % bigger: at the spot in the lit square it is over 40 px high at 1366x768 | `town.js` |
| E (part) | the ledge chip says "shade here, but the mirrors above are in the sun" when so; Grandfather holds out his hand (R24) when she brings the glove | `day.js`, `people.js`, `town.js` |

Texts: about 115 new draft lines `open.day.r5.model.*`, `r5.sug.*`, `r5.warn.*`, `r5.party.*`, `r5.find.*`, `r5.bench2.*`, `r5.hint.*`, all "D", plural. Pictures: R21-R25 converted (trimmed, max 768 px WebP) into `props2/` (board, radio, standmirror), `people2/` (engineer-pointing, cafe-owner-counter, grandfather-hand), `ingrid2/` (sit-side, sit-back).
Checks: route 10 "model, clock, finds" in `tools/play-open-day.mjs`; routes 1 and 2 now take the invitation before the summary; `tools/r5e-all.sh` (all routes, both sizes, the linear game, private static build on 5223); `tools/r5e-probe.mjs`; the hint-taker audit fixed (`qa/learning-audit/audit-hints.mjs`, old copy `.pre-r5e.mjs`). Screenshots `qa/r5e/`, logs `qa/r5e/logs/`.
Not built: E1 the plumber's second-day line, E3 radar places by Tab and Enter; the torch-close-to-a-wall shadow (D1 shows shadows for the sun and the big mirror only).

## Round 7 look pass, slice 3 (2026-11-24)
Look only. No height, sun path, mirror position, pivot, light check or anything under `src/open/` changed (the glint only READS `isLit` and the open day's frost state). `src/world.js` not edited: slice 3 hooks in from the end of `src/look/r7b.js` (`applyLook3`); `r7.js` / `r7b.js` only export helpers (`spruceCardGeo`, `pickUVn`, `TRACK_PATHS`, `GLOW`). Snapshot before: `_pre-r7c/`.
- **Files:** new `src/look/r7c.js` (pieces by the owner's item number; build flag `VITE_R7C_OFF=1,...,9`). Pictures in `public/img/look/`: `slope-sunlit` (1024, R27), `vemork-front` / `-back` (1024x256) / `-side` (512x288) + `-glow` masks (R26 wall crops below the roof line, no sky), `pipe` (512x256, one R28 segment collar to collar), `town-atlas` (1024x960, R15 back + side crops of the red, ochre and white houses). Tools: `tools/r7c-tex.mjs`, `r7c-grid.mjs` (pixel grid for crops), `r7c-shots.mjs` (views b c d e f g r s + q bench/tree, v power station), `r7c-probe.mjs` (what is under a pixel), `r7c-ab.mjs`, `r7c-fps.mjs` (also counts texture MB once per image source), `r7c-pair.mjs`, `r7c-build.sh` (builds from a frozen copy of `src/open`: the other builder's files were mid-edit and did not parse; old and new differ only by the look).
- **1 Foot of the wall:** the "fog lumps" were the snow of the vertex colours (a hard fbm threshold) plus the near-camera fade of the forest picture. The forest band now reaches down the foot with a soft, noisy edge and fills its clearings (slopes only, same top, not the ledge).
- **2 Glint:** a star with soft glare on each mirror's face, 40-64 px wide on screen at any distance (the mirrors keep their size and place). Only when the ledge is lit (`isLit`, read every 0.5 s), the sun is on the face, the viewer is in front, and (middle mirror) not frosted (`!S.m.clean`); brightest when the mirror sends the sun toward the viewer. At the start of a day the middle mirror is frosted, so 2 of 3 glint.
- **3 Square:** the gold cone is hidden; a tall R01 spruce card with 46 warm lights stands there. The "flat dark polygon" was the two code benches (8 m and 5 m long boxes); they are now the Poly Haven painted bench (2.8 m, snow on seat and arms), their boxes hidden; the collision box in `places.js` is unchanged (bigger than the bench). The dark patches at walking height were bare cobbles in the plaza picture: now trodden snow.
- **4 Forest edge:** 520 (low tier) / 800 R01 cards on the lowest slopes (y 2-11), outside the slope forest's distance thinning, no shadows; clear of the cable line, penstocks, power station lot and the walking lines to the ledge and ridge.
- **5 Power station:** R26 front (tall lit arches) to the town, back to the mountain, the gable end on the ends, tower and valve house; window glow from a mask of the picture's warm windows. Penstocks wear the R28 riveted pipe. Same boxes, same tubes.
- **6 Sunlit band:** where the sun's direct light falls, the upper wall's snow (not the far crags) takes R27 as its colour under that light; in shade nothing changes, so the shadow line is the shadow map's. Blurred with distance (no ripple at grazing angles), a ragged soft lower edge, part of the old relief kept.
- **7 Cable car:** both cabins now receive shadows (the twin glowed because it never did); the twin hangs 0.3 lower on a longer hanger.
- **8 Snow at walking height:** crisp boot prints (one instanced decal each, about 2,000) along the square's trodden paths replace the blurred canvas ovals; a fine colour-only grain on the plaza near the camera (no bump: no sparkle).
- **9 Town rows:** the instanced row houses wear the R15 walls (back picture on the long walls, side picture on the gable ends), the kind picked from each house's old colour, every second house mirrored, light tints; gable triangles in plank colour; the reward window quads became a soft additive glow.
- **Blind A/B (fresh critic, each item alone against all slice-3 items off, same cameras, seeded town):** 22 of 22 pairs to the new build (item 1 3/3, 2 3/3, 3 3/3, 4 3/3 (one low confidence), 5 2/2, 6 3/3 (low confidence), 7 1/1, 8 2/2, 9 2/2 (one low)). Nothing dropped. Pairs `qa/r7c/ab/`, key `qa/r7c/ab-key.txt`. After the critic: the sunlit band's lower edge made ragged and warmer, the bench lighter and without snow on its low shelf (judged by eye only). The critic saw "more trees" in two pairs where the item did not touch trees: the world's own automatic quality step thins trees by measured fps (GPU load from other chats), so tree counts differ between runs.
- **Performance (`tools/r7c-fps.mjs`, 1366x768, low tier, paired old/new):** capped: old town 52 / valley 59 / ridge 55, new 60 / 60 / 58 (`qa/r7c/fps-paired.txt`). Uncapped render time: the same build read 40 to 178 fps at one spot (other chats loading the GPU), so the 5% limit is NOT VERIFIED (`fps-gpu.txt`, `fps-split.txt`). Proxies: draw calls town 383 -> 371, valley 380 -> 373, ridge 259 -> 250; triangles +2-4% (the edge stand); shader cost added: two texture reads in the lit upper wall, two on the plaza. Texture memory estimate (slice 2 method): 245.9 -> 248.3 MB (the old build itself had grown from 232 with the other builder's pictures); counted once per image source: 211 -> 224 MB.
- **Still far:** the glint's long vertical ray looks drawn; tree cards read paler than the forest picture behind; the power station stone is darker than the target's granite and the facade is flat; the row houses are still boxes in straight rows (no eaves, porches, light on the snow) and window scale varies with the stretched picture; prints are flat stamps; the sunlit band's snow is pink-lilac rather than gold and the big relief is soft.
- **Pictures still missing:** R29 spruce stands, R30 cabin end/below, R31 square tree, R33 near snow and prints, R34 mirror glint (prompts in the slice report).
- **Game check (`OPEN=1 node tools/play.mjs 1366 768` on the static slice-3 build, frozen `src/open` copy, port 5262):** 421 passed, 2 failed, no console errors (`qa/r7c/play-open.txt`). Both failures also fail on the build with every slice-3 item off (`qa/r7c/play-old-r7.txt`, `play-old-r10.txt`): route 7 "the chip in the big spot: here: shade" and route 10 F3 "the cat reads 25 px high". Not caused by the look.
Checks on the final build (private static build, port 5223, headless, muted): route 1 50, 2 52, 3 13, 4 100, 5 15, 6 23, 7 19, 8 51, 9 41, 10 61, all passing at 1366x768 and at 1920x1080 (425 of 425 at each size), no console errors; the linear game reaches its end (4/4). Frame rate, low tier, mirror held: 60/60/60 (town, valley, ridge) against `_pre-r5e` 60/60/60 (headless sits at the cap both ways). Route 7's "chip in the big spot" and route 10's cat height were fixed late (the big mirror's light is blocked only by small things near, the cart and people, as the long throw ignores walls; the cat sits up by the spot and the camera eases in): a run on an earlier tree fails both.
Hint-taker audit (`qa/learning-audit/audit-hints.mjs`, logs `qa/r5e/logs/audit-hints-*.txt`): the old loop is gone (the hint climbs, names the missing torch and where it lies, "show me" marks the take button and then the bench's controls; "straight" held at 10:20, "returns" held); the script then stalls at the ridge after the season wheel (no win reached; not yet diagnosed whether the wheel's deed or the script's month turning is at fault).

## Round 5, slice 7: the rooms (2026-11-24)

After the second learning audit (`docs/learning-audit-round2_2026-11-24.md`, problems 3 and 4). Files: `src/open/rooms.js`, `src/open/model.js`, new `src/open/rooms.css`; `light.js` unchanged (the room rule already did all of it). Snapshot before: `_pre-r5f/`.

| Item | What the child meets |
|---|---|
| Workshop picture | Recomposed so the screen shows the idea. The brass lamp (fixed), a wide board (R21) turned toward the lamp, the radio (R22, open back) behind it to the right, her hand mirror low at the bench's front, off to the side (its handle in a bench hole). The lamp's straight light toward the radio stops on the board: a lit patch there, the board's real shadow on the bench, the radio's back dark. "Show the light's path" draws exactly the rule's answer: gold for the lamp's light (the direct ray ending on the board, the ray into the mirror), cyan for what the mirror sends on. Solved, the path is a clear V around the board (94 degrees in the room, 129 on the screen) and the patch lands on the radio's back. The layout was searched (scratch script) so neither leg of the V crosses the board on the screen. |
| Café, a new problem | The owner's mirror is screwed to its stand at one angle; she chooses where it stands: six numbered places on the counter (buttons, arrow keys, "mirror left / right"). The lamp is off at first and goes on only after her mark: a tap on the wall where she thinks the light will land. The lamp shows the real ray (gold in, cyan out); the owner says where it landed (board, screen, wall, ceiling, dark) and whether the mark was right. Moving the mirror switches the lamp off and clears the mark: every try is a prediction. Only place 4 reaches the board; place 5 is behind the folding screen, place 3 lands just beside the board. The workshop's angle copied here lights the board from no place. A solve logs `S.prof.predict.cafe` (tries, right marks, whether the winning try's mark was right) as the stronger evidence. |
| Help, both rooms and the model | No hint button until one try; after a hint it waits for another try (a drag, a run of arrow steps, a café try, a model run). Three steps that point at what to look at, then "show me": it plays the solution (about 1.4 s), holds it (1.8 s), then puts everything back as she left it; the job never completes during it. Done afterwards by her hand = logged "shown", no idea credit. The engineer's and the owner's first lines state the need only. |
| Valley model | A real question: the lamp-sun no longer slides under her hand; "move the sun on" (12 degrees along the arc) waits for her mark of where the mirror's patch will be at the end; the result says if the patch came near the mark. The house tool (after the patch has rested on the square) first asks "will the square stay lit if the house stands here?", then slides the house to the marked slot where the mirror's line crosses its groove. Both predictions are logged in `S.model.pred`. Look: slopes painted with the game's own snow, rock and forest pictures by steepness, height lines every 50 m (a plaster relief look), the cut sides in rock, the base in plank wood; the mirror and its patch bigger (the patch about 33 px across at 1366x768); the label "the small lamp is the model's sun" stays. |
| Ideas logged in the room | A room's deed sets `S.ideas[id].room` ('cafe' or 'ws'). The journal still prints `S.at` (home) until `day.js` reads it (see the report). |
| Shorter lines | `r5.job.ws.idea` and `r5.job.cafe.idea` are one short sentence each, said after the solve. |

Transfer (route 9, café): the rule user (the reflection law computed in the test, plus the screen) needs 1 try; a random chooser (random place, random mark on the board) lights the board on its first try in 2 of 20 runs, within two tries in 5 of 20, mean 3.9 tries when found.

## Round 5, slice 7: screen and look (2026-11-24)
The screen at 1366x768 and the look of four unfinished things (fresh-eyes review round 2, items 5, 6 and 10). Files: `src/open/compact.js` (new, one import in index.js), `src/open/open.css` (section "round 5, slice 7"), `src/open/radar.js`, `src/look/r7d.js` (new, called at the end of r7c's applyLook3), pictures under `public/img/look/props/` and `public/models/look/`, the cat pictures cleaned in place (originals in `qa/r5f-c/orig-cats/`). Check: `tools/screen-check.mjs`.
- **Day strip.** Under 820 px high (and on any screen where the full panel would cover Ingrid, e.g. 1920x1080 after the win, when the invitation makes it taller) the day panel is one row about 58 px high: day, hour, chip, sun bar, bag slots, journal, help, chevron. The hours-left line, the sun-window line, ideas for the way and the restart open upward on a click of the strip or the chevron and close when she walks. A "soon"/"late" warning and the invitation stay in the row. Any new child of the panel opens upward; a child whose id or class says "help" stays in the row.
- **Notice lane.** The tool card, the how-to-move line, the keep bar, villager lines, finds, the how-to card and the toast stack in one lane under the place name, never wider than the gap between the place card and the left edge. While aiming the lane moves to the right side (the town's target is top middle).
- **Place card.** Slides to the other side when it would hide Ingrid, a villager, a cut-out thing beside her, the mirrors or the top station; folds to its title only when a person would be hidden on both sides (a click on the title opens it again until she moves on).
- **Aiming card.** Docked on the left from the top bar to the bottom, growing upward, scrolling inside before any button is cut; the place-name pill moves to the top-left corner; the strip sits beside the card without the bag slots.
- **Radar.** 176 px; names and minutes are 14 px page text placed so none overlap (a rim place's label sits outside the map); the three nearest places show their names; every place shows its name on hover and on keyboard focus (Tab, Enter goes there). No text in the open HUD is under 14 px.
- **Look (r7d.js, VITE_R7D_OFF=1,2,3 switches each off):** 1 the top cable station is a station house from the valley station's picture (edges cleaned), R15 walls, a snowy gable roof and a stone plinth cut into the 45° slope; the cable's last point sits on the picture's trolley, just behind the front, so it ends inside the roofed opening. 2 the heliostats use the owner's R03 model (mast, slew ring turning with the mirror, yoke, ribbed frame) with the game's glass in front of it; the tall dark pad, its cap and rail are hidden, r7b's rock is smaller and under the foot; the glass shows only the sky half of its picture; the frosted middle mirror is plain frost-grey. 3 the square's benches are the R36 park bench pictures (front, back, three-quarter, turned to the camera). The cat cut-outs were eroded 1 px and de-fringed (no white rim).
Checks (private static build `dist-r5f-b`, port 5232, headless, muted; logs `qa/r5f-b/logs/`): route 9 53 of 53 at 1366x768 and at 1920x1080. Route 10: every room and model check passes (two sun predictions, house prediction, help rule, patch 33 px at 1366, 46 px at 1920); its later checks fail in other layers (her shadow's idea line, the bench hour, the day-end line, the closing picture). Route 8 (the town and the big mirror) has 3 failures and a crash, also outside the rooms. Screenshots: `qa/r5f-b/`.
To do outside the rooms: `day.js` should print the room for an idea held in a room: in the two `j.where` lines, `pname(X.at || 'home')` becomes `(X.room ? plain(ROOM_NAME[X.room]) : pname(X.at || 'home'))`.

## Round 5, slice 7: learning by deed (2026-11-25)

After the second learning audit (`docs/learning-audit-round2_2026-11-24.md`, problems 1, 2, 6 to 9). Files: `src/open/day.js`, `more.js`, `bench.js`, `tools.js`, `town.js`, `finds.js`, `people.js`, `places.js`, new `src/open/learn.css`; texts `open.day.r5f.*` (drafts) and fixed `open.day.*` lines. Checks: routes 1 to 7 of `tools/play-open-day.mjs`.

The rule: an idea is HELD only by a deed (she commits to something that could be wrong and the world answers at once). Looking, reading, "next", a tool clicked in the bag, a switch or "move the hour" make it SEEN at most. Thor's gate still counts HELD ideas.

| Idea | Held only by | Seen (never held) by |
|---|---|---|
| Light travels straight | the cellar bench: she marks on the picture where the patch will land, then switches the torch on; held when her mark is right (any try). A miss leaves a faint dashed trace of the real path. The torch tilts (5 tilts, a random one each visit), so the mark must be reasoned. | the switch with no mark ("mark first"), the crate, the pipes, films, the ridge question |
| Things block light | a right prediction of the shadow edge on the path; or the torch aimed at the glove from behind Grandfather (the beam stops on him) and then from aside, until it reaches the glove | the view from above, the peaks and side cards, the cable-car timing tap, shadow tag |
| Makes light / only returns it | both answers from the world: the small mirror aimed in a dark place gives nothing (`S.ev.dark`), and a torch in the shade or a mirror standing in light gives light (`S.ev.src`) | the moon card, the lamp switch, "check the mirror", the mirror clicked in the bag in the shade |
| Same angle out as in | a big-mirror send that lands where she marked (no live help); the small mirror's spot resting on the ring; the flash on the baker's window | the plumber's card |
| The sun moves | at the big mirror only: after she has seen the spot slide, an aim ahead of the sun so the spot ENDS in the square, or choosing the motor | the season wheel (a right guess: "seen with our own eyes"), the bench at a viewpoint, films, the operator |

The big mirror: no landing dot before a send. She turns the mirror, taps the town where she expects the light (free), then sends (20 minutes, 5 with the joint freed). The minutes play as a 3.6 s time-lapse; the spot slides with the sun. A right aim that slides off is told as what she saw ("it landed in the square, and by the time we looked up it had moved"). Thor then asks with three choices (aim the same, aim a little ahead, a motor). After two missed sends the live landing dot is offered as help (logged "hinted"; such a send never holds the angle idea). No bets any more: every send is a prediction.

The season wheel: she sets the month she thinks the sun comes back to the square and commits; only then the valley plays the months (the world's sun at noon) and stops on the real month; then "and when does the shadow come back?" (the other end of the year). Nothing says sun or shade before she commits; a back button always.

Other: looks and talks cost 0 minutes (trips, the ride, the path, waiting, real work and sends keep theirs); Thor's gate is two short lines and the missing ideas go to the ideas for the way; a help button on the day panel climbs the hint ladder one step per press, needs a try between steps, never repeats, and at the top says the hints end there and names the place; day 2 suggestions follow the ideas not held and differ from day 1; how to move shows until 3 m of her own walking; she starts by her door with Grandfather (1.25x) at about 90 px; the glove is bigger with a glint in the torch. After the win: every place opens with its actions, free; the clock says the motor follows the sun; no motor button; places not visited are the next ideas. The ending: the camera rises over the live square (villagers in the real patch, the three mirrors glinting), 6 s, skippable; then "our way": the owner's still (R35), the chain sun → mirror → square with her own times, one line, her deeds with day and place, the route map folded below. The "say why" quiz is gone from the journal and the ending. The cart is now the carter pushing it (R32, picture by walking direction, a darker shadow in the patch).

## Round 6A: the light and the world (2026-11-29)

Look only (design audit findings 1, 36, 17, 2, 3, 20, 6; 13 and 14 looked at). Code: `src/look/r8.js`, called at the end of r7d.js
`applyLook4`. Hooks outside it, each marked R8: `src/open/tools.js` (the `R8` lines), `src/open/day.js` (VIEWS.look reads
`W.r8?.lookView`). New pictures: `public/img/look/r8/topstation-front.webp`, `-back.webp` (from R41, trimmed; `-side` unused).
Switch at build time: `VITE_R8_OFF=1,...,7` turns items off (all on by default). Nothing changes where light lands, a spot's size in the
light rule, heights, the sun, mirrors, collisions or checks.

- **1, the big mirrors' light (done; won two blind pairs).** The three old spot lights (5x the sun, a hard cone wider than the rule) and the
  flat disc are gone. One spot light (`r8-light`) sits at the lit mirrors with a cookie (light.map) drawn from the rule's circles: each pool
  is the rule's 1.5-unit circle in plan, soft edge 1.32 to 1.68 (the rule's line in the middle), pools add gently (screen), strength kept
  below white, gold; a faint warm glow on the snow just outside (to 1.45x). It casts a shadow map (1024, 512 on the low tier), redrawn
  every 0.1 s (0.3 s low tier) and only while lit: long shadows inside the pool away from the mirrors. People and the cart inside a pool
  turn warm. A new pool blooms in over 1.2 s, rose to gold (instant with reduced motion). A warm glow stands on the pool (faint near,
  clear from 40 to 80 m), a soft gold disc on the rule's circle reads from the ridge and the aiming view, and the beams are soft gold cones
  of haze (strongest near the mirror and the ground) that read against the dark wall; a beam fades when the camera stands in it.
- **2, torch and hand mirror (done; won).** Torch: soft warm cone and real warm light on what it meets plus a glow. Hand mirror: faint
  cool shimmer rays, real cool light, smaller glow. Rooms and the aim diagram unchanged.
- **3, noon in the shade (done; won).** Sky light lifted by day (about 1.6x at noon, nothing at dusk), paler blue-grey; windows dimmed by
  day; 9:00 and 15:00 stay dark blue.
- **4, the north wall (partly).** Direct sun on the wall's forest lifted, so the terminator (the real shadow map, the south ridge's own
  silhouette) reads across forest and rock. Its blind pair was won but mostly on the square's light; the wall's blob-shaped rock/forest
  boundary, the pale ledge patch and the rectangular seams the critic saw on the slopes are still there.
- **5, blue pixel noise (done; won).** Cause: the terrain bump took the screen-space slope of the snow picture's brightness (2x2 pixel
  blocks with their own normals). The snow's per-pixel bump is removed; rock keeps a gentle one.
- **6, house sides and feet (done; won, but the judge named the town's random house mix, not this item).** Square houses' plank sides
  get the fronts' glow lift; an instanced snow skirt under every square house.
- **7, the top station (done; won).** The owner's R41 front and back on upright faces, standing on its own levelled stone platform and
  rock (the cable's end in the front's wheel opening); the round-5 picture on the brick plinth is removed. The look-out ("look at the
  valley from above") now stands beside the station, a little downhill and east, looking at the town. The side faces were dropped (they
  stood off the house as a dark card).
- **8, the mirror ledge (not changed).** The trees stand upright and no sky seam showed in my views; the slope itself is the light rule's
  height field (not mine to flatten) and a camera limit there belongs in walk.js (another round). Left for that round.
- **9, the aiming view (tried, dropped).** A narrower camera (52 to 44 degrees, aimed 4 units nearer the town) made the square larger but
  pushed the mirror under the dock; reverted. The town there is still small boxes.

Checks (final build dist-r6a, 1366x768): routes 2, 3, 5, 6, 7, 9 pass in full (57, 22, 37, 21, 20, 53 checks); route 2 had crashed once
on a timeout while three routes ran at once, and passed every time since, alone or in pairs, so it was load, not this round. Frame rate,
low tier, capped, old frozen3 against new (medians of 3): town 57.4/57.9, valley 59.4/60.0, ridge 60.1/60.0, lit square 55.7/53.4 (-4%,
within the 5% budget; the GPU was shared, so readings swing). Before the shadow throttle the lit square lost 20%.
Tools: `tools/r6a-views.mjs` (old/new views, UI and markers hidden), `r6a-pair.mjs` (blind pairs), `r6a-sheet.mjs`, `r6a-px.mjs`,
`r6a-fps.mjs`. Pictures: `qa/r6a/<view>-old.png` / `-new.png`; blind pairs and keys in `qa/r6a/blind/`; route logs in `qa/r6a/routes/`.

## Round 6, round B: markers, shapes, people, clicks (2026-11-29)

Design audit findings 4, 18, 19, 5, 30, 31, 44, 23, 26. Files: `src/open/markers.js` (rewritten), `props.js`, `pick.js`, `pick.css`,
`figure.js` (new), `walk.js`, `people.js`, `town.js`, `places.js`; small hooks in `src/open/index.js` (makeProps, makePick, the walker
passed to the markers, the name-tag fade) and content (`open.day.r6b.*`, ten draft lines: two names, eight villager answers).

- **4, place markers.** The yellow rings and light columns are gone. A place is marked by the owner's weathered signpost cut-out (R39),
  turned to the camera. The suggested next place (where she is walking to, else the "show me" place, else the nearest place not seen yet;
  `markers.next`) gets the signpost with a lit lantern, a soft warm glow round the lantern (it keeps a small size on the screen far off,
  depth tested: trees and slopes hide it) and a warm pool of lantern light on the snow. Other unseen places show a plain signpost only
  within 140 m; seen places show none. All hidden while a scene holds the camera, the clock runs (d-busy), the ending (d-ending) or a room is
  open. The tap waypoint is a soft light on the snow, the glove's "show us" help a soft cyan glow, her valley halo a soft blue glow (all
  were flat rings). `all[id].g`, `labelY`, `dist` kept for the tools and the name tags.
- **18, the lit window.** The candle window is the owner's R40 lit window (frame, glazing bars, curtain, warm light); its glow halved.
- **19, props.** Woodpile: R38 front/angled cut-outs, turned to the camera. Kick-sleds (the four on the square and the one by Grandfather's
  bench): the R11 sled cut-outs, side or angled by the view. Fence: the R38 picket-fence cut-out repeated along the old line, following
  the snow. Bridges: shaped wood with the Poly Haven CC0 "Weathered Planks" photo (bevelled deck, stringers, crooked round rails and posts),
  snow on the deck, rails and post caps, drifts at both ends (the GPT bridge pictures are 10 m footbridges; ours are 32 m). The world's
  code props are hidden at run time (world.js untouched). Pictures: `public/img/open/props3/` (manifest says the GPT source of each).
- **5, sinking at the workshop door.** The "slab" was the plough's snow pile in front of the door. That pile moves 0.65 north (shorter),
  and every pile is now ground she stands on (`places.js` `setBanks`, `ground()`), so nobody sinks into one anywhere.
- **30, contact shadows.** One soft oval (`figure.js contact()`) under Ingrid, every villager and the cat; above the plaza disc. The old blob
  was drawn but invisible: its canvas was read as linear colour and came out the snow's own blue-grey (now sRGB). In direct light her
  shadow is a soft long oval away from the light (was her picture laid flat: two thin lines).
- **31, coat colour.** Two causes. (a) The pictures: coat and trousers matched to turn-front by a soft per-region gain
  (`qa/r6b/coat-fix.cjs`, out to `public/img/open/ingrid2c/`, walk.js reads it; coat means now within 2 levels, trousers within 5).
  (b) The light: a billboard's normal pointed at the camera, so the moon and lamps lit her differently from every side; figures now
  have up normals (lit like the snow under them), and Ingrid takes a little less of the lamps' colour.
- **44, name tags through walls.** A tag fades out when the line from the camera to it is cut by a house box (`places.js blocked()`,
  checked six times a second).
- **23 and 26, hover, press, click.** `pick.js`: the hand cursor and a highlight over villagers, signposts and three doors (her house,
  the workshop, the café: invisible hit areas with a warm light on hover); a short squash on press; a click answers at once (a villager
  turns, hops and says a line in a bubble over the head) and she walks there: Grandfather's card opens, the workshop and café open,
  her house's panel opens, a signpost walks her to its place. Grandfather's prompt now from 0.8 (was 0.55). The click goes before the
  camera's tap on the snow, which still works.

Not done here (other rounds' files): the hand mirror's aim ring in `tools.js`; the door prompt distance in `rooms.js` (0.55); open.css has
no hover states for buttons (finding 26's button half belongs to round C).
Checks: `qa/r6b/pick-test.mjs` (17 checks: hover, press, click on Grandfather, the workshop door, a signpost, a snow click, tags behind
houses, one lantern post at the suggestion, no ring or column, markers hidden in three kinds of scene), `qa/r6b/views.mjs` (before/after
views), `qa/r6b/coat.cjs` (coat and trouser colour per picture). Shape scan: 25 bare before (frozen3), 26 now = the same 25 in other
files plus round A's skirt; none in round B's files. Frame rate at 1366 (capped 60): town 57 to 60, valley and ridge 60; draw calls 270 to
297 (all rounds' work).

## Round 6, round C: the screen at 1366x768, the rooms' controls, the failing routes (2026-11-29)
Design audit findings 7, 8, 10, 11, 12, 15, 16, 22, 24, 25, 28, 29, 34, 35 and the four failing routes. Files: `src/open/compact.js`, `open.css` (section "round 6, round C"), `day.js`, `more.js`, `rooms.js`, `rooms.css`, `radar.js`, `tools/screen-check.mjs`; small edits in `src/open/index.js`, `tools/play-open-day.mjs` and in `content/rjukan.content.json` (drafts `open.day.r6c.*`: two need lines, the "show me" line, the café menu). Snapshot before: `_pre-r6c/`. Build `dist-r6c`, served on 5246 (5241 belonged to another session).

| Finding | What changed |
|---|---|
| 7 stacked panels | The notices' lane is a column on one side (left; right when the place card slid left, when aiming, or when the held tool's spot comes under it). It holds the tool card and ONE notice: the newest; the rest wait and come back while alive. It stops above whatever lies below (strip, card, prompt, radar names). With a tool in hand the place card folds to its title. |
| 8 how-to bubble | One design (navy, cyan border). It leaves after any movement (her steps, a click, a trip) or 8 s on screen. It never shows during a card, sheet, room or camera move. The white keys card is gone on computers. |
| 10 cellar button | Lower picture at short screens; the card's buttons pinned inside it. |
| 15 day-end bar | The "saved in the journal" box is the cream mission-box style, in the card's flow. |
| 16 radar names | Tags avoid the strip, the place card, cards, the lane, prompts and the place name. A tag with no free spot is not shown. |
| 22 closing picture | Shown whole; the card scrolls, buttons pinned. |
| 24 find notice | Solid white, navy outlined button. |
| 25 green chips | Navy text on green; dark olive "in the journal" on white. |
| 34 talk card | While a bottom card is open, the strip and the radar names are hidden (the aiming card keeps the strip). |
| 35 place card | One filled action (the one "show me" marked, else one teaching an idea not held). "Free" is said only to screen readers; minutes show. Things here are small tiles. |
| 11 rooms | The next useful action is the one filled button (the lamp before it is on; in the workshop, after a try, the light's path; once solved, the exit). "Leave" is a quiet button in the top corner. A pressed switch shows a cyan inner ring. |
| 12 café board | A chalk menu (Secular One, chalk grain) revealed in a warm pool where the mirror's patch lands; the rest of the board stays dark. |
| 28 dark café | The veil dims less. The mirror is drawn 1.8x (the rule's mirror is unchanged), and it and its stand are drawn again over the veil with a soft glow. |
| 29 hand mirror | The glass shows a blurred, mirrored crop of the room photo (window and lamp) that slides with yaw and tilt, with a bevel rim. The frame has a wooden edge (its outline extruded) between the front and back pictures. |

**Logic.** Hint ladder (more.js): a step also climbs when she fetched what the last step sent her for, or on a second press after "try first". Step 4 has its own "show me" line. The torch line names the glove or the cellar, not "at home". It reaches the top for every idea. Route 4: when she reaches the ledge without crossing the edge (from the cable top, or at an hour when the edge lies at the ledge) and the edge lies within 9 units, it stops her there, then she walks back to the ledge.

**Tests changed** (stale against the deed rule; reasons are in the code comments). Route 10 F1: one "try first" per step, then her own bench mark. Route 8b: "returns" counts as held exactly when both world answers exist (8a already steered the mirror in the shade). Route 1: "busy" read before the 1366 screenshot, and the spot's every frame recorded. Grandfather's size is scaled by screen height: the camera is right, 11.7% of the height at both sizes. screen-check: each radar tag is a panel; talk and bench states added; the ledge with the edge already met; `FORCE_TAG=1` self-test.

**Checks** (headless, muted, two at a time; logs `qa/r6c/logs2/`):
- Routes 1 to 10 at 1366x768 and 1920x1080: all pass. Pass counts: 58, 57, 22, 67, 37, 21, 20, 50, 53, 65.
- The time-lapse: 120 frames, largest step 0.9 m of 69 m.
- Linear game: end reached, 4/4 parts, no errors.
- screen-check: clean at both sizes (15 states each). The self-test fails as it should ("day panel x radar tag").
- Hint-taker: the ladder reaches "show me" 3 times and the top for every idea. It still does not win (observation). Its Grandfather phase stops on a bag click, likely because the torch was not in its bag; not verified.
- After screenshots: `qa/r6c/after/` (1366, plus `-1920`).

**Left for later:** nothing open in this round's list. Round B owns markers and people; round D owns the cellar room (9) and the valley model's look (27).

**Leftovers (same day).** Finding 26, the interface half: every button in the dock, cards, place card, strip, lane, prompts and rooms gets a hand cursor, a cyan ring on hover, and on press 2 px down and darker (120 ms; no motion under reduced motion) (open.css, end). Measured on a place-card button: `qa/r6c/hover-states.png`. Door prompts now appear at 0.8 like Grandfather's (rooms.js). The hint-taker's stop was the player script, not the game: on a full bag it tapped the first option and dropped the small mirror or the torch. It also never did what a hint's step says. `qa/learning-audit/audit-hints.mjs` now keeps the torch and the mirror, does each named step (the glove from behind Grandfather then from aside; the mirror then the torch in the shade; the bench: a guess, then the end of the dashed trace; the mirror's spot on the ring), marks the square before a send, takes the landing-dot help after two misses and Thor's motor after a slide. Result: won on day 1 at 13:55, all five ideas held, no console errors (`qa/r6c/logs3/hints4.txt`). Routes 4 (67/0) and 10 (65/0) at 1366 pass; screen-check clean at both sizes.

## Round 6, follow-up (A and B) (2026-11-29)

Six fixes on round A's and round B's work. Files: `src/look/r8.js`, `src/open/tools.js`, `src/open/props.js` (bridge drifts),
`src/open/pick.js` + `pick.css` (bubble), `src/open/index.js` (name tags, one block). Pictures: `qa/r6d/<view>-before.png` / `-after.png`.

- **1, the pool from far (done).** The white-orange flare at the square's far edge was the three beams' haze seen along their length;
  the column on the forest was the standing glow. A beam now fades when the eye, beyond the pool, lines up with it looking back to the
  mirror (from the side, the ridge and the aiming view behind the mirrors it stays: `aim-lit-after.png`); the standing glow shows only
  when the eye looks down on the pool. Near, 20, 40, 60 m: a warm gold pool on textured snow (`cmp-pool-20m.png`, `cmp-pool-40m.png`).
- **2, the top station (done).** It floated because the slope falls 1.45 units below the front edge. A rock skirt now runs from just
  behind the picture's bottom edge down into the snow (fitted to H(), ends wrapped back into the slope, noise ledges, the wall's own
  sunlit rock photo, snow on ledges). The seams: the terrain noise's hash `fract(sin(dot)*43758)` gave the two cells sharing a corner
  different values on the GPU (compiler folding), so the noise, and the rock layer driven by it, jumped along straight lines; now an
  exact integer hash (`slopeSeams`, terrain only; the noise's random pattern is a new draw). The rock layer's `fract()` jitter is a
  smooth wave and its thin patches less deep. Views: `station-front/-near/-arrive/-ride-after.png`, debug masks `dbg-terrain-grid*.png`.
- **3, aim ring (done).** A soft cyan glow with a soft band at the target's edge, breathing a little (`cmp-ring-zoom.png`).
- **4, bubbles and tags (done).** The bubble is placed by left/top and clamped below the top bar and inside the edges (tail follows the
  head, points up when pushed below it; hidden when the head is far off screen); tags clamped the same way. `qa/r6d/bubble.mjs`:
  before 4/21, after 20/20 at 1366x768 and 1920x1080.
- **5, bridge pad (done).** The white half-ellipsoid drifts are now low ragged snow banks fitted to the ground, ramping from the deck's
  end, edges fading into the snow (`cmp-bridge.png`).
- **6, black house sides (done).** Ingrid's house box (world.js square group) was missed by round 7's walls pass and round A's lift: it
  now has the red-cottage side and back pictures; the other single picture-house boxes on the plain siding get a wall-coloured lift.

Checks: route 1 at 1366 on dist-r6d: 58 passed, 0 failed, no console errors. Frame rate (r6a-fps, low tier, capped, 3 rounds) old/new:
town, valley, ridge, lit square all 60.0/60.0. Not done: the pale lobes on the far upper wall seen from the ridge (r7c's sunlit-picture
edge) and the side view of the station (cards) are unchanged.

## Round 6, fix round Y (people and screen) (2026-11-29)

Eight fixes after the fresh-eyes critic's look at the round B/C build (`C:\Dev\_rjukan-frozen4\qa\critic4\`). Files: `src/open/figure.js`
(a ground glow helper), `more.js`, `day.js` (the mark glow; `dev.set` places the shadow-edge flag), `walk.js`, `pick.js`, `finds.js`,
`rooms.js`, `open.css` (section "round 6, fix round Y"), pictures `public/img/open/ingrid2c/*` (copy before: `qa/r6y/ingrid2c-pre/`),
content `open.day.r6y.talk` (draft). Not touched: `src/look/*`, `src/world.js`, `src/open/light.js`, the R8 lines. Snapshot before:
`_pre-r6e/`. Before / after shots at 1366x768: `qa/r6y/<name>-before.png` / `-after.png` (script `qa/r6y/shots.mjs`).

- **31, the coat (done).** Measured, not guessed (`qa/r6y/coat-hsl.cjs`, coat pixels by round B's mask, mean HSL against turn-front):
  in the pictures the views were already close (hue within 1 degree, worst pose-model-table 3.2); now every picture is within 0.8 degree
  hue, 0.006 saturation, 0.004 lightness (`qa/r6y/coat-hsl-fix.cjs`, a per-pixel hue turn / saturation scale / lightness shift inside
  the mask, `coat-after.txt`). In the game (`qa/r6y/coat-game.mjs`: 12 views shown in turn at one spot): home 3.4-4.7 degrees, ridge in
  the sun 5.8-6.8, the lit square 10.2-12.9 (max 2.3 from the front view there). What still changes is the light, not the view: the
  warm pool turns every view about 7 degrees towards orange (the critic's orange crops mixed old pictures with brown trousers and the
  lit square). Sheets `qa/r6y/coat-<place>-after.jpg`.
- **The flat cyan ring on the mirror ledge (done).** It was the shadow-edge flag (more.js, round C's stop puts the edge at the ledge): a
  level hard ring, always on top. Now a soft cyan light lying on the slope (along H()'s normal, depth tested), faint while she stands
  in it (on the steep slope it lies over her feet); the label stays. The aiming view's mark and last landing are soft glows too (were
  flat rings). `ledge-turned-after.png`, `ledge-glow-after.png`.
- **13, Thor's card hid Ingrid (done).** While a bottom card is open over her feet the walker's camera looks a little lower (the look
  point drops just enough, eased), so she stands above the card; it eases back when the card closes; not while aiming or in a room.
  Thor on the ledge: her feet at y 575, card top 590 (before: feet 616 under the card). `thor-card-after.png`.
- **26, the press (done).** The press rule existed but lost on most buttons: GSAP writes `translate: none` inline on anything it has
  animated (the mute button, cards). Measured with a real mouse down: before, the mute button had no press at all and the critic's
  measure (transform, background) saw nothing; now every tested button reads `translate 0 2px`, `brightness(.86)`, an inner shadow and a
  stronger cyan ring while held (`!important` on the translate; none with reduced motion).
- **10, the cellar picture (done).** At short screens the bench card is two columns: the picture back at 400x250 (was 308x192) on the
  right, the switch, pipes, slider and result on the left. Card 403 px high (was 510), the finish button inside it (676-724 of 768), no
  scroll. `cellar-hit-after.png`.
- **23, clicks (done).** A click on a house (its window, a wall) now goes to that house: her house's window opens her house (from 6 units
  away she walks to her door); a house with no door of ours: she walks to the middle of the side she clicked, a step out (the ochre
  house: she stands at its door). The houses are the walls' own boxes; hover shows the hand only on houses with a door. Villagers
  (plumber, operator, baker, children, neighbour, engineer, café owner) offer "talk to ..." from 0.85 (Grandfather's 0.8, scaled with
  their size in the valley), not while another prompt shows; the button or E makes them answer in their bubble (the engineer and the
  café owner open their door). At 1.6 nothing, as before for Grandfather. `window-far-after.png`, `house-click-after.png`,
  `villager-prompt-after.png`, `qa/r6y/clicks2.mjs`. The critic's "no prompt" for the café owner and the plumber in t1.log was partly its
  script: the café room was still open, so its clicks hit the room's canvas.
- **30, the carter's shadow (done).** The dark copy of the cart picture (hard edges, 82%) is now the picture's outline blurred into a
  soft navy shade, 50%, fading towards its far end, plus the soft contact oval every figure has. `square-lit-after.png`, `cart-close-after.png`.
- **29, the hand mirror edge-on (done, partly from straight behind).** The head's edge is now wood at the back, a dark seam and a bright
  silvered glass layer a little larger than the wooden head, so from the side and from behind a thin pale rim of glass shows round the
  wood; from the front an even rim round the frame. Straight from behind it is still mostly the wooden back picture.
  `ws-solved-after.png`, `ws-edge-after.png`, `ws-front-after.png`.

Checks (private static build `dist-r6y`, port 5295, headless, muted, 1366x768, one at a time): route 8 50 passed, 0 failed; route 10 65
passed, 0 failed; no console errors (`qa/r6y/route8.log`, `route10.log`). screen-check: 14 of 15 states clean; "aim: mirror 3 under
card" fails. The same check on a build that differs only by the snapshot's `src/world.js` and `src/look/r8.js` (the other builder's
files, mid-edit) is clean in all 15 (`qa/r6y/screen-check-cmp.log`), so the aiming view's change comes from those files, not this round.
NOT VERIFIED: 1920x1080 (not run this round); the café with the new mirror rim at its 1.8x size (looked at in the workshop only); the
coat under the other builder's next light changes.

## Round 6, fix round X (the world) (2026-11-29)

Six findings from the fresh-eyes critic on frozen4 (audit findings 14, 2, 17, 6, 36, 5). Files: `src/look/r8.js` (item 9 is new: the
aiming view and the town in it; items 3, 4, 2 and 7 changed), `src/world.js` (streets, snow piles). Switch: `VITE_R8_OFF=9` turns the
aiming view and the square's lamps off. Before build `dist-r6x-pre` (the source as it was at the start), after build `dist-r6x`.
Pictures: `qa/r6x/<view>-before.png` / `-after.png` at 1366x768 (`qa/r6x/views.mjs`), side by side in `qa/r6x/cmp-*.png`.

- **14, the aiming view (done).** The view stood 42 units above the ledge with a 52-degree lens: the square about 95 px wide, the
  mirrors about 20 px. With the mirror at the bottom and the square at the top, the square is largest with the camera behind the mirror
  on the square's line and a long lens; `qa/r6x/aimfit.mjs` searched the orbit cameras that keep all three mirrors clear of the card,
  the dock and the round map (screen-check's own rule) and the square under the title. Now 29 units behind the mirror, 30-degree lens:
  the square about 175 px wide, the mirrors about 60 px. day.js `takeAim` is not changed: r8.js patches `Cam.prototype.orbit` at run
  time and swaps that one call (target 0,-5,-34, r 104, pitch 1.065) for `world.r8.aimView`. **For the owner of day.js:** a plain R8
  line in `takeAim` that reads `W.r8?.aimView` would be cleaner than the patch. The aiming rods (sun's ray, the ray out, the normal)
  keep their old on-screen width (their width follows the camera's distance to the mirror). Streets: ploughed packed snow with wheel
  ruts and soft edges (world.js `rutsTex`), so the town has streets from above. Four street lamps at the square's corners (the world's
  CC0 lamp model, instanced), each with a warm glow that stays a few pixels wide from the ridge and a warm pool at its foot; dimmer by day.
  `aim-before/-after.png`, `aim-after-1920.png`, `aim-lit-after.png`.
- **2, the north wall (mostly done).** The sunlit band was the owner's alpenglow photo under an orange glow: pink-beige, near white,
  blurred 4x far away into smears, and the sky light showed the snow/forest/rock masks' blob outlines. Now, on the north wall's direct
  sun, seen from 16 to 50 units and beyond (near, the snow keeps its photo look, a little less pink): the light is gold, its texture is
  the same photo's light and shade (not its colour), relief from the slope's own angle to the sun and stretched gully noise, and in the
  sun the sky light uses a mean albedo (no blob outlines). The pale ledge rectangle no longer shows in the sun. The shaded part gets a
  little more blue-grey sky light, so the forest's texture reads instead of black. `peaks-*`, `wall-ridge-*`, `peaks-0950-*`. Not done:
  trees or a forest belt inside the sunlit band (a darker forest belt was tried: it brought back a straight top edge and the pale ledge
  rectangle; dropped). In the shade (9:50) the ledge clearing still reads as a pale patch (finding 13's ledge, not this round's).
- **17, 9:00 and 14:50 (done).** The daylight lift started at a third of the day (0 at 9:00, 0.03 at 14:50). It now starts with the sun at
  the horizon (about .35 at 9:00, .5 at 14:50, 1 at noon, 0 from 15:45), and the sky light and the sky's colours follow a
  twilight-weighted day: a dim cold day under a lighter sky; blue hour and night unchanged. `sq-0900-*`, `sq-1450-*`, `sq-1600-after`.
- **6, the top station's rock (done).** The skirt had its own material (the sunlit photo with a self-glow), so it glowed orange. It is now
  drawn with the terrain's own material and carries the terrain's vertex colours sampled under it: the same photos, rock on steep faces,
  snow on ledges, the same light; the join disappears from the ride and the arrival. `station-ride-*`, `station-arrive-*`, `station-near-*`.
- **36, the hand mirror's ray (done).** The ray out is a warm cone from the glass to the spot (its radius), brightest at the glass,
  fading along its length, soft edges (as the torch's beam). The white streak was the ray IN (from the sun): now a faint warm shaft that
  fades away from the glass. `hand-before-clip.png` / `hand-after-clip.png`.
- **5, snow slabs (done).** The plough's piles (world.js) were half-ellipsoids meeting the snow at a right angle. Each is now a drift: the
  same ellipsoid to 0.8 of its radius, then a smooth tail that meets the ground flat at 1.4 (`bankProfile`, exported), an irregular
  outline, the rim's colour toward the ground's. Still a SphereGeometry of 14 instances (props.js finds them). **For the owner of
  places.js:** `bankY` still uses the plain ellipsoid, so at a pile's rim (0.85 to 1.4 of its radius) feet sink up to about 0.7 m into
  the tail; reading `bankProfile` from world.js there makes it exact. `workshop-door-*`, `banks-*`, `cmp-banks-clip.png`.

Checks (dist-r6x, headless, muted): screen-check clean at 1366x768 and 1920x1080 (all states, the aim state's three mirrors and town
target clear: an earlier framing, 14 units behind the mirror, put mirror 3 under the card and was replaced). Frame rate (r6a-fps, low
tier, capped, 2 to 3 rounds), old/new: town, valley, ridge, lit square all 60/60; draw calls +5 to +7; triangles +50k in the town (the
four lamp posts; eight cost 88k and were cut to four). Routes at 1366x768, one at a time: route 1 58 passed, 0 failed; route 4
67 passed, 0 failed; no console errors (`qa/r6x/routes/`).
Not verified: 1920x1080 views other than the aim view; the wall at 9:00 to 10:00 from the ridge.

## Round 8: light from the ground, the world's look, shapes, rooms, story (2026-11-30)
Five builders in parallel, each on its own files (rules `docs/r8/COMMON.md`). Full notes per builder: `docs/r8/a.md` (the light pool, the hit view, the ending), `b.md` (snow, north wall, station rock, first view, town from above; `src/look/r8b.js`, switch `VITE_R8B_OFF=1..5`), `c.md` (bare shapes: cable, cabin hanger, mirror frames, moon, crowd, festival; `src/open/props8.js craft8`), `d.md` (the cellar as a photo room from R37, the valley model with R42 houses, room entry fade, the hand mirror's edge), `e.md` (the opening on the dark square, rule badges on the strip, Ingrid's notebook journal, panel motion, the season dial, Thor's storybook frame). Snapshot before: `_pre-r8a/`. Frozen copy: `C:\Dev\_rjukan-frozen6` (checks in `qa/check6/`).
Thor: owner decision 2026-11-30, keep the cartoon troll; a storybook frame marks him as a choice.
Cost: five Opus builders at once took the 5-hour window to 100% and spent extra usage. Next time: at most two heavy helpers at once, stop at 60%.
