"""python master.py <raw.mp4> <out.mp4>   fixed gain + limiter to -14 LUFS with the true peak below -1 dB (loudnorm hangs on this PC)."""
import re, subprocess, sys
raw, out = sys.argv[1:3]
def level(f):
    log = subprocess.run(["ffmpeg", "-i", f, "-af", "ebur128=peak=true:framelog=verbose", "-vn", "-f", "null", "-"], capture_output=True, text=True, encoding="utf-8", errors="replace").stderr
    m = re.search(r"Summary:.*?I:\s+(-?[\d.]+) LUFS.*?Peak:\s+(-?[\d.]+|-inf) dBFS", log, re.S)
    if not m: raise SystemExit(f"no sound measured in {f}")
    return float(m[1]), float(m[2])
i, p = level(raw)
if i < -60: raise SystemExit("the video is silent")
gain, lim = -14 - i, .84
for _ in range(4):
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", raw, "-af", f"volume={gain:.2f}dB,alimiter=limit={lim:.3f}:level=false", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", out], check=True)
    i, p = level(out); print(f"gain {gain:.1f} dB, limit {lim:.2f} -> {i} LUFS, peak {p} dB")
    if abs(i + 14) <= .7 and p < -1: break
    gain += max(-3, min(3, -14 - i)); lim *= .93 if p >= -1 else 1
else: raise SystemExit("not on target: check the voice file")
