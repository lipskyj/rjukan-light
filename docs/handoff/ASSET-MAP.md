# Handoff pictures: what each is for (2026-11-24)
Source: Drive folder "Rjukan Learning Game – Claude Handoff", copied to `assets-in/handoff-2026-11-24/sheets/`. Numbers = the contact sheets `qa/r6/handoff-contact-1.png` and `-2.png`. Re-sync the folder before each step.

## Ingrid (the player)
- 16 Eight-View Turnaround, 17 Field Experiment Pose Sheet (transparent): her billboard, 8 directions + a pose per tool. Cut-outs: `public/img/open/ingrid2/`.
- 14 Movement Sheet, 15 snow adventure sheet (walk, run, jump, wave, crouch): walk/run frames if they cut cleanly.
- 18 portrait, 26 rear view: reference; 18 can be the journal portrait.

## Villagers (cut-outs for billboards and talk portraits)
- 23 Grandfather with lantern (transparent), 8 Elderly Lantern Keeper (studio background).
- 24 Woman in wool = cafe owner (transparent). 27 Maintenance worker = the mirror engineer (transparent). 47 Workwear man = workshop man (studio background).
- 48 Mother and child, 49 Siblings with sled (studio background): the square's families, shadow tag.
- 6 Cozy Winter Girl: the friend (studio background).
Studio backgrounds must be keyed out before use.

## Buildings (front views for photo-textured boxes, the 1881 way)
- 33 church, 34 cafe, 36 red cottage, 37 white cottage, 38 ochre residence, 30 gondola (cable-car) station.

## Look targets (round 7)
- Pairs: 1 valley screenshot -> 2, 9, 29, 44; 4 square screenshot -> 35, 39; 5 mirrors screenshot -> 45, 11; 7 power plant screenshot -> 32.
- Mood: 13, 19, 42 (valley at sunrise and dusk), 31, 46 (lamp and sled sign).

## Station backdrops and story pictures
- Workshop with the valley model: 28 (model + white screen, clean bench), 20, 41 (model lit from the side), 40, 43 (a beam into the model), 25 (snow falling on the model).
- 22 Flag in a sunlit workshop: colour station, later. 3 Prism rainbow: later (prism is out of scope now).
- 10 Golden light in the village (people walking into the lit square): the win moment. 11 Golden mirrors over the valley: the beam. 12 Golden reflection on a wall: the hand-mirror spot. 21 Winter festival: the ending, if the festival frame is adopted.

## Asset pack (`assets-in/handoff-2026-11-24/pack/`)
- Use: props she handles (torch, hand_mirror, folding_screen, crate, opaque_test_board, mirror_stand_clamp, torch_holder, delivery_cart, tabletop_valley_model, optical_workbench, target_stand), 32 icons, 4 panel bases, 14 sounds (behind mute), he.json.
- Not used: rigged characters (the photo cut-outs look better), buildings and terrain tiles (the valley exists), unless one beats today's object.

## Free library models (Poly Haven CC0), in `public/models/lib/` (2026-11-24)
38 GLBs, 8.1 MB, meshopt (GLTFLoader needs `setMeshoptDecoder`), manifest and licences beside them, proofs `qa/r6/lib-proof-1..3.png`.
- Use: Lantern_01, street_lamp_01, street_lamp_02, painted_wooden_bench, painted_wooden_stool, folding_wooden_stool, WoodenTable_01 (the workshop bench), bench_vice_01, wooden_crate_01/02, wooden_bucket_01, wooden_ladder, hatchet, handsaw_wood, stone_fire_pit, vintage_oil_lamp, boulder_01, rock_07, rock_09, stone_01, rock_face_01, rock_moss_set_01, tree_stump_01/02 (rocks and stumps get snow in the shader), vintage_flashlight (the torch, until a better one), ornate_mirror_01 (a wall mirror, needs an environment map).
- Do not use: the five conifers (wispy at 20k triangles; the forest waits for GPT's spruce cut-outs R01), garden_gloves_01 (rubber, not Grandfather's wool glove; R07), old_military_crate (army crates), desk_lamp_arm_01 unless nothing older turns up.
- Not in the library: cart, sled, fence, log pile, shovel, shutter, hand mirror, folding screen, heliostat, cabin, cat. Requested from GPT.

## GPT batch 1, all 20 requests delivered (2026-11-24), in `assets-in/handoff-2026-11-24/generated/`
Contact sheets: `qa/r6/gpt-batch1-1.png`, `gpt-batch1b-1.png`, `gpt-batch1c-1.png`, `gpt-batch1c-2.png`. All clean.
- Look: R01 spruces, R02 birches, R03 sun mirror (5 sides), R12 cabin, R15 building sides and backs, R16 snow, R17 slope forest and rock, R18 sky.
- Play: R04 hand mirror, R05 folding screen, R06 cat (6), R07 glove and reflector, R10 cart (4), R11 sled (2).
- Ingrid: R08 walk loops (side, back, front, 8 frames each) -> `public/img/open/ingrid2/walk-<view>-<n>.webp`; R09 with the torch -> `torch-<view>.webp`.
- People: R13 sides and backs -> `public/img/open/people2/`; R14 faces, 4 moods each -> `public/img/open/faces2/`.
- Rooms: R19 workshop bench (backdrop of the repair job), R20 cafe corner (backdrop of the cafe job).
Batch 2 (R21-R28) requested the same evening: board, radio, stand mirror, villagers three-quarter, Ingrid sitting, power station, sunlit slope, pipes.
