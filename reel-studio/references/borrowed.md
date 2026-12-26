# Borrowed hook: someone else's clip, then our pitch

A borrowed hook can also be recreated in the animated type: take the question, build our own scenes and words. Prefer this for anything paid.

## Limits
- TikTok ad policy bans clips from unauthorised sources; Meta bans third-party IP infringement in ads. **Never paid** without the creator's written permission.
- Organic: reused material with nothing new is down-ranked; credit alone does not fix it; accounts can get strikes. Tell the user once per reel.

## Build
- The user supplies the clip file, or says yes to downloading it.
- The clip is muted and re-voiced from the first second in the reel's one voice (an English hook followed by Arabic is a felt transition).
- Render the pitch part alone, then `python <skill>/scripts/borrowed.py <clip> <cut_s> pitch.mp4 voice.wav out.mp4 timing.json` (the last argument burns captions over the hook half). If the clip has burned-in captions in another language, crop or cover them, or pick another clip.
- Then master and check `out.mp4` as in `sound.md` and `checks.md`.
