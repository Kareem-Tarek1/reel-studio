# Blender route (realistic look, digging and cutaway stories)

Real light, soft focus and people made in Blender. Use the `Actor` people here, not the three.js characters. Script, voice, captions, sound and checks are the same as in three.js.

**Not proven yet:** no full film has been rendered through it. Before a long render, prove the chain with a two-line script.

| | three.js | Blender |
|---|---|---|
| Still | about 1 s | 6-15 s, plus 15 s to start |
| 40 s film | about 12 min | about 3 hours at full size |
| People | downloaded models | made here: any age, build, skin, clothes |

## Steps that change (`<b>` = `python <skill>/scripts/blender.py <dir>`)
- **4 Set up:** `<b> new` instead of `new.py`: `scene.py`, `reel.json`, two people. Then `voice.py <dir> --engine guess`. In reel.json set `"vignette": 0.1`.
- **5 Scenes:** write `<dir>/scene.py`. `update(t, line, u)` sets the whole picture for second t.
- **6 Stills:** `<b> stills all --sheet sheet 5 390`, then `ends`, or `3@.2,7@.8 --scale 100` for doubtful ones. They land in `<dir>/stills`.
- **7-8 Film:** after the real voice, `<b> film` in the background, only on the user's yes and with the time stated. It continues after a stop; any change to scene, people or timing starts again. Then `build.py <dir>` picks up `assets/film.mp4`; lint, render (adds captions and sound) and step 9 as usual.

## People
`<b> person <name> '{"age":.5,"muscle":.4,"weight":.5,"gender":1,"skin":"...","clothes":[...],"shirt":null}'`. Age .5 = 25 years.
- **Clothes** (`x/x.mhclo`): `male_casualsuit01` blue shirt and jeans, `03` striped shirt, `05` field jacket, `male_worksuit01` overalls, `06` plain T-shirt in any `shirt` colour (looks puffy). `02`, `04` and `female_casualsuit01/02` carry a MakeHuman logo: cover or avoid. Shoes `shoes01`-`06`.
- **Skins:** young, middleage or old + caucasian, african or asian + male or female. Women's long hair is still the plain MakeHuman cap: pass `hair=False`.
- In the scene: `Actor("people/you.blend", hair=dict(color, top, sides, part, grey), tone, stubble, seed)`. African skins: `tone=(1,1,1)`.
- Every frame, in this order: `at(t, x, y, facing, crouch=, sit=, bend=, yaw=...)`, `reach("L"|"R", point, k, curl, hand_dir, palm)`, `mood(name, k, talk, blink)`. Moods: calm, happy, laugh, smug, shock, scared, angry, sad, strain, think.

## Set (`studio.py`)
`Studio(sky, sun, sky_light)`, `on(line, "word")`, `look(pos, target, fov, focus=you.head(), fstop)`, `light`, `lawn`, `room`, `box`, `cyl`, `lathe`, `tube`, `photo` (real textures), `paint` (plain colour with wear), `group`, `show`.
- Skies already here: `meadow_2` (sunny field), `kloofendal_overcast_puresky`. A new sky or `photo` name downloads from Poly Haven (free, CC0): ask first.
- Indoors: `sun=0`, a warm area light on one side, a weak cool one on the other.
- Focus on a head, not on a point in space, or faces go soft.

## Digging and cutaway stories
For "You build it" and "How a hole becomes X": the ground cut open like a cake, a hole dug on the spoken word, parts dropping in, a small worker doing the job. From kylo-3d-shorts (MIT).

- **Start:** `<b> new bunker` (worker, 8 beats) or `<b> new pool` (no worker, 8 beats) in an empty folder: a finished story with its script. Keep the structure, write your own story. `<b> check` runs through the scene without rendering.
- **Timing:** everything is keyframed on a word: `W(0, "dig")` is the frame where line 1 says "dig". An `s3d.when: WARNING` means the word is not in the script. End with `st.run()`; to mix in `Actor` people, pass `st.run(update)`.
- **Ground:** `s3d.backyard()`, `g = s3d.ground_section(width=18)`, `s3d.dig(g, x, width, depth, start, end)`. The cut face is y = 0, the camera looks along +y, grass is z = .03.
- **Parts:** `s3d.box`, `cylinder`, `hollow_box`, `ladder`, `rock`, `group`, then `drop_in`, `pop_in`, `slide_in`, `grow`, `shake`, `squash`, `shrink_out`, `color_to`, `tag` (small label).
- **Worker:** `human.Human("Bob", outfit=human.WORKER, shovel=True)`, then `dig`, `walk`, `climb`, `jump`, `act`, `pose_at`, `hold`, `lie`. Simple figure, about 1.8 m: wide shots only. Close-ups use `Actor`.
- **Camera:** `s3d.camera_cutaway`, then `cam_move` in and out between beats; hold each new part 1.5 s.
- **Sound:** list the effects in reel.json "fx" as usual; the sfx names inside the moves are ignored here.
- **First use downloads** about 90 MB of soil, wood and roof textures from Poly Haven (free, CC0), plus a few small props: ask first. Without them it falls back to plain colours.

Checked by numbers on 26 Dec 2026 (hole depth, worker on the floor, camera), not yet seen as a picture: look hard at the first stills.

## Known flaws
Grey patch inside a laughing mouth; dots along the hairline in sun; laughing eyes nearly shut. Frame around them (laugh from the side, or `mood("happy")`) until fixed.

`blender/kylo` holds the `s3d`, `mh`, `acting`, `human` and `assets` helpers from kylo-3d-shorts (MIT).
