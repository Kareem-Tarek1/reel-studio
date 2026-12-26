"""python new.py <project_dir>   start a new reel project: people, photo textures, starter scene (about 135 MB copied)."""
import pathlib, shutil, sys
if len(sys.argv) != 2: raise SystemExit(__doc__)
T = pathlib.Path(__file__).resolve().parent.parent / "template"; dst = pathlib.Path(sys.argv[1])
if (dst / "reel.json").exists(): raise SystemExit(f"{dst} already holds a reel; pick a new folder")
shutil.copytree(T, dst, dirs_exist_ok=True); print("project ready:", dst.resolve())
