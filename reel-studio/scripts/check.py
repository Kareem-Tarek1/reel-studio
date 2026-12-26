"""python check.py <video.mp4> <timing.json> <out_dir>
PASS/FIX list: length, loudness, peak, frozen or black picture, sound cut off at the end. sheet.jpg: start, middle and end of every line. One full-size frame per line (70% into it), length, audio level, loudness (LUFS), true peak and the longest silences."""
import json, pathlib, re, subprocess, sys

video, timing, out = sys.argv[1], sys.argv[2], pathlib.Path(sys.argv[3]); out.mkdir(parents=True, exist_ok=True)
tm = json.loads(pathlib.Path(timing).read_text(encoding="utf-8"))
dur = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", video], capture_output=True, text=True).stdout)
print(f"length {dur:.2f}s, expected {tm['duration']}s")
log = subprocess.run(["ffmpeg", "-i", video, "-af", "volumedetect,silencedetect=noise=-35dB:d=0.35,ebur128=peak=true:framelog=verbose", "-vn", "-f", "null", "-"], capture_output=True, text=True).stderr
for m in re.findall(r"(mean_volume: .*|max_volume: .*|silence_end: .*)", log): print(m)
loud = re.search(r"Summary:.*?I:\s+(-?[\d.]+) LUFS.*?Peak:\s+(-?[\d.]+|-inf) dBFS", log, re.S)
if loud:
    i_lufs, peak = float(loud[1]), float(loud[2])
    print(f"loudness {i_lufs} LUFS (target -14), true peak {peak} dB (limit -1){'' if abs(i_lufs + 14) <= 1 and peak < -1 else '  <-- FIX, see references/sound.md'}")
print("length", "PASS" if abs(dur - tm["duration"]) < .15 else "FIX")
pic = subprocess.run(["ffmpeg", "-i", video, "-vf", "scale=270:-2,freezedetect=n=0.0006:d=0.7,blackdetect=d=0.1:pix_th=0.06", "-an", "-f", "null", "-"], capture_output=True, text=True, errors="replace").stderr
frozen = re.findall(r"freeze_start: ([\d.]+)", pic); black = [b for b in re.findall(r"black_start:([\d.]+)", pic) if float(b) < dur - 1]
print("picture always moving", "PASS" if not frozen else f"FIX, frozen at {frozen}"); print("no black gaps", "PASS" if not black else f"FIX, black at {black}")
last = subprocess.run(["ffmpeg", "-v", "error", "-sseof", "-0.12", "-i", video, "-ac", "1", "-f", "f32le", "-"], capture_output=True).stdout
import numpy as np; x = np.frombuffer(last[:len(last) // 4 * 4], np.float32); print("sound not cut off at the end", "PASS" if not len(x) or np.abs(x).max() < .05 else "FIX, raise tail in reel.json")
long = [l["id"] for l in tm["lines"] if l["t1"] - l["t0"] > 4]; print("lines over 4 s (need two pictures):", long or "none")
from PIL import Image; import io
ims = []
for l in tm["lines"]:
    for k in (.06, .5, .94):
        b = subprocess.run(["ffmpeg", "-v", "error", "-ss", f"{l['t0'] + (l['t1'] - l['t0']) * k:.2f}", "-i", video, "-frames:v", "1", "-vf", "scale=300:-2", "-f", "image2pipe", "-c:v", "mjpeg", "-"], capture_output=True).stdout
        if b: ims.append(Image.open(io.BytesIO(b)))
W, H = ims[0].size; C = 9; S = Image.new("RGB", (C * (W + 4), -(-len(ims) // C) * (H + 4)))
for i, m in enumerate(ims): S.paste(m, ((i % C) * (W + 4), i // C * (H + 4)))
S.save(out / "sheet.jpg", quality=88); print("sheet:", out / "sheet.jpg", "(3 pictures per line)")
for i, l in enumerate(tm["lines"]):
    t = l["t0"] + (l["t1"] - l["t0"]) * 0.7
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-ss", f"{t:.2f}", "-i", video, "-frames:v", "1", str(out / f"{i:02d}_{l['id']}.png")], check=True)
print("frames in", out.resolve(), "- open each one at full size")
