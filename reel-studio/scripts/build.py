"""python build.py <project_dir>  - write index.html (HyperFrames composition) from timing.json.
A Blender project (scene.py) plays assets/film.mp4 instead of a live scene.js.
assets/fx.wav (from fx.py) is added by itself. Other audio: put files in assets/ and list them in reel.json "audio": [{"src","at","volume","dur"}]."""
import json, pathlib, sys

root = pathlib.Path(sys.argv[1])
reel = json.loads((root / "reel.json").read_text(encoding="utf-8"))
tm = json.loads((root / "timing.json").read_text(encoding="utf-8"))
if tm.get("engine") == "guess": print("WARNING: estimated timing, no voice yet; run voice.py before rendering")
D = tm["duration"]
en = reel.get("lang", "ar") == "en"
cap = dict(y=1270 if en else 1430, size=76 if en else 82, highlight="#fff" if en else "#ffd84a") | reel.get("caption", {})

def chunked(words):
    """1-3 words, breaking after punctuation so a caption never joins two sentences."""
    out, cur = [], []
    for w in words:
        cur.append(w)
        if len(cur) == 3 or w[0][-1] in ".,!?،؟…": out.append(cur); cur = []
    return out + ([cur] if cur else [])

caps, n = [], 0
for line in tm["lines"]:
    w = line["words"]
    chunks = chunked(w)
    for i, c in enumerate(chunks):
        start = c[0][1]
        end = chunks[i + 1][0][1] if i + 1 < len(chunks) else line["t1"]
        spans = " ".join(f'<span data-t="{t}">{x}</span>' for x, t in c)
        caps.append(f'<div class="clip cap" id="c{n}" data-start="{start:.3f}" data-duration="{max(0.05, min(end, D) - start - 0.001):.3f}" data-track-index="2" dir="{"ltr" if en else "rtl"}">{spans}</div>')
        n += 1

audio = [] if tm.get("engine") == "guess" else [f'<audio id="vo" data-start="0" data-duration="{D}" data-track-index="5" data-volume="1" src="assets/vo.wav"></audio>']
extra = reel.get("audio", [])
if (root / "assets/fx.wav").exists() and not any(s["src"] == "assets/fx.wav" for s in extra):
    extra = extra + [{"src": "assets/fx.wav", "volume": 1}]  # fx.py's track; levels are already set inside it
for i, s in enumerate(extra):
    audio.append(f'<audio id="a{i}" data-start="{s.get("at", 0)}" data-duration="{s.get("dur", D)}" data-track-index="{6 + i}" data-volume="{s.get("volume", 0.15)}" src="{s["src"]}"></audio>')

film = (root / "scene.py").exists()
if film and not (root / "assets/film.mp4").exists(): raise SystemExit("no assets/film.mp4 yet: run blender.py <dir> film first")
picture = (f'<video id="film" class="clip" data-start="0" data-duration="{D}" data-track-index="0" src="assets/film.mp4" muted playsinline></video>' if film
           else f'<canvas id="gl" class="clip" data-start="0" data-duration="{D}" data-track-index="0" width="1080" height="1920"></canvas>')
ready = 'let done=null;' if film else 'window.__hf=window.__hf||{};window.__hf.buildReady=window.__hf.buildReady||{};let done;window.__hf.buildReady["world"]=new Promise(r=>done=r);'
live = "" if film else f'''<script type="module">import {{build}} from "./scene.js";
const r=await build(document.getElementById("gl"),document.getElementById("ui"),{json.dumps(tm, ensure_ascii=False)});
window.__go.render=r;r(window.__go.t);window.__go.done();</script>'''
html = f'''<!doctype html>
<html lang="{reel.get("lang", "ar")}" data-resolution="portrait"><head><meta charset="UTF-8"><meta name="viewport" content="width=1080, height=1920">
<script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
<script type="importmap">{{"imports":{{"three":"./vendor/build/three.module.js","three/addons/":"./vendor/jsm/"}}}}</script>
<style>@font-face{{font-family:Montserrat;src:url(assets/fonts/Montserrat-Variable.ttf);font-weight:100 900}}*{{margin:0;padding:0;box-sizing:border-box}}html,body{{width:1080px;height:1920px;overflow:hidden;background:#000}}
canvas,video,#ui{{position:absolute;inset:0;width:1080px;height:1920px}}
.cap{{position:absolute;left:100px;right:100px;top:{cap["y"]}px;z-index:5;text-align:center;font:800 {cap["size"]}px/1.25 {"Montserrat," if en else ""}"Segoe UI",sans-serif;color:#fff;-webkit-text-stroke:12px #111;paint-order:stroke fill;text-shadow:0 8px 24px #000a}}
.cap span{{unicode-bidi:isolate}}.cap span.on{{color:{cap["highlight"]}}}</style></head><body>
<div id="root" data-composition-id="main" data-start="0" data-duration="{D}" data-width="1080" data-height="1920">
{picture}
<div id="ui" class="clip" data-start="0" data-duration="{D}" data-track-index="1"></div>
<div id="grade" class="clip" data-start="0" data-duration="{D}" data-track-index="3" style="position:absolute;inset:0;z-index:4;pointer-events:none;background:radial-gradient(ellipse 75% 62% at 50% 45%,transparent 55%,rgba(0,0,0,{reel.get("vignette", 0.2 if en else 0.55)}) 100%)"></div>
{"".join(caps)}
{"".join(audio)}
</div>
<script>const tl=gsap.timeline({{paused:true}});tl.to({{}},{{duration:{D}}});window.__timelines=window.__timelines||{{}};window.__timelines["main"]=tl;
{ready}
function marks(t){{for(const d of document.querySelectorAll(".cap")){{const s=[...d.children];let on=0;s.forEach((x,i)=>{{if(t>=+x.dataset.t)on=i}});s.forEach((x,i)=>x.classList.toggle("on",i===on))}}}}
window.__go={{render:null,t:0,done}};addEventListener("hf-seek",e=>{{window.__go.t=e.detail.time;marks(e.detail.time);window.__go.render&&window.__go.render(e.detail.time)}});</script>
{live}
</body></html>'''
(root / "index.html").write_text(html, encoding="utf-8")
print("index.html:", n, "caption chunks,", D, "s")
