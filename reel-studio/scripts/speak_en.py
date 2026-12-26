"""Runs in the video-skill venv; called by voice.py for word times (English, and Arabic recordings with "lang": "ar").  python speak_en.py <job.json>
job: {"passages": [{"id", "text", "voice", "speed", "wav", "make"}]}
make=true: Kokoro speaks the passage into wav. Then Whisper finds each word's start; written to <wav>.json as [[start, end], ...],
one entry per whitespace token of text."""
import json, os, sys
sys.path.insert(0, os.path.expanduser("~/.claude/skills/video-skill/scripts"))
import soundfile as sf
from tts_kokoro import HOME, word_cues
from whisper_check import load

def arabic(p):
    """Whisper hears the words; their letters are matched to the script's, so spelling and tashkeel differences do not matter."""
    import difflib, re, bisect
    from faster_whisper import WhisperModel
    norm = lambda w: re.sub(r"[^\u0621-\u064aa-z0-9]", "", re.sub("[\u064b-\u0652\u0640]", "", w.lower())).translate(str.maketrans("أإآةىؤئ", "اااهيوي"))
    segs, _ = WhisperModel("small", device="cpu", compute_type="int8").transcribe(p["wav"], language="ar", word_timestamps=True, initial_prompt=p["text"][:200])
    hs, ht = "", []
    for w in (w for s in segs for w in s.words):
        n = norm(w.word); ht += [w.start + (w.end - w.start) * k / max(1, len(n)) for k in range(len(n))]; hs += n
    words = p["text"].split(); sc, at = "", []
    for w in words: at.append(len(sc)); sc += norm(w)
    X, Y = [], []
    for b in difflib.SequenceMatcher(None, sc, hs, autojunk=False).get_matching_blocks():
        for k in range(b.size): X.append(b.a + k); Y.append(ht[b.b + k])
    ratio = len(X) / max(1, len(sc)); print(p["id"], f"{len(words)} words, {ratio:.0%} of the letters heard", flush=True)
    if ratio < .6: raise SystemExit("the recording does not match the script")
    def time(i):
        j = bisect.bisect_left(X, i)
        if j < len(X) and X[j] == i: return Y[j]
        if j == 0: return Y[0]
        if j == len(X): return Y[-1]
        return Y[j - 1] + (Y[j] - Y[j - 1]) * (i - X[j - 1]) / (X[j] - X[j - 1])
    st = [time(i) for i in at]; end = sf.info(p["wav"]).duration
    json.dump([[float(a), float(b)] for a, b in zip(st, st[1:] + [end])], open(p["wav"] + ".json", "w"))
job = json.load(open(sys.argv[1], encoding="utf-8"))
tts = None
for p in job["passages"]:
    if not p.get("make"): continue
    if tts is None:
        from kokoro_onnx import Kokoro
        tts = Kokoro(os.path.join(HOME, "kokoro-v1.0.onnx"), os.path.join(HOME, "voices-v1.0.bin"))
    x, sr = tts.create(p["text"], voice=p["voice"], speed=float(p["speed"]), lang="en-us")
    sf.write(p["wav"], x, sr, subtype="PCM_16")
if not job.get("samples_only"):
    model = load()
    for p in job["passages"]:
        if p.get("lang") == "ar": arabic(p); continue
        info = sf.info(p["wav"])
        cues = word_cues(model, p["wav"], p["text"], info.duration)
        json.dump([[c["start"], c["end"]] for c in cues], open(p["wav"] + ".json", "w"))
        print(p["id"], round(info.duration, 1), "s", len(cues), "words", flush=True)
