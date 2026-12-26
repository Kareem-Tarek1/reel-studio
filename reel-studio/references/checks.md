# Checks

## Stills, before any render
In `<dir>` (20-30 s for a whole video):

    python <skill>/scripts/snap.py still.html stills all --sheet sheet 5 390     # one per line
    python <skill>/scripts/snap.py still.html stills ends --sheet ends 9 210     # start, middle, end of every line
    python <skill>/scripts/snap.py still.html stills 3@.2,7@.8 --sheet fix 2 700 # only what you changed, large

These have no captions; check those once with `npx -y hyperframes@0.10.15 snapshot --at 0.5,8,20 --browser-gpu -o caps --no-end` after `build.py`.

Three rounds, each with its own eye: (1) **reads** - with the sound off, is the joke or action clear in one second? (2) **real** - hands, feet, eyes, contact, light; (3) **finish** - water, cloth, background, colour. Open the sheet, then any doubtful still at full size. **List everything that looks fake or broken, as a picky viewer would, fix it, and snapshot again before showing the user.** Expect several rounds. When showing the fix, put new next to old.

## Checklist (stills, then the final file)
- [ ] Frame 1 already shows the odd thing.
- [ ] Heads, hands and the key prop are inside the frame, away from the edges; the subject fills it.
- [ ] Nothing burnt white, nothing lost in the dark; nothing blurred that should be sharp.
- [ ] A new picture about every 2 s; the camera never stops dead.
- [ ] Nothing flickers or shimmers (watch flat surfaces and fine stripes).
- [ ] Nothing passes through anything (limbs, head, props).
- [ ] Feet don't slide or sink; contacts hold (hands really on the object).
- [ ] Nobody is hidden, cut off or swallowed by a prop or tree.
- [ ] No pose jumps between shots: a cut changes the camera, not the actor.
- [ ] Faces lit, readable at phone size, expression matching the line.
- [ ] Each sound effect matches its action and would be missed if removed; the end is not cut off.
- [ ] `check.py`: no line says FIX.
- [ ] Captions match the voice at start, middle and end, and never cover a face or the action.
- [ ] Watch it once as a stranger: nothing slow, weird or confusing.

On the final file, open every frame `check.py` wrote, at full size.

Stills hide motion: check flicker, sliding and jumps in the video itself (draft render with `-q draft -o draft.mp4`, then pull every 2nd frame around each gesture).
