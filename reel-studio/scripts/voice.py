"""python voice.py <project_dir> [--engine kokoro|edge|gemini|file|guess] [--file recording.wav] [--voice NAME]

Reads reel.json lines, writes assets/vo.wav and timing.json ({duration, lines:[{id,t0,t1,words:[[w,t]]}]}).
kokoro : English, free, local. With "lang": "en" in reel.json, the voice name picks the engine: "...Neural" = edge, else kokoro.
edge   : free, no key, native word times, drops requests often (retried).
gemini : needs GEMINI_API_KEY; one request for the whole script (free tier is about 10 a day).
file   : the owner's own recording of the whole script, pauses between lines.
guess  : no voice at all, only a timing.json with estimated times, so stills can be made and approved before any voice is recorded.
A file recording (e.g. an ElevenLabs take), English or Arabic, is timed word by word with Whisper. "tempo": 1.12 in reel.json plays it faster without changing the pitch.
gemini has no word times: lines are found from silences, words spaced by length."""
import argparse, asyncio, base64, json, os, pathlib, re, subprocess, urllib.request, wave
import numpy as np

SR = 44100
ap = argparse.ArgumentParser()
ap.add_argument("project"); ap.add_argument("--engine", choices=["kokoro", "edge", "gemini", "file", "guess"])
ap.add_argument("--file"); ap.add_argument("--voice"); ap.add_argument("--rate", default="+10%")
a = ap.parse_args()
root = pathlib.Path(a.project)
reel = json.loads((root / "reel.json").read_text(encoding="utf-8"))
lines = reel["lines"]
a.engine = a.engine or ("edge" if reel.get("lang") != "en" or "Neural" in (a.voice or reel.get("voice", "")) else "kokoro")
if a.engine == "kokoro" and reel.get("lang") != "en": raise SystemExit('kokoro is English only: set "lang": "en" in reel.json or pick --engine edge')
if a.engine == "file" and not a.file: raise SystemExit("--engine file needs --file <recording>")
tmp = root / "voice"; tmp.mkdir(exist_ok=True)

def pcm(path):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", str(path), "-f", "f32le", "-ac", "1", "-ar", str(SR), "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).copy()

def shown(line):
    """Caption words. "say" is what the voice reads; "show" overrides it (e.g. brand name in Latin)."""
    return (line.get("show") or line["say"]).split()

def spread(words, t0, t1):
    w = np.array([len(x) + 1 for x in words], float); starts = t0 + (t1 - t0) * (np.cumsum(w) - w) / w.sum()
    return [[x, round(float(s), 3)] for x, s in zip(words, starts)]

async def edge_line(i, text):
    import edge_tts
    key = tmp / f"edge{i}.json"; mp3 = tmp / f"edge{i}.mp3"
    voice = a.voice or reel.get("voice") or "ar-EG-ShakirNeural"
    sig = [text, voice, a.rate]
    if key.exists() and json.loads(key.read_text())["sig"] == sig:
        return mp3, json.loads(key.read_text())["words"]
    key.unlink(missing_ok=True)  # a failed retry overwrites the mp3, so the old entry must not survive
    async def once():
        words = []
        with open(mp3, "wb") as f:
            async for c in edge_tts.Communicate(text, voice, rate=a.rate, boundary="WordBoundary").stream():
                if c["type"] == "audio": f.write(c["data"])
                elif c["type"] == "WordBoundary": words.append([c["offset"] / 1e7, c["duration"] / 1e7])
        if not words: raise RuntimeError("no word times came back")
        return words
    for n in range(15):
        try:
            words = await asyncio.wait_for(once(), 20)
            key.write_text(json.dumps(dict(sig=sig, words=words))); return mp3, words
        except Exception as e:
            print(f"line {i} try {n+1}: {type(e).__name__}", flush=True); await asyncio.sleep(1)
    raise SystemExit(f"edge-tts failed on line {i}. Switch engine: --engine gemini or --engine file")

