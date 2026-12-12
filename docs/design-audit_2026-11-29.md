# Design audit (fresh-eyes critic, 2026-11-29)

Build: frozen copy C:Dev_rjukan-frozen3 (the build Jonatan played). Evidence: C:Dev_rjukan-frozen3qadesign-audit (180 screenshots, crops, findings.json, scores.json). Page with pictures and his picks: https://claude.ai/artifact/VG6RJNzjYPF4jfp2FJeFzQ (picks in the page db, collection picks).

Overall 4.5 of 10. The game has the parts of a finished product (photo-real rooms, good house fronts, a consistent character set, a working interface system) but the picture a child actually sees most of the time is a dark empty valley with giant yellow markers, stacked panels and a sun patch that looks like a white hole. It does not yet meet the bar; the light, the mountain, the markers and the 1366x768 layout have to be fixed before anything else.

## Scores
- world: 4. House fronts and the power station are crafted, but the mountain wall, the snow noise, the night-like noon and the white light patch make the valley read as a prototype.
- people: 6. Clean photo-real cut-outs in one style with a readable walk, but small on screen, with no contact shadows and a coat that changes colour.
- interface: 5. One navy-and-gold system with correct right-to-left text and 44 px targets, undone by panels that stack and overlap at 1366x768, no hover response and weak hierarchy.
- rooms: 6. The workshop and cafe photographs are the best pictures in the game, but the cellar is a diagram, the controls do not belong to the rooms and the cafe success cannot be seen.
- motion: 4. The walk and the time-lapse work, but panels have no entrance, rooms assemble in pieces and the light itself never feels like light.
- story: 4. A rules card for an opening, a cartoon troll among photo people and a distant eight-second fly-over for an ending; only the closing picture has feeling.
- consistency: 4. Three picture languages, two how-to bubbles, three places for speech, three portrait styles and a different primary button colour by screen.
- shapes: 3. Flat yellow rings and columns dominate every screen, and the window, woodpile, sled, fence, bridge and model houses are bare geometry (25 bare shapes in the scan).

## Already great
- The workshop and cafe rooms: photo-real, warm, with the engineer and the cafe owner as real characters and clear gold and cyan rays (35-workshop-solved.png, 46-cafe-solved.png).
- The house fronts and the power station: the white workshop house, the cafe front, the Vemork hall with lit windows and the snow-laden spruces beside it (30-workshop-door.png, 88-power-station.png).
- Ingrid and the villagers as a set, the cat, and the closing picture of Ingrid facing the lit square (m-walk-2.png, 24-cat-chasing-spot.png, 84-our-way-1920.png).

## Findings (most damaging first)

1. **Mirror light is a flat white hole** (must, world, large; 71-aim-hit-timelapse-2.png)
   When the mirror light reaches the square it is drawn as a pure white area with one hard curved edge: no warm colour, no soft falloff, the snow texture and footprints vanish inside it, and nothing in it throws a long shadow. The beam from the mountain is a flat grey-white stripe. It reads as a hole in the picture, not as sunlight.
   Fix: Draw the patch as a warm additive pool on top of the snow (cap the brightness so texture, tracks and sparkle stay visible), give it a 2-3 m soft edge, tint it slightly gold against the blue shade, and let people, benches and the cart throw long blue shadows inside it. Make the beam a soft cone that fades with distance.

2. **North wall looks like a dark blur** (must, world, large; 48-square-look-at-peaks.png)
   The mountain above the town is a near-black mass with a pale pink cap. The lit part is painted with soft blob-shaped patches whose edges show like jigsaw pieces, and the texture has rectangular seams. This is the view the game sends the child to ("the peaks are painted gold: there is sun up there") and it is the weakest picture in the game.
   Fix: Give the wall one continuous higher-resolution rock-and-snow texture with relief, light it with the real sun direction instead of overlaid masks, and stand tree cut-outs on it down to the forest line so it has scale.

3. **Blue pixel noise on the snow** (must, world, small; 78-next-to-cart.png)
   Square blue pixel blocks are scattered over the snow wherever the ground is lit or seen close: it looks like a broken texture, and it shimmers as the camera moves.
   Fix: Replace the speckle layer with a filtered, mip-mapped snow detail texture (or remove it) and check that no texture on the ground uses nearest-pixel sampling or alpha dithering.

