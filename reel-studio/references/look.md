# Look, camera, characters

## Film, not slideshow
- A new picture about every 2 s, on the spoken beat. The camera always moves a little (slow push-in, crane, orbit; low angle helps).
- People fill the frame. Wide shots only to set the place or land the payoff.
- Faces lit, expressions exaggerated: a viewer reads them on a phone.
- Contact shadows under every foot and prop; nothing floats.
- The odd thing is visible in frame 1.
- One hero with the same outfit throughout, always moving. Props carry the story.
- One strong colour contrast per scene. Night: `stage()` alone (warm key, cool rim, ACES). Day: add `daylight()`.
- Interiors need their own set: floor, two walls, furniture, a window that keeps the outside object visible.
- Keep a few sets and the same cast from video to video.

Measured from reels of this style (16 reels, 26 Dec 2026): 11-41 s long, most 20-35; a new picture every 1.5-4 s with the camera nearly always moving; 1-4 caption words, bold white with a dark edge, 60-78% down the screen; end on a payoff, no follow ask. New object held at least 1.5 s so it reads. Measure a reference reel in numbers rather than asking for "the same style", and compare frames side by side.

## Characters
**Actors come from `people()` in `kit.js`**: Microsoft Rocketbox (MIT, `assets/people/LICENSE.md`), normal bodies, real clothes, 13 recorded moves, 52 face shapes. `ryan` and `carlos` ship with the template. More at github.com/memoriesrohit/avatar-studio, `models/*.glb`, 11-14 MB each: ask before downloading; put them in `<dir>/assets/people/`.

    const actor = await people(scene, ['ryan', 'carlos']);
    const you = actor('ryan', { outfit: 'original', tint: null, scale: 1, phase: 0 });   // outfit: original | formal | shirt | tee
    // each frame, in this order: root.position, pose(t, clip), crouch(dy, dz) or sit(seat), bend(you, bone, x, y, z),
    // grab(you, side, point, up) or reach(you, side, target, k), then you.face('shock', 0.8, 'smile', 0.2)

- Clips: Idle Walk Wave Talk Confident Argue Cheer Laugh Drink Clap Think Shrug Phone.
- Faces: neutral smile laugh smug angry shock sad worried strain. `fingers(side, 0..1)` makes a fist.
- `scene.js` is a small starter with these people; `example_scene.js` is the finished door video to copy from.
- `cast()` bodies are superhero-shaped; they look unreal up close. Use `cast()`, `lookFor(i)` only for distant crowds (47 render fine; shadows on the hero only).

## Surroundings
Realistic people need photo textures, never low-poly scenery (so not `meadow()`):
- `surface(name, { tint, repeat })` with `texBox(w, h, d)`; names are the files in `assets/tex` (Poly Haven, CC0). `await texturesReady()` before the first frame.
- `garden(scene, { trees })` for lawn, grass and leafy trees; `cloudySky(scene)`.
- Also: `umbrella()`, `rain()`, `pop()` (overshoot for things appearing). Read `kit.js` for the signatures.

## Captions
`build.py` writes 1-3 words, breaking at punctuation; English left to right, Arabic right to left. `reel.json` "caption": `{ "y", "size", "highlight" }` (px from top; defaults: English 1270, 76, white = no visible highlight; Arabic 1430, 82, yellow). Never over a face or a key prop: move `y` or the camera. Keep the bottom 300 px free.

## Gotchas
- Draw only from `t`: no clock, no `Math.random()`, no state carried between frames (frames render out of order). Use `rnd(i)`. DOM in `#ui` is also set from `t`.
- Heavy setup finishes before `build` returns (`renderer.compileAsync`).
- `SyntaxError` shows up as "buildReady never resolved": check with `node --check` on a `.mjs` copy.
- Writing JS through a shell heredoc or Python can turn `\n` inside quotes into a real newline: use the Write and Edit tools.
- `cast()` only: the base body is bare and muscular, clothes are painted on. `Idle_Torch_Loop` holds the arm at chest height; `raiseArm(k)` lifts it. `streetProps()` adds lamps, cars, shopfronts.