async def english():
    """English: the whole script is spoken in one go so the intonation flows from line to line, then Whisper
    finds every word. engine kokoro = local; edge = Microsoft's online voices. Returns (samples, tl)."""
    home, wav = pathlib.Path.home(), tmp / "take.wav"
    text = " ".join(l["say"] for l in lines)
    speed = float(reel.get("speed", 1.05))
    if a.engine == "edge":
        import edge_tts
        for n in range(15):
            try:
                await asyncio.wait_for(edge_tts.Communicate(text, a.voice or reel.get("voice", "en-US-AndrewMultilingualNeural"), rate=f"{round((speed - 1) * 100):+d}%").save(str(tmp / "take.mp3")), 60); break
            except Exception as e:
                print(f"try {n+1}: {type(e).__name__}", flush=True); await asyncio.sleep(1)
        else: raise SystemExit("edge-tts failed. Use a Kokoro voice with --engine kokoro")
        subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", str(tmp / "take.mp3"), "-ac", "1", str(wav)], check=True)
    if a.engine == "file": subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", a.file, "-af", f"atempo={float(reel.get('tempo', 1))}", "-ac", "1", str(wav)], check=True)
    job = tmp / "job.json"
    job.write_text(json.dumps(dict(passages=[dict(id="take", text=text, wav=str(wav), make=a.engine == "kokoro", speed=speed, lang=reel.get("lang", "ar"),
        voice=a.voice or reel.get("voice", "am_puck"))])), encoding="utf-8")
    subprocess.run([str(home / ".cache/video-skill/venv/Scripts/python.exe"), str(pathlib.Path(__file__).with_name("speak_en.py")), str(job)], check=True)
    cues = json.loads((tmp / "take.wav.json").read_text()); x = pcm(wav)
    tl, k = [], 0
    for l in lines:
        n = len(l["say"].split()); c = cues[k:k + n]; k += n; toks = shown(l)
        tl.append(dict(id=l["id"], t0=c[0][0], words=[[w, round(v[0], 3)] for w, v in zip(toks, c)] if len(toks) == n else spread(toks, c[0][0], c[-1][1])))
    end = len(x) / SR
    for i, l in enumerate(tl): l["t1"] = round(tl[i + 1]["t0"] if i + 1 < len(tl) else end, 3); l["t0"] = round(l["t0"], 3)
    return x, tl