4. **Huge flat yellow rings and columns** (must, shapes, medium; 14-day-strip-open.png)
   Every place is marked by a flat matte-yellow ring several metres wide on the ground and a see-through yellow cylinder rising to the top of the screen. They are plain code shapes, they are the largest and brightest things in almost every screenshot, they cut through trees and tree pictures show inside them, and they stay on during the ending.
   Fix: Replace with a small crafted marker that belongs to the world (a lantern post, a flag on a pole or a soft glow on the snow about one metre wide), shown only for the suggested next place, and hidden in every cinematic moment.

5. **Ingrid sinks into the ground slab** (must, people, small; 30-workshop-door.png)
   At the workshop door Ingrid is hidden up to her shoulders by a raised flat grey slab: only her hat shows. The slab itself is a flat grey polygon with a hard tan edge lying on the snow.
   Fix: Make the paved area follow the ground height (or lift Ingrid onto it), and give it a snow-and-cobble texture with a soft edge.

6. **Cable station stands on a brick wedge** (must, world, medium; 50-cable-ride-mid.png)
   The top station sits on a bare brick-textured block that hangs off the slope like an upside-down pyramid, tilted against the ground. "Look at the valley from above" then puts the camera against that block: orange bricks fill two thirds of the screen (54-cable-top-cross-section.png).
   Fix: Cut a level terrace into the slope, stand the station on a stone foundation that meets the ground on all sides, and move the look-out camera in front of the building.

7. **Three stacked panels cover the play** (must, interface, medium; 23-hand-mirror-angles.png)
   With a tool in the hand the top centre holds the tool card, a find notice and the how-to bubble, 470 px tall together. With "show the angles" open they sit on top of Ingrid and of the light spot she is aiming, so the child cannot see what the mirror is doing.
   Fix: One message at a time in one lane: dock the tool card to the day strip at the bottom, queue notices, and never place a panel over Ingrid or over the spot of a held tool.

8. **How-to bubble never leaves** (must, interface, small; 50-cable-ride-mid.png)
   The "walk with W A S D" bubble stays at the top centre for the whole session if the child moves by clicking: over cut-scenes, the cable ride, Thor, the cellar bench and the aiming view. It also comes in two designs (navy with a cyan border, and white) with two different texts.
   Fix: Show it once in one design, remove it after the first movement of any kind or after 8 seconds, and never show it while a card, a room or a camera move is on.

9. **The cellar is a diagram on a card** (must, rooms, large; 27-cellar-bench-before.png)
   The first experiment a child is sent to (the torch in the grocery cellar) is a flat navy drawing of a wall, a torch and a crate inside a white card that floats over the street. The workshop and the cafe are photo-real rooms; this one is a form, and the child never enters a cellar.
   Fix: Build the cellar as a third photo-real room in the same system as the workshop: a dim stone cellar picture, the torch, crate and pipes as cut-outs, the light drawn on the wall.

10. **Cellar: finish button cut off** (must, interface, small; 29-cellar-bench-hit.png)
   At 1366x768, once the result lines appear, the card grows past its box and the "we are done here" button is cut in half by the card edge. At 1920x1080 it fits.
   Fix: Limit the picture height at this screen size or let the card scroll, and keep the button row pinned inside the card.

11. **The only bright button is "exit"** (must, rooms, small; 32-workshop-before.png)
   In the workshop, the cafe and the model the one filled gold button is "leave". The real actions (turn the mirror, switch the lamp, show the light path) are up to twelve identical outlined pills in one row. A child's eye goes to the exit first.
   Fix: Make the next useful action the one filled button (the lamp before it is on, "show the light path" after a try), and move "leave" to a quiet outlined button at a corner of the room.

12. **Cafe: the lit menu board stays black** (must, rooms, small; 46-cafe-solved.png)
   The cafe owner says "The board is lit! Now everyone can see the menu", but the board is still a black rectangle with a faint halo around the blue mark. No light pool, no menu. The success cannot be seen.
   Fix: Put a warm light pool on the board where the ray lands and let it reveal chalk writing (the menu), with the rest of the board staying dim.

