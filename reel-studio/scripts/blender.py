"""python blender.py <dir> new                                    start the Blender version of a project (scene.py, people)
python blender.py <dir> new bunker|pool                           start from a finished digging and cutaway story instead
python blender.py <dir> check                                     build the scene and run through it without rendering
python blender.py <dir> person <name> '{"shirt":[.05,.25,.3]}'    make or remake one person (people/<name>.blend)
python blender.py <dir> stills <names | all | ends> [--sheet name cols width] [--scale 50]    names as in snap.py
python blender.py <dir> film [--scale 100]                        every frame; run it again after a stop and it continues (about 9 s a frame outdoors: a 40 s video takes about 3 hours)"""
import argparse, hashlib, json, os, pathlib, shutil, subprocess, sys
ap = argparse.ArgumentParser(); ap.add_argument("dir"); ap.add_argument("mode", choices=["new", "person", "stills", "film", "check"]); ap.add_argument("names", nargs="?", default="all"); ap.add_argument("opts", nargs="?", default="{}"); ap.add_argument("--sheet", nargs=3); ap.add_argument("--scale", type=int); ap.add_argument("--samples", type=int); a = ap.parse_args()
root = pathlib.Path(a.dir).resolve(); kit = pathlib.Path(__file__).resolve().parent.parent / "blender"; T = kit.parent / "template"
exe = os.environ.get("BLENDER") or shutil.which("blender") or next(map(str, (pathlib.Path.home() / "AppData/Local/Programs/BlenderPortable").glob("*/blender.exe")), None)
if not exe: raise SystemExit("Blender not found: set the BLENDER environment variable")
env = dict(os.environ, PYTHONUTF8="1", PYTHONPATH=str(kit), PYTHONDONTWRITEBYTECODE="1")
def blender(script, *args, every=1):
    p = subprocess.Popen([exe, "-b", "--python-use-system-env", "--python-exit-code", "1", "--python", str(script), "--", *map(str, args)], cwd=root, env=env, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, encoding="utf-8", errors="replace"); tail, n = [], 0
    for line in p.stdout:
        tail = tail[-40:] + [line]; n += line.startswith("FRAME")
        if line.startswith(("setting skipped", "NOTE", "s3d.when: WARNING")) or line.startswith("FRAME") and n % every == 0: print(line.rstrip(), flush=True)
    if p.wait(): raise SystemExit("Blender failed:\n" + "".join(tail))
def person(name, o): (root / "people").mkdir(exist_ok=True); blender(kit / "people.py", "make", f"people/{name}.blend", json.dumps({"name": name, **o})); print("made", name)
if a.mode == "new":
    dig = kit / "examples" / f"{a.names}.py"
    if a.names != "all" and not dig.exists(): raise SystemExit("new takes nothing, bunker or pool")
    root.mkdir(parents=True, exist_ok=True)
    if (root / "scene.py").exists(): raise SystemExit("scene.py is already there")
    if a.names != "all":
        if (root / "reel.json").exists(): raise SystemExit("reel.json is already there: use an empty folder")
        shutil.copy(dig.with_suffix(".json"), root / "reel.json")
    for f in ("hyperframes.json", "reel.json"):
        if not (root / f).exists(): shutil.copy(T / f, root / f)
    shutil.copytree(T / "assets/fonts", root / "assets/fonts", dirs_exist_ok=True); shutil.copy(kit / "scene.py" if a.names == "all" else dig, root / "scene.py")
    if a.names != "all": print("ready:", root); raise SystemExit
    person("you", dict(muscle=.38, weight=.44, age=.5, shirt=None, clothes=["male_casualsuit01/male_casualsuit01.mhclo", "shoes01/shoes01.mhclo"]))
    person("pal", dict(muscle=.4, weight=.55, age=.56, height=.5, skin="middleage_caucasian_male/middleage_caucasian_male.mhmat", hair="short04/short04.mhclo", shirt=None, clothes=["male_casualsuit05/male_casualsuit05.mhclo", "shoes05/shoes05.mhclo"])); print("ready:", root)
elif a.mode == "check": blender(root / "scene.py", "check", root / "stills", 50, 1)
elif a.mode == "person": person(a.names, json.loads(a.opts))
elif a.mode == "stills":
    n = len(json.loads((root / "timing.json").read_text(encoding="utf-8"))["lines"]); names = [f"{i + 1}{k}" for i in range(n) for k in ([""] if a.names == "all" else ["@.1", "@.5", "@.95"])] if a.names in ("all", "ends") else a.names.split(","); out = root / "stills"; blender(root / "scene.py", "stills", out, a.scale or 50, a.samples or 24, ",".join(names))
    if a.sheet:
        from PIL import Image
        s, c, w = a.sheet[0], int(a.sheet[1]), int(a.sheet[2]); h = round(w * 16 / 9); S = Image.new("RGB", (c * (w + 6), -(-len(names) // c) * (h + 6)))
        for i, x in enumerate(names): S.paste(Image.open(out / f"{x}.jpg").resize((w, h), Image.LANCZOS), (i % c * (w + 6), i // c * (h + 6)))
        S.save(out / f"{s}.jpg", quality=90)
else:
    k = hashlib.sha1(f"{a.scale} {a.samples}".encode())                     # frames belong to one version: a change to scene, kit, people or timing starts a fresh set
    for p in [*sorted(root.glob("*.py")), *sorted(kit.rglob("*.py")), root / "timing.json", *sorted((root / "people").glob("*.blend"))]: k.update(p.read_bytes())
    out = root / f"film_{k.hexdigest()[:8]}"; blender(root / "scene.py", "film", out, a.scale or 100, a.samples or 16, every=30); (root / "assets").mkdir(exist_ok=True)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-framerate", "30", "-i", str(out / "f%05d.jpg"), "-vf", "scale=1080:1920:flags=lanczos", "-c:v", "libx264", "-crf", "12", "-g", "15", "-pix_fmt", "yuv420p", str(root / "assets/film.mp4")], check=True); print("wrote assets/film.mp4, next: build.py", a.dir)
