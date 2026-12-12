# Rjukan square hub, round 2: Jonatan's notes on slice 1 (brief, 2026-12-01)

Read first: `docs/square-hub-brief_2026-12-01.md` (the hub decision and v3's loop), `docs/square-hub_2026-12-01.md` (what slice 1 built, files, checks), `docs/v3-vs-open-valley_2026-12-01.md`. v3 live: https://v3--spontaneous-daifuku-fac1fc.netlify.app/rjukan/v3/ , source `C:\Dev\rjukan-v3-3d\flow\` (content `p1.json`-`p4.json`, mechanics `p1.js`-`p4.js`, `core.js`).

## His words, after playing preview 10 (2026-12-01)
"ALL HOUSES ARE 2D + 3D - NO CLEAR AND GOOD ENOUGH DESIGN. ALSO ALL THE DYNAMICS NOT CLEAR... GENERATE INTRODUCTION TO GAME, EXPLAIN WHAT ARE WE DOING, THE EXPERIMENTS ARE NOT GOOD AS WERE IN PREVIOUS EXPERIMENTS, IS GOOD THE WALK AROUND TO GET THE TOOLS SHE NEEDS, BUT INTERACTIONS STILL POOR - LET INGRID/USER CHOOSE 2/3 SENTENCES TO TALK TO THE CHARACTERS, AND HAVE A QUICK 2/3 TIMES INTERACTIONS"

Picture: `docs/hub-r2-house-13.png`. The yellow house has a photo facade on the front and flat painted box sides. It reads as half picture, half box.

## Keep
Walking around the village to fetch the tools she needs. He said this is good.

## The work, most important first
1. **Conversations: 2-3 replies, 2-3 turns.** Every encounter is a short real exchange. The person speaks, Ingrid picks one of 2-3 sentences (in her voice, each different in meaning: curious, doubtful, helpful, a guess), the person answers that sentence, and so on for 2-3 turns. The prediction and the "why" are inside these replies, not separate quiz panels. The person reacts to what she actually chose. Lines are data (one file), drafts for Nitzan. No menus, no "take" buttons.
2. **Experiments as good as v3's.** Play v3 part 1 headless and port the full loop for each task, not a shortened one:
   - the prediction with options;
   - the "before" challenge on the meter ("what will it read?");
   - the hands-on action (drag the meter into place; for the cat, aim the torch beam yourself);
   - the before/after reading shown side by side;
   - "why" with three options and a retry;
   - support after two misses, a challenge after two hits;
   - the evidence going into the journal.
   Compare slice 1 against v3 step by step in the notes, and close every gap.
3. **An introduction that says what we are doing.** Before play: Rjukan, the town in shadow for months, Ingrid's goal (bring sunlight to the square), and how: help people, learn how light works by testing, and fetch the tools around town. Short, shown not read: one character speaking over the dark square, with 2-3 replies for Ingrid. Then a visible "today" list of tasks (people waiting, tools to fetch) so the dynamics are clear at every moment. The existing prologue film or the v3 opening may be reused.
4. **Houses with one clear design.** No mix of photo front and painted box sides. Every house she sees near the square and on her paths is one consistent 3D object: textured on all sides and the roof the 1881 way (facade pictures wrapped onto every face, matched windows, eaves, depth at doors and windows), or a GLB. One style across the village. Smaller village is allowed (decision 2026-11-30): fewer houses, each done right. Picture sources: `rjukan-asset-sources` memory, the Drive ASSET-REQUESTS route (Codex is not on this PC).

## Order
Thin slices, with a preview Jonatan plays after each: (a) the café encounter rebuilt with the conversation grammar and v3's full loop; (b) the introduction and the today list; (c) the houses. Show him the plan in a few lines before (a).

## Checks, rules
As in `docs/square-hub-brief_2026-12-01.md`: routes 1-10 and the five hub players at both sizes, the linear game, the audits (guess, hints, wander), screen and bubble checks, frame rate, a fresh critic before each preview. Still unchecked from slice 1, run first: the linear game, the audits, screen and bubble, frame rate.

Quota only; stop at 60% of the 5-hour window; at most two heavy helpers; kill leftover node/Chrome after stopping a run; headless with `--mute-audio`; previews only.