13. **Mirror ledge: steep slope, leaning trees** (must, world, medium; 65-mirror-ledge-turned.png)
   On the mirror ledge a small turn of the view shows a 35-degree bare slope with every tree leaning with the ground, a rectangular darker patch in the sky, and the giant ring smeared down the hill. Thor's card then covers Ingrid up to her hat on a tilted world (66-thor-at-mirrors.png).
   Fix: Stand trees upright, flatten a real ledge around the mirrors, limit how far the view can turn here, and fix the sky seam.

14. **Aiming view: a field of tiny boxes** (must, world, medium; 69-aim-screen-before.png)
   In the main task the town is seen from the mountain as hundreds of identical dark boxes on a pale sheet. The square the child must hit is about 60 px wide, the three mirrors about 20 px each, and the ledge is a brown photo patch with a visible rectangular edge inside the black forest.
   Fix: Frame the view closer and lower so the square fills a quarter of the width, show the square's real houses there, enlarge the mirrors or add an inset of them, and blend the ledge into the slope.

15. **Day-end card has a broken bar** (must, interface, small; 99b-day-end-sheet.png)
   On the end-of-day card a dark navy bar with a gold border lies across the top of the text. It sticks out to the right edge of the card, covers the bottom of Thor's picture, and its text is grey on navy. On the first card the same box is cream with navy text.
   Fix: Give this box the same cream style and width as the mission box on the first card, below Thor's name.

16. **Radar name tags cover the day strip** (must, interface, medium; 02-first-view.png)
   At 1366x768 the name tags that float to the left of the round map lie on top of the day strip (the word "day" is hidden, and on the aiming view the hour is cut to "13": 69-aim-screen-before.png, region 1020,695,1175,735), on the last row of the place card (12-next-to-plumber.png, region 1130,540,1280,575) and on talk cards. The project's own overlap check reports "clean" because these tags are not on its list.
   Fix: Keep the tags inside the map (show a name on hover or for the suggested place only), or reserve a lane for them above the strip; add them to the overlap check.

17. **The town at noon looks like night** (must, world, medium; 94-town-north-looking-south.png)
   At 12:30 the valley floor is deep navy, every window glows and the snow is dark blue, while the peaks are in full sun under a flat saturated blue sky. Shade in daytime is drawn as night, so the mirror light cannot read as "daylight arrives". The town also looks the same at 9:00 and at 14:50 (98-square-1450.png): the day has no visible passage.
   Fix: Grade the shaded town as a bright cold winter day (lighter ambient light from the sky, dimmer windows, pale sky), and let the light warm and the sky change through the day to a real blue hour at the end.

18. **Ingrid's window is a blank yellow rectangle** (must, shapes, small; 02-first-view.png)
   The "pale light in the upper window" of Ingrid's house is a plain flat yellow rectangle with no frame bars and no picture, with a round glow around it. It is the brightest thing in the first view, so it is the first thing the eye lands on, and it is a placeholder.
   Fix: Use a picture of a lit window with glazing bars, a curtain and a candle, like the other windows on the same house.

19. **Woodpile, sled, fence, bridge are code shapes** (must, shapes, medium; 02-first-view.png)
   Several props are untextured or barely textured geometry: the woodpile is an orange ribbed slab with a flat cream board on top, the kick-sled is thin black and orange sticks, the fence is plain brown bars, the bridge south of the square is a flat grey deck with black box rails. The shape scanner lists 25 bare shapes in the source (festival items, square lamp parts, cable car parts, crowd capsules, model houses).
   Fix: Replace each with a clean cut-out or a library model (a real log stack, a Norwegian kick-sled, a snow-capped fence, a stone bridge).

20. **House sides are black; one house floats** (must, world, medium; 78-next-to-cart.png)
   Several house boxes have unlit, untextured black side walls that show as black bands beside the painted front. The ochre house by the cart ends above the snow with a see-through band under its corner.
   Fix: Texture and light the side walls like the fronts, and sink every house a little into the ground with a snow skirt at its base.

