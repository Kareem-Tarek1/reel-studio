# Voice

The voice must sound natural and human; the user judges it by ear. One narrator, no long pauses, fast but clear.

## Best voices so far (ElevenLabs, model eleven_v4)
- **English: Chris**, `iP95p4xoKVk53GoZ742B`. **Arabic: Mawardy**, `PmRaqkJ2uk3Y9jrp9UjJ`. Both chosen by ear; check they are in the user's own ElevenLabs account.
- Generate the whole script in one call through the ElevenLabs connector (about 1 credit a character), save the file, then `voice.py <dir> --engine file --file take.mp3`. Whisper times every word, English and Arabic; it stops if the recording does not match the script.
- Do it once, after the stills are approved. The free plan probably excludes commercial use: say so when delivering.

## reel.json
`lines`: one entry per script line: `id`, `say` (what is spoken), optional `show` (caption words when they differ, e.g. a brand name in Latin), optional `pause` seconds after the line (Arabic edge only, default 0.12). `tempo`: plays a recording faster at the same pitch (Chris at 1.12). `tail`: seconds held after the last word (about 1.5-2, so nothing is cut off).

## English
`"lang": "en"`, `"voice"`, `"speed"`. The whole script is spoken in **one take** so intonation flows, then Whisper times every word (needs the `video-skill` venv and its scripts).
- Free narrator: `en-US-AndrewMultilingualNeural`, `"speed": 1.12` (the best of four free voices). Commercial use of this voice is unconfirmed: say so when delivering.
- A voice name containing "Neural" = Microsoft online voice (edge-tts, sends the script online). Any other name = local Kokoro (e.g. `am_puck`).
- For a new narrator, voice the same paragraph in 3-4 voices and let the user pick.

## Arabic (Egyptian)
No `lang` (or `"ar"`). Spoken line by line.

| Engine | Command | State (2026-12-06) |
|---|---|---|
| edge-tts Shakir (male, default) or `--voice ar-EG-SalmaNeural` | `voice.py <dir>` | Works, flat delivery, often drops requests (retried up to 15 times; rerun resumes from cached lines). Commercial rights unverified. |
| Gemini TTS, free tier | `--engine gemini` | **Not yet run** (no key). Needs `GEMINI_API_KEY` the user creates at aistudio.google.com/apikey and sets himself. Reported limit about 10 requests a day. Free-tier text may train Google's models; no explicit commercial grant found. |
| Own or creator recording | `--engine file --file take.m4a` | Free and fully owned; best for paid ads. |

Prefer Mawardy or your own recording, then Gemini, then edge. A recording works for English too.

Not installed: VoxCPM2 and NAMAA-Egyptian-TTS (open models, 5 GB each, slow without an NVIDIA card). The XTTS Egyptian fine-tunes forbid commercial use.

Gemini gives no word times: captions are spaced by word length inside each line. If the highlight drifts visibly, align with `stable-ts` (not installed).
