---
name: reel-studio
description: Viral 3D shorts and vertical reels, from a broad idea to a finished MP4 - hook, script, natural voice, realistic 3D animation (three.js or Blender), sound effects, captions, checks. Use when the user asks for a reel, Short, TikTok, video hook, faceless explainer video, "how you invented X" or "you build it" video, a Zack D Films or theoddtilt style video, or a "video like this one", in English or Arabic.
argument-hint: "<idea> [language: en | ar] [type: animated | borrowed] [use: organic | paid]"
---

# Reel studio

Input: one broad idea. Output: a ready-to-post MP4, its post caption and its posting risks.
Defaults: **animated**, **organic**, 35-45 s, 1080x1920, 30 fps, language of the request. Say which defaults you used.

**The bar:** a stranger could not tell which frame was the cheap one. You are the picky viewer: every round, name the weakest thing on the sheet and fix it, until the weakest thing left is a matter of taste.

Branches:
- **Borrowed** (someone else's clip as the hook): read `references/borrowed.md`. Organic only.
- **Everything else**: the steps below, in the project's own folder, one subfolder per video.

## Look
| Look | For | Read |
|---|---|---|
| **realistic** | "How you invented X", "You build it", everyday people | `references/look.md` |

Route: three.js (steps below). When the user asks for Blender, read `references/blender.md`: it replaces the setup, scene, stills and render parts of steps 4-8, has its own people, and holds the digging and cutaway stories (ground cut open, a hole becoming a bunker or a pool). AI video generators only when the user asks; they cost money.

## Skills to load
1. `content-principles`, if installed, before any idea or line of script.
2. `hyperframes:hyperframes` and `hyperframes:hyperframes-cli` before touching a composition. If the skill list lacks them, read `~/.claude/plugins/marketplaces/hyperframes/skills/<name>/SKILL.md`.
3. The `threejs-*` skill the shot needs; load each only if installed.

## Steps
Two stops for the user's yes: the script (3) and the stills (6). `<skill>` is this skill's folder; `<dir>` is the video's folder.

1. **Brief.** Topic, audience, language, look. List every factual claim the video may make, each checked against a source today. With a reference reel, measure it (shot length, camera, caption size, palette). Done: each claim has its source.
2. **Concept.** Read `references/script.md`. Three hooks with different mechanics, one line each; pick one and say why. Done: one concept whose frame 1 already shows the odd thing.
3. **Script. STOP.** Write `<dir>/script.md`: a table of beat, spoken line, (English meaning if not English), what is SEEN, source for any number. Done: the user says yes.
4. **Set up.** `python <skill>/scripts/new.py <dir>`, fill `reel.json`, then `python <skill>/scripts/voice.py <dir> --engine guess`: estimated times, no voice, no cost. Done: `timing.json` has every line.
5. **Scenes.** Read `references/look.md`, then write `<dir>/scene.js`, one shot per script row, cut on `timing.lines[i].t0`, each action landing on its spoken word. New characters first, alone, until they hold up in close-up. Done: every row has its picture in code.
6. **Stills. STOP.** Read `references/checks.md`. In `<dir>`: `python <skill>/scripts/snap.py still.html stills all --sheet sheet 5 390`. Fix and repeat, at least three rounds, then `ends` for the start and end of every shot. Show one frame per beat (`SendUserFile`, render). Done: the still checks pass and the user says yes.
7. **Voice and sound.** Read `references/voice.md` and `references/sound.md`. Record the real voice (paid credits: the user's yes first), then `fx.py <dir>` and `build.py <dir>`. Done: `npx -y hyperframes@0.10.15 lint` shows 0 errors, and a new `snap.py ... all` round still looks right on the real timing.
8. **Render.** In `<dir>`, in the background: `npx -y hyperframes@0.10.15 render --browser-gpu -w 2 -o raw.mp4`. Done: `raw.mp4` exists and the log's `GPU:` line names your graphics chip, not SwiftShader.
9. **Master and check.** `python <skill>/scripts/master.py raw.mp4 <slug>.mp4`, then `python <skill>/scripts/check.py <slug>.mp4 timing.json frames`. Open `frames/sheet.jpg` and every full-size frame; run the whole list in `references/checks.md`. Done: every item passes or is reported as failing.
10. **Review, only if the user asked for one.** One `opus` subagent with only the frames, `script.md` and the goal: where would a viewer scroll away, what looks cheap. Fix what holds up. Above 80% of the 5-hour usage, skip and say so.
11. **Deliver.** The MP4 (`SendUserFile`, render; under 30 MB or it will not reach the phone), the post caption, and the risks: what is unverified, rights, AI-voice label.

## Rules
- The voice is judged by ear: the user listens; report it as unheard.
- Spending (credits, paid APIs, paid tools) and downloading anything (a clip, a model, a character) each wait for the user's yes. Never repeat a paid generation as a retry: it charges again.
- After the user's feedback, add the correction to the reference file it belongs to.
