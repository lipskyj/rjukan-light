# Round 8, builder E: the story's frame and the panels (2026-11-30)

Build `dist-r8e`, port 5315. Pictures in `qa/r8e/` (`*-before` from the reference build frozen5, `*-after` from `dist-r8e`).
Scripts: `qa/r8e/shots.mjs` (before/after views and entrance frames), `qa/r8e/open-timeline.mjs` (the first seconds of a fresh
start with the intro on), `qa/r8e/press.mjs` (the press), `qa/r8e/probe*.mjs` (frame-time probes used to find two slow spots).
Sketches: `tools/r8e-sketches.mjs` writes `public/img/open/journal/*.svg` and their `.webp` copies (the game shows the webp).

## 1. The opening (audit 40)

What changed: the first screen is no longer a white rules card. A fresh start shows the live valley: the camera glides to the far
side of the square and looks back over its dark snow at Ingrid by her door, then pushes in slowly (9 s). A soft vignette and
letterbox, the title at the top, Thor in his storybook frame at the bottom with ONE line (new draft `open.day.r8e.open.line`, id
`#mission`), the start button, and a hand-drawn name tag with an arrow on Ingrid that follows her on the screen. The HUD (strip,
radar, place card, names, notices) waits and comes in when she starts (the strip slides up). With the intro on, the HUD is already
hidden during the camera's way down from above the valley.

The three rules (minutes, the bag of three, a new day) are now small icons sitting on the day strip's top edge (badges: they take no
room in the strip's row, which must not wrap: a first version put them in the row, the row wrapped, and the "talk to the plumber"
prompt then lay over the bag in route 1), each appearing when it first matters:
the clock icon by the hour after the first minutes are spent, the bag icon by the bag when it is first full, the loop icon by the
day number when day 2 begins. Each pops in with a one-line tip (the existing texts `intro.r1..r3`) that leaves by itself after 6 s,
or at once when a card, sheet, room or camera scene comes. The icon stays (its rule on hover and for screen readers). Remembered in
the day's save (`S.tips8`), so a reload does not repeat them; a restart does.

Kept for the routes: `?intro=0` and `?fresh=1` work as before; the opening is still `#sheet` with `#mission` and
`[data-act="start"]`. (`.d-rules` is gone from the first screen; route 1 only printed its count.)

Files: `src/open/day.js` `intro()` and new `endOpening()`; `src/open/compact.js` (`rules()`, the early HUD hold at boot);
`src/open/open.css` (round 8, E section); content drafts `open.day.r8e.*`.
Pictures: `first-before.png` / `first-after.png` (`?intro=0`), `open-1..6-before.png` and `open-1..6-after.jpg` (intro on).

## 2. The journal (audit 43)

Ingrid's notebook: two paper pages with ruled lines and a spine. Right page: the heading in the project's hand font (Amatic SC,
which has Hebrew), and the five ideas as named slots (new draft names `open.day.r8e.j.name.*`), each with a sketch: faint pencil
while not found, darker pencil when only seen, ink and colour once held. An idea held since the last look fills in when the journal
opens (pencil to ink, its name written in). Left page: what she tried, plans, ideas for the way, and the places as small sketches
(found ones in ink with their names, the others a faint pencil outline). Opens like a book (the left page swings open from the spine),
closes towards the spine.

Kept: `.d-idea`, `data-idea`, `data-state="held|seen"`, `.d-note`, `.d-plan-j`, `#jSug`, `#jPlaces` (its text still lists every place
found), the close button `[data-act="close"]`, Escape and the click outside.

Files: `src/open/day.js` `journal()` (+ `jAsset`); `open.css`; 15 sketches in `public/img/open/journal/` (`idea-*.webp`, `place-*.webp`,
116 KB in all with their SVG sources). Pictures: `journal-empty-before/after.png`, `journal-two-before/after.png`.

## 3. Panel motion (audit 38)

- Talk cards: rise and fade in over 220 ms from the speaker's side (x 26 px, y 8 px); the portrait comes up with a small spring
  (260 ms). Leaving: a copy fades down in 140 ms (the real card is gone at once, so nothing waits on it). Frames:
  `card-open-1..3-before/after.jpg` at 0, 100, 200 ms after the card went up.
- Journal: opens like a book (220 ms + the page 500 ms), closes towards its spine in 200 ms. Other sheets keep their rise and fade
  down in 160 ms.
- Day strip: slides up (450 ms) when it comes back after the opening and after the ending's camera rise; its upper rows open upward.
- Notices: slide into the lane from its side (240 ms, CSS).
- All off with reduced motion. Every GSAP tween clears its inline styles at the end (no `translate: none` left on what it animated).
Files: `src/open/compact.js` (`motion()`), `open.css`.

## 4. The season wheel (audit 48)