21. **The ending is a far, cold fly-over** (must, story, large; 82-ending-rise-2.png)
   The ending is about eight seconds of the camera rising behind the town: the people are too small to see, the town is rows of repeated boxes, the light is a white oval with three white lines, and the place tags, yellow columns and the footer stay on screen. Then a white summary card. It does not feel earned.
   Fix: Start the ending low in the square among the people stepping into the warm light (faces, long shadows, the cafe table), hide all tags and markers, and only then rise.

22. **Closing picture cut to a strip at 1366** (must, interface, small; 84-our-way.png)
   On the "our way" card at 1366x768 the closing picture is cropped to a 155 px strip of roofs: Ingrid and the villagers standing in the light, the whole point of the picture, are cut off (they show at 1920x1080: 84-our-way-1920.png). The heading "our route" at the bottom has nothing under it, and the card does not scroll.
   Fix: At this screen size show the whole picture first as its own step, or put it beside the text; let the card scroll if anything is below the buttons.

23. **Clicking people and doors does little** (must, interface, medium; 10-next-to-grandfather.png)
   The cursor stays an arrow over every villager, door and object. A click on the cafe door from four steps away walks Ingrid past the door line out of sight with no prompt; a click on the cafe owner or the plumber gives no talk prompt; a click on the lit window sends her round the back of the house. Only the grandfather answers, and his prompt appears only within about half a step (nothing at one step: 10-next-to-grandfather.png).
   Fix: Make people and doors click targets: a hand cursor and a soft outline on hover, a click walks her there and opens the prompt, and prompts appear from two steps away.

24. **Find notice has an invisible button** (must, interface, small; 20-ridge-arrive.png)
   The find notice is a see-through white card: Ingrid shows through it, and its second button ("what is it?") is white text on white, about 1.1 to 1.
   Fix: Make the notice a solid card and give the button the outlined navy style used on other white cards.

25. **Green chips fail contrast** (must, interface, small; 16-journal.png)
   The green section chips carry yellow or olive text: "what is here" is #ffc94a on #b0bc22 (about 1.4 to 1), the journal headings are #8a6400 on #b0bc22 (about 2.6 to 1). Both are far under the 4.5 to 1 needed for 14 px text.
   Fix: Use navy #17365e text on the green chip (about 6 to 1).

26. **No hover or press response** (should, interface, small; 02-first-view.png)
   Buttons look identical at rest, under the mouse and while pressed (same fill, border and position; measured on place-card rows, the gold "take" buttons, the journal, help and sound buttons). The open-valley styles contain no hover rule. On a mouse-and-trackpad product nothing confirms "this can be clicked".
   Fix: Add a hover state (lighter fill and border), a pressed state (2 px down, darker) and a 120 ms transition to every button style.

27. **Valley model overflows the workbench** (should, rooms, large; 37-valley-model-marked.png)
   The valley model is wider than the table it should stand on and is cut by the left edge of the screen. Its houses are plain coloured boxes with dark wedge roofs, its "sun" is a cone on a bent stick, its sides are a noisy grey pattern, and it has 13 buttons in two rows with two gold ones.
   Fix: Scale the model to sit on the bench as a crafted plaster-and-wood object (painted houses, a small brass lamp on an arc), and cut the controls to the three tools plus one main action.

28. **Cafe in the dark: mirror not visible** (should, rooms, small; 43-cafe-before-lamp.png)
   Before the lamp is on the whole photo is dimmed evenly, so the mirror on its stand (about 40 px) disappears. The child sees six numbered dots and no mirror to move.
   Fix: Dim the room less (about 60 percent), keep a rim light on the mirror and its stand, and make the mirror about twice as large.

29. **The hand mirror is a grey slab** (should, rooms, medium; 32-workshop-before.png)
   In the workshop the mirror that the whole task is about has a flat grey face with no reflection, and seen from the side or back it is a plain brown paddle shape.
   Fix: Give the glass a faint reflection of the lamp and window that slides as it turns, a bevelled frame, and a real side and back picture.

