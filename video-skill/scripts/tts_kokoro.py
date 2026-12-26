"""Local TTS with word timings: Kokoro speaks, faster-whisper finds where each word starts.

Replaces tts.ps1 (Windows voice). Nothing leaves this PC.
  python tts_kokoro.py <lines.json> <out_dir> <voice> <rate>
Writes <id>.wav and <id>.json in the same shape build_timeline.mjs read from tts.ps1.
"""
import difflib
import json
import os
import re
import sys

import soundfile as sf
from kokoro_onnx import Kokoro

from whisper_check import load, norm

HOME = os.path.join(os.path.expanduser('~'), '.cache', 'video-skill')


def word_cues(model, wav, text, total):
    spans = [(m.start(), m.end(), norm(m.group())) for m in re.finditer(r'\S+', text)]
    segs, _ = model.transcribe(wav, language='en', beam_size=5, word_timestamps=True, vad_filter=False)
    heard = [w for s in segs for w in s.words]
    sm = difflib.SequenceMatcher(a=[s[2] for s in spans], b=[norm(w.word) for w in heard], autojunk=False)
    start = {a + k: heard[b + k].start for a, b, n in sm.get_matching_blocks() for k in range(n)}
    # Words Whisper heard differently (numbers, names) get a time in proportion to their
    # position in the text, between the nearest words that did match.
    known = [(0, 0.0)] + [(spans[i][0], start[i]) for i in sorted(start)] + [(len(text), total)]
    cues = []
    for i, (p, e, _) in enumerate(spans):
        t = start.get(i)
        if t is None:
            lo = max((k for k in known if k[0] <= p), key=lambda k: k[0])
            hi = min((k for k in known if k[0] > p), key=lambda k: k[0])
            t = lo[1] + (hi[1] - lo[1]) * (p - lo[0]) / (hi[0] - lo[0])
        cues.append({'text': text[p:e], 'start': round(t, 4), 'pos': p, 'endpos': e - 1})
    for i, c in enumerate(cues):
        c['end'] = cues[i + 1]['start'] if i + 1 < len(cues) else round(total, 4)
    return cues


def main():
    in_file, out_dir, voice, rate = sys.argv[1:5]
    tts = Kokoro(os.path.join(HOME, 'kokoro-v1.0.onnx'), os.path.join(HOME, 'voices-v1.0.bin'))
    model = load()
    with open(in_file, encoding='utf-8') as f:
        items = json.load(f)
    os.makedirs(out_dir, exist_ok=True)
    for it in items:
        samples, sr = tts.create(it['text'], voice=voice, speed=float(rate), lang='en-us')
        wav = os.path.join(out_dir, f"{it['id']}.wav")
        sf.write(wav, samples, sr, subtype='PCM_16')
        cues = word_cues(model, wav, it['text'], len(samples) / sr)
        with open(os.path.join(out_dir, f"{it['id']}.json"), 'w', encoding='utf-8') as f:
            json.dump({'id': it['id'], 'voice': voice, 'rate': float(rate), 'text': it['text'], 'words': cues}, f)
        print(f"{it['id']}: {len(samples) / sr:.1f} s, {len(cues)} word cues")


if __name__ == '__main__':
    main()