A real dial: twelve months round it (June at the top, December at the bottom, clockwise), the game's months (September to April)
on a warm band, summer pale. The child drags the hand anywhere on the dial (mouse, trackpad) or uses the arrow keys (up/right turn
it on, down/left back, Home/End); it snaps to the same 15 half-month stops. In the middle the noon sun stands over a horizon at its
real height for that date (the world's own sun at 12:00), with the number ("8° above the horizon" in mid December). The range input
`#xMonR` stays (same values, same `input` event, same ids) for the keyboard and the routes; it is invisible over the hub. During the
playback after the commit the hand turns with the months. Nothing says sun or shade in the square before the commit.
Files: `src/open/more.js` (`doWheel` ask/play, `dialSVG`, `dialTo`), `open.css`. Pictures: `wheel-before.png`, `wheel-after.png`.

## 5. Thor's storybook frame (owner's decision on audit 39)

Thor stays the cartoon troll; his picture is unchanged. Wherever he appears (the opening, the ledge and every talk card, the late
card, the end-of-day sheet, his hint line) he stands in one frame: a paper tint and a hand-inked double line with small corner marks
(`public/img/open/journal/thor-frame.webp`, from `thor-frame.svg`), as a CSS border image. In the frame his pompom no longer bobs:
measured, its endless repaint dragged the shadowed panels round him over the live valley (probe: 38 fps without, 1 to 21 with).
Picture: `thor-ledge-before/after.png`.

## Checks (own build dist-r8e, headless, muted; the machine was shared with other builders' runs, so timings are noisy)

- At 1366x768: route 1 58 passed, 0 failed (final run); route 2 57 passed, 0 failed; route 8 50 passed, 0 failed.
  (frozen5 route 1 for reference: 58 passed, 0 failed.) Logs `qa/r8e/route1.log`, `route2.log`, `route8.log`.
- Route 1, first run: crashed when the "talk to the plumber" prompt lay over the bag: the first version of the rule icons sat in the
  strip's row and made it wrap. Fixed (badges on the strip's edge; the strip stays one row, 58 px high, with two badges up: qa/r8e/rules.mjs). A second run had 57 passed, 1 failed: "the 20 minutes play as a time-lapse"
  read busy=false; the slide itself was smooth (73 frames, largest step 2.5 m of 68 m). That check reads "busy" after a screenshot;
  on a loaded machine the 3.6 s time-lapse had ended (the route's own comment says the same happened at 1366 in round 6). My items do
  not touch the time-lapse. The final run: 58 passed, 0 failed.
- Route 6 (not mine to run) crashing on the shared build because the plumber prompt covers the torch slot: that is the same failure my
  first rule-icon version caused (the strip wrapped to two rows, its bag moved up under .d-near-who). It is fixed in src/open/compact.js
  (badges, absolute, on the strip's top edge) and open.css (.d-rule8 position:absolute). A shared build made before about 15:00 has the
  old version: rebuild. Panel motion does not move the prompt or the bag (it animates cards, sheets and lane notices; the strip only
  when it comes back after the opening or the ending).
- screen-check: 1366x768 15 of 15 states clean; 1920x1080 15 of 15 clean (`qa/r8e/screen-check.log`, `screen-check-1920.log`, shots
  `qa/r8e/screen/`).
- Press (`qa/r8e/press.mjs`, real mouse held down): 1366: 4 of 4, 1920: 4 of 4 (start button in the opening, mute, journal, Thor's talk-card button
  after its new entrance): translate 0 2px, brightness .86, inset shadow; every button I animate is left with no inline style. The mute
  button still carries an inline "translate: none" from the HUD's start tween in index.js (not mine); the press wins over it (6Y's
  !important rule).
- Fresh start with the intro on: `open-1..6-after.jpg` (1366) and `open-1..6-after-1920.jpg`, every 1.6 s from the moment the valley
  is built (the page's main thread is busy for 9 to 34 s before that on this machine). 0 to 3 s the camera comes down over the
  valley with the HUD held back; then the title, Thor and his line; the camera at the square with Ingrid.
- Entrance frames (screencast, frames nearest 0/100/200 ms after the panel went up): card `card-open-*-after.jpg` (0 ms nothing,
  100 ms half in from the right, 184 ms nearly full), journal `journal-open-*-after.jpg`.
- Frame time: two slow spots found and fixed by measurement (`qa/r8e/probe4.mjs`, `probe5.mjs`, `probe6.mjs`): Thor's frame as an SVG
  border image with filters (the frame is now a webp, no `fill`, no rotate, no filter), and his pompom's endless bob inside the frame
  (38 fps without, 1-21 with). The journal's first opening still has one long frame (about 0.25 s on this loaded machine; later
  openings 24-37 ms; frozen5's journal 60 ms); the sketches are rasters, decoded 5 s after the start.

## Not done / not verified

- The tips' Hebrew is the existing rule texts (intro.r1..r3); new lines are drafts under `open.day.r8e.*` (not seen by Nitzan).
- The rules' third tip (a new day) was not seen in a picture: it shows when day 2 begins (route 2 passes through it; no screenshot).
- Ingrid is small in the opening's first frame (about 30 px); the push-in brings her to about 45 px. A closer camera puts the square
  behind the camera; I chose to show the square.
- The journal's first-open hitch (above) is NOT fixed.
- Season wheel by hand (qa/r8e/wheel.mjs): 8 of 8: a mouse drag to October and on to March, a press on the summer side goes to the
  nearest end, arrow up/right/left and End, nothing says sun or shade and the valley's sun does not move before the commit, the noon
  height changes (8 deg in December, 34 in April). That page showed one page error "Cannot read properties of undefined (reading 'copy')"
  after the script teleported her to the ridge; none of my changed code calls copy; routes 1, 2, 8 had no console errors. NOT traced.
- Frame rate against frozen5 (tools/r6a-fps.mjs): NOT VERIFIED. The run failed on a page-load timeout (machine shared); stopped at
  the coordinator's quota limit. My changes do not touch the 3D world; the tool measures world views with no panel open.
- Thor's pompom no longer bobs inside his frame (a choice made for frame time; the drawing is unchanged).