30. **Nobody touches the ground** (should, people, small; 09-square-place-card.png)
   In the shade Ingrid and all villagers have no contact shadow, so they float on the snow. In the sun Ingrid's shadow is two thin grey lines (20-ridge-arrive.png, region 560,440,720,510), and the carter's is a hard black cut-out shape lying beside him (74-square-lit-one-mirror.png, region 990,370,1120,415).
   Fix: A soft dark oval under every figure in the shade; in light, a blurred shadow made from the figure's own picture, stretched along the ground.

31. **Ingrid's coat changes colour** (should, people, small; 05-walk-toward-camera.png)
   Walking sideways her coat is crimson and her trousers navy; walking toward the camera the coat is orange and the trousers grey-brown. She changes colour each time she turns.
   Fix: Match all of her pictures to one reference (same coat red, same trousers), by regenerating or by colour-grading the set.

32. **The square is a wide empty field** (should, world, medium; 09-square-place-card.png)
   From Ingrid's side the square is a dark empty plain with the houses as a thin row far away. Ingrid is 116 px tall on a 768 px screen (15 percent), villagers 75 to 90 px, the cat 42 px. Nothing stands in the middle distance, so the place has no scale or warmth.
   Fix: Bring the camera closer and lower in town (Ingrid about a quarter of the height), and furnish the square: lamp posts, snow piles, the stall, benches near the path.

33. **Cafe front is a pasted photo** (should, world, small; 47-outside-cafe.png)
   The cafe front shows a thin white outline along its sides and a jagged strip of bright photo snow along its base, lying on the darker game snow. It reads as a sticker.
   Fix: Trim the fringe and the photo's own snow from the cut-out, and cover the base with a low snow bank in the game's snow colour.

34. **Talk card lands on the day strip** (should, interface, small; 11-grandfather-talk.png)
   A villager's talk card opens on top of the day strip with the strip showing from behind it ("9:0" beside the portrait), and the round portrait overlaps the radar name tags.
   Fix: Hide the day strip and the radar tags while a talk card is open.

35. **Place card is a wall of equal pills** (should, interface, small; 12-next-to-plumber.png)
   A place card shows three to five outlined rows of the same weight, each with the same "costs no time" chip (seven times on the home card). Nothing says which one to try first.
   Fix: Show a cost chip only when an action costs minutes, mark one suggested action as the filled button, and group "take" items as small tiles.

36. **Torch and mirror light are yellow sticks** (should, motion, medium; 22-hand-mirror-spot-on-ring.png)
   The torch beam and the hand mirror's ray are flat yellow lines with a small white oval at the end. Nothing they touch gets brighter, there is no cone and no glow.
   Fix: Draw a soft cone from the torch and a warm pool that really brightens the surface it lands on; draw the mirror's ray as a faint shimmer and put the effort into the spot.

37. **Rooms assemble piece by piece** (should, motion, small; m-ws-enter-1.png)
   A quarter of a second after entering the workshop the screen is flat navy with the buttons, an empty portrait circle, a blank grey board and the mirror hanging in space. The photo arrives after them.
   Fix: Hold a short fade from the street until the room photo and portrait are decoded, then reveal the room and its controls together.

38. **Cards and the journal just appear** (should, motion, small; m-card-open-1.png)
   Talk cards, the journal and the day strip are fully on screen in the first captured frame (200 to 250 ms) with no visible entrance; the frames 150 ms apart are identical. For a product whose signature is motion design the panels have none.
   Fix: A 200 ms rise-and-fade for cards from the speaker's side, the journal opening like a book, the strip sliding up; all off under reduced motion.

39. **Thor is a cartoon among photos** (should, story, medium; 01-first-card.png)
   Thor is a green toy-style troll with sunglasses. Every other character is a photo-real person, and on the ledge he stands on top of a white card over a photo-real slope. As drawn now it looks like art from another product.
   Fix: Either remake Thor in the photo-real set (a carved wooden troll figure, lit like the villagers), or give him his own storybook frame everywhere so the difference is a clear choice.

40. **The first card is a rules sheet** (should, story, medium; 01-first-card.png)
   The first thing a child meets is a white card with a mission line and three rules about minutes, a bag and a new day, over a blurred scene. Nothing shows the dark square or why light matters. (The start address used for this audit switches the opening film off, so the film itself was not judged.)
   Fix: Open on the dark square with Ingrid and one line from Thor, show the three rules as small icons on the strip when they first matter.

