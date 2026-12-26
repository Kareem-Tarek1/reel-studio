"""python fx.py <project_dir>  - reel.json "fx" -> assets/fx.wav, one track timed to the spoken words. Run after voice.py, before build.py.
"fx": {"rain": [["hook", "dinner"], ...],                     from the start of one line to the start of another ("end" = the end)
       "hits": [["whoosh", "leaf", "giant", 0.6, -0.1], ...]}  sound, line id, first letters of the word ("" = line start), volume, offset in s
Sounds: *.wav in <project>/sfx, else the skill's sfx folder (CC0). Rain is synthesised."""
import json, pathlib, subprocess, sys, wave
import numpy as np
SR, P = 48000, pathlib.Path(sys.argv[1])
reel, tm = (json.loads((P / f).read_text(encoding="utf-8")) for f in ("reel.json", "timing.json"))
fx, D = reel.get("fx", {}), tm["duration"]
L = {l["id"]: l for l in tm["lines"]}
mix = np.zeros(int(D * SR) + 1, np.float32)
def load(n):
    f = next((d / f"{n}.wav" for d in (P / "sfx", pathlib.Path(__file__).resolve().parent.parent / "sfx") if (d / f"{n}.wav").exists()), None)
    if f is None: raise SystemExit(f"no sound '{n}'")
    x = np.frombuffer(subprocess.run(["ffmpeg", "-v", "error", "-i", str(f), "-f", "f32le", "-ac", "1", "-ar", str(SR), "-"], capture_output=True, check=True).stdout, np.float32)
    return x / max(1e-6, np.abs(x).max())
for name, line, word, vol, off in fx.get("hits", []):
    ws = L[line]["words"]; t = L[line]["t0"]
    if word:
        m = [w[1] for w in ws if w[0].lower().startswith(word.lower())]
        if not m: raise SystemExit(f'fx: no word "{word}" in line {line}')
        t = m[0]
    x = load(name) * vol; i = min(len(mix), max(0, int((t + off) * SR))); x = x[:len(mix) - i]; mix[i:i + len(x)] += x
if fx.get("rain"):
    rng = np.random.default_rng(1); n = len(mix)
    f = np.fft.rfftfreq(n, 1 / SR); shape = np.where(f < 250, (f / 250) ** 2, (250 / np.maximum(f, 1)) ** 0.45) * (f < 9000)
    r = np.fft.irfft(np.fft.rfft(rng.normal(size=n)) * shape, n); r /= np.abs(r).max()
    drops = np.zeros(n); k = rng.integers(0, n - 400, int(D * 45)); env = np.exp(-np.arange(400) / 70)
    for i in k: drops[i:i + 400] += env * np.sin(np.arange(400) * rng.uniform(0.15, 0.45)) * rng.uniform(0.02, 0.12)
    g = np.zeros(n)
    for a, b in fx["rain"]: g[int(L[a]["t0"] * SR):n if b == "end" else int(L[b]["t0"] * SR)] = 1
    w = int(0.04 * SR); g = np.convolve(g, np.ones(w) / w, "same")
    mix += ((r * 0.75 + drops) * g * fx.get("rain_volume", 0.16)).astype(np.float32)
mix *= min(1, 0.7 / max(1e-6, np.abs(mix).max()))
with wave.open(str(P / "assets/fx.wav"), "wb") as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mix * 32767).astype(np.int16).tobytes())
print(f"fx.wav: {len(fx.get('hits', []))} hits, {D:.1f} s")
