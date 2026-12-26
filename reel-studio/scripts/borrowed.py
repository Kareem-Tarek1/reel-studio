"""python borrowed.py <clip_file> <cut_seconds> <pitch.mp4> <voice.wav> <out.mp4>
Organic posts only. The clip is muted: the one Arabic voice (voice.wav) runs over hook and pitch,
so there is no language or voice change at the join. voice.wav = full reel narration;
pitch.mp4 starts at <cut_seconds> on that narration."""
import json, pathlib, subprocess, sys

clip, cut, pitch, voice, out = sys.argv[1:6]
timing = sys.argv[6] if len(sys.argv) > 6 else None  # timing.json: burns captions over the hook half
v = "scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,fps=30,setsar=1"
flt = (f"[0:v]trim=0:{float(cut)},setpts=PTS-STARTPTS,{v}[a];[1:v]{v},setpts=PTS-STARTPTS[b];"
       "[a][b]concat=n=2:v=1:a=0[joined];[2:a]alimiter=limit=0.84:level=false[aud]")
def stamp(t): return f"{int(t//3600)}:{int(t//60%60):02d}:{t%60:05.2f}"
tail = "[joined]null[vid]"
if timing:
    ev = []
    for line in json.loads(pathlib.Path(timing).read_text(encoding="utf-8"))["lines"]:
        w = line["words"]
        for i in range(0, len(w), 3):
            t0 = w[i][1]; t1 = w[i + 3][1] if i + 3 < len(w) else line["t1"]
            if t0 < float(cut): ev.append(f"Dialogue: 0,{stamp(t0)},{stamp(min(t1, float(cut)))},C,,0,0,0,,{' '.join(x for x, _ in w[i:i+3])}")
    ass = pathlib.Path(out).with_suffix(".ass")
    head = ["[Script Info]", "PlayResX: 1080", "PlayResY: 1920", "[V4+ Styles]",
            "Format: Name,Fontname,Fontsize,PrimaryColour,OutlineColour,BackColour,Bold,BorderStyle,Outline,Shadow,Alignment,MarginL,MarginR,MarginV,Encoding",
            "Style: C,Segoe UI,84,&H00FFFFFF,&H00000000,&H00000000,1,1,7,0,2,100,100,400,1", "[Events]",
            "Format: Layer,Start,End,Style,Name,MarginL,MarginR,MarginV,Effect,Text"]
    ass.write_text(chr(10).join(head + ev), encoding="utf-8")
    tail = f"[joined]ass={ass.name}[vid]"
flt = flt + ";" + tail
clip, pitch, voice, out = (str(pathlib.Path(p).resolve()) for p in (clip, pitch, voice, out))
subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", clip, "-i", pitch, "-i", voice, "-filter_complex", flt, "-map", "[vid]", "-map", "[aud]",
                "-c:v", "libx264", "-crf", "18", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", "-shortest", out], check=True, cwd=pathlib.Path(out).parent)
print(out)