41. **Three bubble places, three portrait styles** (should, consistency, small; 15-help.png)
   Speech sits bottom-centre outdoors, top-centre in the workshop and top-left in the cafe. Portraits are a round face photo outdoors and in rooms, a tiny full-body figure on the help card, and a cartoon for Thor. The aiming card moves to the left side while every other card is bottom-centre.
   Fix: One place for speech per kind of screen and one portrait style (round face) for every person.

42. **Diagrams are a third picture language** (should, consistency, medium; 59-ridge-side-view.png)
   The side view of the valley, the cellar drawing and the angle picture are flat pale-blue vector diagrams in white cards, beside photo-real rooms and a 3D valley. Three picture languages in one game.
   Fix: Draw the diagrams in one hand-drawn notebook style that matches Ingrid's journal, or show the side view as a real 3D cut of the valley.

43. **The journal is a white form** (should, interface, medium; 16-journal.png)
   The journal is a white sheet with five identical empty boxes saying "not found yet", green chips and a close button. It is the thing the child builds across the game, and it has no pictures, no idea names and no feeling of a notebook.
   Fix: Make it Ingrid's notebook: five named slots with a faint drawing that fills in when the idea is found, and the places as small sketches.

44. **Name tags show through walls** (should, world, small; 93-town-east-street.png)
   Place name tags are drawn on top of everything, so standing by a house the tags for the square, the cellar and home float across its wall.
   Fix: Hide a tag when its place is behind a building, or pin it to the screen edge with an arrow.

45. **Cable car is tiny on a hairline** (should, world, medium; m-ride-1.png)
   During the ride the cabin is about 40 px on a one-pixel black line, on a lattice tower with no cable wheels to see. The child is asked to tap at the moment it leaves the shade and can hardly see it.
   Fix: Follow the cabin closer (three times larger), draw the cable with thickness and sag, and show the shade line crossing the cabin.

46. **Radar is hard to read on the mountain** (should, interface, small; 56-ridge-view.png)
   On the ridge and the ledge half the round map is solid navy with all place dots squeezed on its rim, and the tags pile up beside it. The dots are 22 px targets that sit almost on top of each other.
   Fix: Zoom the map out on the mountain so the town and the ledge are both inside it, and space the rim dots at least 44 px apart.

47. **Eleven text sizes, five weights** (nice, interface, small; 14-day-strip-open.png)
   One screen uses text at 14, 15, 16, 17, 18, 19, 20, 21, 22, 23 and 34 px in weights 400 to 900. The fonts are Secular One and Assistant, not the network's Anomalia and Ploni (Assistant is the listed stand-in). No text is under 14 px.
   Fix: Fix four sizes (15, 17, 21, 34) and two weights, and switch to Anomalia and Ploni when the font files are available.

48. **The season "wheel" is a slider** (nice, interface, medium; 61-season-wheel-month-set.png)
   The action is called "turn the season wheel" but the control is a plain slider with three small month marks. Nothing turns.
   Fix: Draw a real dial with the twelve months that the child turns, with the sun height shown on it.

49. **Interface does not grow at 1920** (nice, interface, small; 02-first-view-1920.png)
   At 1920x1080 panels and text keep their pixel size: the place card is 400 px wide and body text 14 to 17 px on a full-HD screen, which is small on a classroom projector. Nothing breaks at this size.
   Fix: Scale the interface with the screen height (about 1.25 at 1080).

50. **A bench blocks the camera** (nice, world, small; 07-walking-to-square.png)
   On the walk to the square a dark bench passes between the camera and Ingrid and hides her legs.
   Fix: Fade objects that come between the camera and Ingrid, or lift the camera on that path.

## Not verified
- sound, voices and music (everything ran muted)
- frame rate on a real Chromebook (captures ran headless on this PC's Intel graphics; no speed was measured)
- a real child playing
- the opening film (the start address given switches it off) and the films at the power station
- reduced-motion behaviour (rules exist in the styles; not exercised)
- a win reached by play: the won state for the ending was set through the game's test hook, so the empty "our route" and the missing times on the summary card may come from that
- the motor, "move the hour", the baker's window and day 2