def gemini(text):
    key = os.environ.get("GEMINI_API_KEY")
    if not key: raise SystemExit("GEMINI_API_KEY is not set. Create a free key at https://aistudio.google.com/apikey")
    base = "https://generativelanguage.googleapis.com/v1beta/"
    def call(url, body=None):
        req = urllib.request.Request(base + url, data=json.dumps(body).encode() if body else None, headers={"x-goog-api-key": key, "Content-Type": "application/json"})
        return json.load(urllib.request.urlopen(req, timeout=180))
    model = os.environ.get("GEMINI_TTS_MODEL")
    if not model:
        names = sorted(m["name"] for m in call("models?pageSize=200")["models"] if "tts" in m["name"])
        flash = [n for n in names if "flash" in n] or names
        model = flash[-1]
    print("model:", model)
    style = reel.get("voice_style", "Read in Egyptian colloquial Arabic, like an energetic young storyteller on a short video: fast, curious, rising at the reveal. Pause half a second between lines.")
    body = {"contents": [{"parts": [{"text": style + "\n\n" + text}]}], "generationConfig": {"responseModalities": ["AUDIO"],
            "speechConfig": {"voiceConfig": {"prebuiltVoiceConfig": {"voiceName": a.voice or "Puck"}}}}}
    data = call(model + ":generateContent", body)["candidates"][0]["content"]["parts"][0]["inlineData"]["data"]
    out = tmp / "gemini.wav"
    with wave.open(str(out), "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(24000); w.writeframes(base64.b64decode(data))
    return out

def split_by_silence(path, n):
    """Cut one recording into n lines at its n-1 longest pauses."""
    x = pcm(path)
    log = subprocess.run(["ffmpeg", "-i", str(path), "-af", "silencedetect=noise=-35dB:d=0.18", "-f", "null", "-"], capture_output=True, text=True).stderr
    s = [float(v) for v in re.findall(r"silence_start: ([\d.]+)", log)]
    e = [float(v) for v in re.findall(r"silence_end: ([\d.]+)", log)]
    dur = len(x) / SR
    gaps = [(a_, b) for a_, b in zip(s, e) if a_ > 0.2 and b < dur - 0.2]
    if len(gaps) < n - 1:
        raise SystemExit(f"found {len(gaps)} pauses, need {n-1}: leave a clear pause between lines")
    cuts = sorted((a_ + b) / 2 for a_, b in sorted(gaps, key=lambda g: g[0] - g[1])[: n - 1])
    return x, [0.0] + cuts + [dur]

async def main():
    out, tl = [], []
    if a.engine == "guess":
        t = 0.1
        for l in lines:
            ws = []
            for w in shown(l): ws.append([w, round(t, 3)]); t += max(.16, .068 * len(re.sub("[\u064b-\u0652]", "", w)))
            t += .15; tl.append(dict(id=l["id"], t0=ws[0][1], t1=round(t, 3), words=ws))
        total = t + reel.get("tail", 1.5)
        (root / "timing.json").write_text(json.dumps(dict(duration=round(total, 3), engine="guess", lines=tl), ensure_ascii=False, indent=1), encoding="utf-8")
        (root / "assets/vo.wav").unlink(missing_ok=True); print("estimated duration", round(total, 1), "- no voice recorded"); return
    if a.engine == "file" or (reel.get("lang") == "en" and a.engine in ("edge", "kokoro")):
        x, tl = await english()
        total = len(x) / SR + reel.get("tail", 1.0)
        mix = np.concatenate([x, np.zeros(max(0, int(total * SR) - len(x)), np.float32)])
    elif a.engine == "edge":
        t = 0.1
        for i, line in enumerate(lines):
            mp3, words = await edge_line(i, line["say"])
            x = pcm(mp3); lead = max(0, words[0][0] - 0.04); end = words[-1][0] + words[-1][1] + 0.08
            x = x[int(lead * SR): int(end * SR)]
            dur = len(x) / SR + line.get("pause", 0.12)
            toks = shown(line)
            wt = [[w, round(max(t, t + v[0] - lead), 3)] for w, v in zip(toks, words)] if len(toks) == len(words) else spread(toks, t, t + len(x) / SR)
            tl.append(dict(id=line["id"], t0=round(t, 3), t1=round(t + dur, 3), words=wt))
            out.append((t, x)); t += dur
        total = t + reel.get("tail", 1.5)
        mix = np.zeros(int(total * SR) + SR, np.float32)
        for at, x in out: mix[int(at * SR): int(at * SR) + len(x)] += x
        mix = mix[: int(total * SR)]
    else:
        src = gemini("\n\n".join(l["say"] for l in lines)) if a.engine == "gemini" else pathlib.Path(a.file)
        x, edges = split_by_silence(src, len(lines))
        for i, line in enumerate(lines):
            t0, t1 = edges[i], edges[i + 1]
            tl.append(dict(id=line["id"], t0=round(t0, 3), t1=round(t1, 3), words=spread(shown(line), t0 + 0.08, t1 - 0.12)))
        total = len(x) / SR + reel.get("tail", 1.5)
        mix = np.concatenate([x, np.zeros(int(total * SR) - len(x), np.float32)])
    mix *= 0.9 / max(1e-6, np.abs(mix).max())
    with wave.open(str(root / "assets" / "vo.wav"), "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mix * 32767).astype(np.int16).tobytes())
    (root / "timing.json").write_text(json.dumps(dict(duration=round(total, 3), engine=a.engine, lines=tl), ensure_ascii=False, indent=1), encoding="utf-8")
    print("duration", round(total, 2), [(l["id"], l["t0"]) for l in tl])

asyncio.run(main())
