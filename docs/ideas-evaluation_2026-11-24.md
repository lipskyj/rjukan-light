# Rjukan open world: evaluation of the ideas inbox, 2026-11-24

Written by an independent evaluator (game designer and physics teacher in one). Read-only job: no code was changed.
Ideas judged: the page "Rjukan Light Ideas Inbox" (https://claude.ai/code/artifact/02b25c6d-dd88-4d36-a605-1202b6afafcc).
Judged against: a 6th grader who runs as Ingrid on 20 January and picks up five ideas about light by exploring, plus one skill (build and explain a working light path somewhere new). Rule above all: she never stops playing in order to learn. Budget: one builder, weeks, plan quota only.
Built state taken as fixed: third-person Ingrid, 20 January, the day loop, the 13 interactions, and the stopped slice (ideas earned by deeds, the torch bench, the steered hand mirror).

## 1. Summary (6 lines)

1. Build one small light rule (`src/open/light.js`: one ray, first thing hit, one bounce) and put two real tools on it: the torch and the hand mirror, aimed freely with the mouse, free of minutes.
2. Then let the town answer her light (cat, cat's eyes, sign, people), add two or three "light jobs" judged by light arriving, and a second bounce in the lit square after the win. That is the missing skill.
3. Drop the wheel of six. Light meter with numbers, camera, prism and binoculars are not built now. The bag with keys 1 to 3 is the wheel.
4. Drop everything that is not light: weather, phone, economy, counters, interiors, jumping, time layers, Vemork water, saboteurs, ferry.
5. Keep what is built: third person (Ingrid is a cut-out, already paid for), 20 January, the people by the hour. Add no new characters and no new cards.
6. The decision that matters most: from now on no interaction gets its own light maths or its own card. Today there are four separate light special cases; a fifth should be refused.

## 2. The table

Ideas: 1 = light travels straight. 2 = the mountain blocks a low sun. 3 = a mirror returns light at the angle it arrives. 4 = the sun moves, the mirror must follow. 5 = some things make light, some only return it. Skill = build and explain a light path somewhere new.
Cost: S = under a day. M = days. L = a week or more.

| # | Idea | Serves which idea, and is it by her own action? | Already in the game? | Cost here, from the code | Risk or tradeoff | Verdict |
|---|---|---|---|---|---|---|
| 1 | Sandbox principle and the six-step loop | All five, if "experiment" and "transform" use real light | Partly. Transform is strong (lit square). Explore and notice are empty (audit) | None by itself | Used to justify volume of content | Keep as the test for each slice |
| 2 | Minimap that reveals as she explores | None directly. Makes finds visible | Radar built. All seven places shown from the start | S: `radar.js` draws from a list; add blips for finds | None | NEXT, with slice 6 |
| 3 | Spontaneous conversations | Carriers only. An idea told is not an idea held | Six people by the hour, idle hint | M per batch. The cost is Hebrew lines: about 360 draft lines are still unreviewed | Talk is telling | LATER |
| 4 | Unexpected events and side missions, as "light jobs" | Skill, 1, 3. She builds a path to a new target | No. Only the baker's window | M: two or three jobs as data records on the ray rule. Each needs a prop, a target, under six lines | Becomes a fetch quest if a dialogue completes it | NEXT (slice 4) |
| 5 | Equipment wheel as a UI | None | Bag: six things, three slots, a tap opens a card | S: keys 1 to 3 and an "in hand" state | A wheel of six demands six real tools | NO to the wheel. Keys in slice 2 |
| 6 | Torch as a free tool | 1 (stops at the first thing), 5. Her own action, anywhere in shade | In the bag. Real only in the 2D bench card. Elsewhere a text line (`tryThing`) | M, shared with row 7 | A three.js SpotLight shines through walls and costs frames. Use a ray and a flat spot | BUILD NOW (slice 2) |
| 7 | Hand mirror as a free tool | 3, 5, skill. Her own action | Baker flash: the spot position is faked (`KITCHEN.x + v * .16`). Steered mirror: a slider of 24 steps to a preset ring | M, shared with row 6. The bounce formula exists three times already | On 20 January the town has no direct sun all day, so the mirror is dead in town until the win. True physics; the world must say it | BUILD NOW (slice 2) |
| 8 | Light meter | None of the five. "Dimmer" and "two mirrors add up" are outside the aim | A sun or shade chip (`litHere`, terrain only) | Numbers: L (needs strengths, angles, areas). Chip with four states (sun, mirror light, torch, shade): S | Numbers invite false precision | NO to numbers. Chip states in slice 2 |
| 9 | Camera and photo challenges | 4, evidence | The edge flag and the last-spot ring do this in the world | M: grabbing the canvas is easy, but pictures in localStorage and "what is in the photo" checks are not | An album replaces looking | LATER |
| 10 | Prism | None of the five | The linear game's part 4 script | S to M to port | A sixth idea dilutes five | NO now |
| 11 | Binoculars, first-person look | 2, as exposure | Wheel zoom, fov 46 to 66 | S for hold-to-look | Nothing to look at yet | LATER. Auto-zoom while aiming covers it |
| 12 | Smartphone | None | Journal, radar and hints exist as HUD | M, a re-skin | None | NO |
| 13 | Accessible buildings | None | The cellar is a card | L each | None | NO |
| 14 | Run, jump, climb | None | Running exists | L: collision is 2D boxes (`collide`), no heights | None | NO |
| 15 | Collectibles with optical properties | 5, by her own action if they answer her torch | Six things. The lamp switch (sign, cat's eyes) | As an inventory: M. As things in town that answer her light: S to M on the ray rule | None | BUILD as world responders (slice 3). NO inventory |
| 16 | Dynamic weather | None | No | M | Random failure in a timed day. Confuses "why did my spot go" | NO |
| 17 | Time progression | 4, 2 | Built: acts move the clock, the sun is real | None | None | KEEP |
| 18 | NPC routines | Carriers | Built | None | None | KEEP, no more |
| 19 | Reputation, community impact | Motivation | Baker remembers. Lit square comes alive. Next-day wait | None | A bar turns it into a score | KEEP. NO bar |
| 20 | Economy, or thanks instead of credits | None | Thanks exist: the wrench is lent, the path is told | None | None | NO economy |
| 21 | Transport: bicycle, more rides | None | Three ways up exist | M each | None | NO |
| 22 | Environmental storytelling | None of the five | Vemork cards | Writing | None | LATER |
| 23 | Unlockable opportunities, dynamic missions | Structure | Built: gate by deeds, forest path, bet first, hours | None | None | KEEP |
| 24 | Persistent world changes | Motivation, 4 | Lit square the next day. The bag empties each morning | S: keep the bag, keep solved jobs | None | BUILD NOW (slice 1) |
| 25 | Multiple solutions | Skill | No. The check is "spot within 60 m, turn only" | Comes free once jobs are judged by light arriving. A relay of big mirrors: L | Two rules side by side for a while | NEXT at hand scale. NO big-mirror relay |
| 26 | Discovery journal | Reflection | Built: held, seen, retry a reason | None | None | KEEP |
| 27 | Panel: sunlight indicator | 2 | The chip | S | None | Slice 2, see row 8 |
| 28 | Panel: people met, discoveries, locations, minutes of sunlight, temperature, warmth, energy | None | Only the count of ideas held | S | Box-ticking and survival friction | NO |
| 29 | Shared light model (the review) | Every tool | Pieces exist, see section 3 | M | Over-building into an engine | BUILD NOW, smallest version |
| 30 | Spine: the noon mirrors as the day's pull, core deeds required | Structure | Built (mission, gate by deeds in the stopped slice) | None | None | KEEP |
| 31 | Benches with a time-lapse | 4, 2, by her choice | "Wait for the sun" at the mirrors. The edge watch | S to M: `spend()` already moves the real sun; needs three framed views | Costs her minutes: show the cost first | NEXT (slice 6) |
| 32 | Encounters as data records | None | 13 interactions are hand-coded in `more.js` and `day.js` | Refactor: L, no gain for the child | Regression of 182 passing checks | NO refactor. New jobs as data |
| 33 | Animals seek sun | 3 as practice, 2 as exposure | Cat's eyes only | S to M: one cut-out cat that chases her spot. Birds on the lit ledge: S | Scale: Ingrid is drawn up to 4.4 times bigger at valley pace | BUILD the cat (slice 3). Birds in slice 6 |
| 34 | Honest optics (lit but dimmer, no warmth) | All | Frost fan, "a mirror in the shade returns nothing" | S: a rule and the chip wording | None | BUILD as a rule |
| 35 | Mentor phone with real-time calls | None | "Keep in the light" | M | Breaks "the clock moves only when she acts" | NO |
| 36 | Hypothesis first ("why no sun?") | 2 | A wrong "light bends" is kept and the plumber answers it | S to M | A why-card before any experience | LATER, only as a kept guess the world answers |
| 37 | Mirror aiming as guess, then test | 3, 4 | Built (bet first, after two blind sends) | S: bet from the first send, rays while turning | None | BUILD NOW (slice 1) |
| 38 | Defaults that conflict with the build: first person, late October, real terrain data, splats for phones | None | Built otherwise | L each. New terrain would undo every tuned hour and place | No learning gain. Late October has the same shaded town | NO change |
| 39 | Expansions: time layers 1911 and 1943, Vemork water path, saboteurs' route, ferry dilemma, delivery runs, town builder, vehicles, radio | None of the five | No | L each | Each is another game. The ferry has real civilian victims | NO |

## 3. The shared light model, for this codebase

**What exists.**
- A real sun: `sunAngles`, `sunDir`, `setSun(day, hour)` in `src/world.js`.
- `isLit(p, dir)`: walks the height function toward the sun. Terrain only. Houses, people and crates do not count.
- `rayTerrain(o, d)`: first hit of a ray with the terrain, in 5 m steps with a fine search. Terrain only.
- `updateMirror(M)`: a true 3D bounce with tilt and turn, an incoming and an outgoing beam, a spot. `aimAt` is its inverse.
- House boxes: `houseAt` holds x, z, width, height, turn, depth. The walking grid in `src/open/places.js` uses them but drops the height.
- Four separate light special cases: the big mirror (real), the steered hand mirror (its own ground march in `more.js`), the baker flash (faked spot), the torch bench (33 rays in a 2D SVG, `bench.js`).

**What the review got wrong for this build.** "Shadow maps answer it for free" is false here. The one shadow map covers the whole valley at about 2 m a texel (4.5 m on the low tier). It cannot be read from script, and a crate or a person is smaller than a texel. A "list of light sources with strengths" is an engine nobody needs for the five ideas.

**The smallest version.** One new file, `src/open/light.js`, about 150 lines:
- `cast(o, d, max)`: the first thing a ray meets among terrain (fine steps for short range), house boxes (add the height back), a short list of people and props as upright cylinders, and movable crates. Returns the point, what was hit, the surface normal.
- `sunOn(p, t)`: `isLit` and no blocker toward the sun within 60 m.
- `incoming(p)`: the directions of light arriving at a point. Sun, if `sunOn`. The big mirror's beam, if she stands in its spot. A set-down torch, if she is in its cone and nothing is between.
- `bounce(d, n)`: the one reflection formula.
- `reading(p)`: sun, mirror light, torch or shade. This is the whole light meter.
- Named receivers (a ring on the snow, a window, a person): `lit(target)` is true when any current spot lands inside it.

It runs on events only: the pointer moved while aiming (at most 30 times a second), the clock changed, a blocker moved.

**What it replaces.** The hand mirror's own march. The faked flash spot. The text answers for the torch and the mirror in `tryThing`. Later the "within 60 m" win check becomes `lit(square)`. The bench card keeps its own 2D tracer: it is tested and it is the first success before the open valley.

**Cost.** M. About two days for the function and a numeric probe, two to three days for the aim control, the camera and the spot.

**Risks.**
- Frame rate. One ray is a few hundred height look-ups, well under a millisecond on a PC. Keep it on events. Add no three.js lights for tools: each big mirror already carries a spotlight. Use flat spots, as `hSpot` does.
- No real Chromebook has been measured in any round. Measure one before slice 2. NOT VERIFIED until then.
- Scale. One unit is 10 m and Ingrid is enlarged at valley pace. Tools work at town pace or standing.
- The mouse already drags the camera. Aiming needs its own mode with a clear way out.
- Long throws leave the screen. Limit the hand mirror to about 60 m; keep the baker flash as a framed scene, now on the real ray.
- A blocker in the big mirrors' beam (the delivery cart idea) is false physics: that beam comes down from the mountainside onto a patch tens of metres wide. Blockers belong at hand scale only.

## 4. Build order: six slices after the stopped slice

| # | What the child can newly DO | Ideas | Cost | How a check proves it works and teaches |
|---|---|---|---|---|
| 1 | See the sun's ray enter the big mirror and a short stub leave it while she turns, and bet from the first send. The ridge is 20 minutes away. Her bag stays overnight. "Keep in the light" is the main button after a hit | 3, 4 | S, one day | `play-open-day.mjs` asserts the two rays are visible during aiming. The audit's guess player (`MODE=guess`) no longer wins on day 1; a player who does the deeds does. Keep this as a standing check |
| 2 | Take the torch or the mirror in hand (keys 1 to 3) and aim it anywhere with the mouse, for no minutes. The spot lands on the first thing in the way. A mirror in shade gives nothing. The chip says sun, mirror light, torch or shade | 1, 3, 5 | M, 4 to 5 days | A numeric probe with 12 fixed cases (ray stops at a house, passes beside it, equal angles within half a degree, no spot in shade). `fps-open.mjs` on the low tier not below today. Teaching: aim moves needed for her second and third target fall against her first (read from the profile) |
| 3 | Make the town answer her light: cat's eyes and the sign shine only under her torch, the candle window shines alone, a cat chases her spot, a villager shields his eyes | 5, 1, 3 | S to M, 2 to 3 days | Each responder is triggered in a route check. Zero cards open in this slice. "Returns" is saved only after she switched her torch on and off on a returner. The responders sit on the fastest route, so the rusher meets them too |
| 4 | Do two or three light jobs in town: find the mitten under the bridge, light the baker's noticeboard round a corner. Set the torch down so it keeps shining, then use the mirror | 1, 3, skill | M, 3 to 4 days | The checker solves each job two different ways. No job can be finished by answering a card. The guess player fails. Under 12 new lines of text in the slice |
| 5 | After the win, walk down into the lit square and use the hand mirror there: it works now, because light arrives. Send it on to a window the big spot does not reach | 3, 5, skill | S to M, 2 days | The transfer bar from round 9 of the plan: a fresh critic playing as an 11-year-old makes the second bounce with no hint and says why the mirror was dead here in the morning |
| 6 | Sit at three benches (square, ridge, cable-car top) and watch 30 minutes of shadow move, cost shown. Find two things between the places (a frozen puddle with the lit peaks in it, birds on the lit ledge) that show on the radar once seen | 2, 4 | S to M, 2 days | The audit's wander player meets at least three finds without tapping a place. An explorer's day ends no worse than a rusher's |

Total: about three weeks for one builder. A slice that needs more than 12 new lines of Hebrew is a card slice in disguise: stop and rethink it.

## 5. What to refuse, and why

1. **A light engine with strengths and a numeric meter.** None of the five ideas needs a number. It costs a week and adds false precision.
2. **The wheel of six, the prism, the camera, the binoculars as tools.** Two real tools beat six scripted ones. The prism is a sixth idea. The flag in the snow already is the photo.
3. **Weather, warmth, energy, minutes of sunlight, "people met 3 of 12".** Friction or box-ticking, no optics. Clouds add random failure to a timed day.
4. **Phone, economy, reputation bar, interiors, jumping and climbing, bicycles, first person, real terrain data.** Each is days to weeks and none lets her do more with light. Ingrid is a cut-out with a run cycle; third person is already paid for.
5. **Time layers, the Vemork water path, the saboteurs' route, the ferry dilemma, the town builder, delivery runs.** Each is another game. The ferry has real civilian victims and has no place in a light game for 6th graders.
6. **More characters, more dialogue, more "why" cards, and any blocker in the big mirrors' beam.** Talk is telling. The cart in the heliostat beam teaches a false picture.

## What works well

- The world keeps its own hours and answers her: the shadow edge she walks onto, the spot that runs away, the frost fan, the baker who remembers.
- The real sun and the real mirror bounce are already in `world.js`; the light rule is a small step, not a rewrite.
- Costs are shown before every tap, running is free, and a lost day keeps the journal.

## Not verified

No play by a real 11-year-old. No real Chromebook. Cost estimates come from reading the code, not from building. The stopped slice was read in the source, not played.
