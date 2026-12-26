# Reel Studio: a Claude Code skill

Turns one idea into a finished vertical 3D video: hook, script, voice, realistic 3D people, sound effects, captions, checks. Works in English and Arabic. Windows only for now.

## Install
1. Copy `reel-studio` and `video-skill` into `C:\Users\<you>\.claude\skills\`.
2. Install [Node.js 22+](https://nodejs.org), [Python 3.12](https://python.org), [ffmpeg](https://ffmpeg.org) (on PATH) and Google Chrome.
3. In PowerShell: `pip install numpy pillow playwright edge-tts`
4. For the free English voice and word-by-word captions, in PowerShell:
   - `python -m venv $HOME\.cache\video-skill\venv`
   - `& $HOME\.cache\video-skill\venv\Scripts\pip install kokoro-onnx faster-whisper soundfile pillow`
   - Put `kokoro-v1.0.onnx` and `voices-v1.0.bin` (from the kokoro-onnx GitHub releases) in `$HOME\.cache\video-skill\`
5. In Claude Code, install the HyperFrames plugin or skill. The renderer itself downloads by itself through `npx`.
6. Restart Claude Code and ask: "make me a reel about how you invented the umbrella".

Or ask Claude: "read this README and set it up for me".

## Optional
- **ElevenLabs** connector for the best voices (uses your own credits; a paid plan is needed for commercial use).
- **Blender 5.3** for the Blender look. Set the `BLENDER` environment variable to `blender.exe`, install its MPFB extension, and add the free MakeHuman system assets pack (CC0). It includes two digging and cutaway stories (bunker, pool) from kylo-3d-shorts. The Blender route makes stills; a full film through it has not been tested yet.

## Good to know
- Claude stops twice for your yes: after the script and after the stills.
- A 40-second three.js video takes about 12 minutes to render on a laptop with Intel Iris Xe graphics; Blender takes about 3 hours.

## Licences of what is inside
People: Microsoft Rocketbox (MIT). Crowd bodies: Quaternius (CC0). Textures: Poly Haven (CC0). Sounds: CC0. Font: Montserrat (OFL). `video-skill`: MIT. Blender helpers: kylo-3d-shorts (MIT). Three.js: MIT.
