# Sound

## Rules
- **Few effects: 10-16 in a 40 s video**, only for the big actions, each a real sound that matches, on its exact frame. A mix of 41 was rejected as overused and mismatched. No good match means no sound.
- No music. No whooshes (they sound AI-made). No steady background bed (viewers hear static).
- Voice on top. About **-14 LUFS**, true peak **below -1 dB**.
- Every sound file has a licence that allows ads; record the source. Synthetic beeps sounded cheap. (Pixabay allows ads with no credit; Freesound only if CC0.)
- Nothing cut off at the end.

## Effects track
`scripts/fx.py` reads `reel.json` "fx" (format in its docstring) and writes `assets/fx.wav`; `build.py` adds that file by itself. A hit is `[sound, line id, first letters of the word ("" = line start), volume, offset in s]`. A word that appears twice in a line takes the first; use the offset for the second.

Sounds: `<dir>/sfx/*.wav` first, then `<skill>/sfx` (CC0). List the folder to see what exists. fx.py's `"rain"` option is a synthesised bed that can sound like static: use it only if the user asks for rain sound.

Plan first: list the visible actions, keep the ones a viewer would miss without sound, then fill "fx".

## Master (after the render)
Fixed gain plus limiter. `loudnorm` pumps the pauses and can hang.
`python <skill>/scripts/master.py raw.mp4 <slug>.mp4` measures, sets the gain, and repeats until it is on target.
