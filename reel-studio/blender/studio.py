"""The Blender film set: light, materials, sets, camera, and the loop that renders stills or the whole film. scene.py imports * from here."""
import json, math, os, random, sys, time
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE, os.path.join(HERE, "kylo")]
import bpy, numpy as np
from mathutils import Euler, Matrix, Quaternion, Vector
import s3d
from people import Actor, calc, mix, node
V = Vector; clamp = lambda x, a=0.0, b=1.0: max(a, min(b, x))
def ease(k): k = clamp(k); return k * k * (3 - 2 * k)
def seg(t, a, b): return ease((t - a) / (b - a))                       # 0 before a, 1 after b, smooth between
def pop(t, t0, d=.3): k = clamp((t - t0) / d); return 0.0 if k <= 0 else 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2
def lerp(a, b, k): return V(a).lerp(V(b), k)

class Studio:
    """units: metres, z up, the camera usually looks toward +y"""
    def __init__(self, sky="meadow_2", sky_turn=0, sky_light=1.0, sun=3.2, sun_from=(-.55, -.6, .75), exposure=0.0, sky_blur=0):
        ROOT = os.getcwd(); self.tm = json.load(open(os.path.join(ROOT, "timing.json"), encoding="utf-8")); self.lines = self.tm["lines"]
        s3d.new_short(seconds=self.tm["duration"], sky=sky); sc = self.sc = bpy.context.scene; E = sc.eevee; R = sc.render
        for n in ("Sun", "Fill"):
            if n in bpy.data.objects: bpy.data.objects.remove(bpy.data.objects[n])
        R.resolution_x, R.resolution_y, R.fps = 1080, 1920, 30; R.use_persistent_data = True; R.use_motion_blur = False; R.image_settings.file_format = "JPEG"; R.image_settings.quality = 96; R.hair_type = "STRIP"
        def opt(o, **k):
            for a, v in k.items():
                try: setattr(o, a, v)
                except Exception as e: print("setting skipped:", a, e)
        opt(E, use_raytracing=True, ray_tracing_method="SCREEN", use_fast_gi=True, fast_gi_method="GLOBAL_ILLUMINATION", fast_gi_resolution="2", fast_gi_ray_count=2, fast_gi_step_count=8, use_shadows=True, shadow_ray_count=1, shadow_step_count=6, shadow_pool_size="1024", bokeh_max_size=80.0); opt(E.ray_tracing_options, resolution_scale="2", trace_max_roughness=.4)
        opt(sc.view_settings, view_transform="AgX", look="AgX - Medium High Contrast", exposure=exposure)
        nt = sc.world.node_tree                                          # turn the sky photo, set how strongly it lights
        for n in nt.nodes:
            if n.type == "BACKGROUND": n.inputs[1].default_value = sky_light
            if n.type == "MAPPING": n.inputs["Rotation"].default_value[2] = math.radians(sky_turn)
        self.sun = self.light("SUN", sun_from, (0, 0, 0), sun, (1, .90, .78)) if sun else None
        self.cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam")); sc.collection.objects.link(self.cam); sc.camera = self.cam; c = self.cam.data; c.sensor_fit = "VERTICAL"; c.sensor_height = 36; c.clip_start = .02; c.clip_end = 500; c.dof.use_dof = True; c.dof.aperture_blades = 7
    def on(self, line, word, n=0):
        """second at which a word of a line (1, 2, 3...) is spoken"""
        l = self.lines[line - 1]; h = [s for w, s in l["words"] if w.lower().startswith(word.lower())]
        if len(h) <= n: raise SystemExit(f'no word "{word}" in line {line}')
        return h[n]
    def frame(self, t): return round(t * 30) + 1                          # second -> frame, for the keyframed moves in s3d and human
    def beats(self):
        """the script as s3d.when() reads it: s3d.when(B, 0, "dig") = the frame on which line 1 says "dig" """
        return [dict(i=i, text=" ".join(w for w, _ in l["words"]), fs=self.frame(l["t0"]), fe=self.frame(l["t1"]), words=[dict(w=w, s=s) for w, s in l["words"]]) for i, l in enumerate(self.lines)]
    def light(self, kind, at, aim, power, color=(1, 1, 1), size=1.0):
        d = bpy.data.lights.new(kind, kind); d.energy = power; d.color = color; o = bpy.data.objects.new(kind, d); self.sc.collection.objects.link(o); o.location = at; o.rotation_mode = "QUATERNION"; o.rotation_quaternion = (V(aim) - V(at)).to_track_quat("-Z", "Y")
        if kind == "SUN": d.angle = math.radians(2)
        elif kind == "AREA": d.size = size
        else: d.shadow_soft_size = size
        return o
    def aim(self, o, at, target): o.location = at; o.rotation_quaternion = (V(target) - V(at)).to_track_quat("-Z", "Y")
    def look(self, pos, target, fov=30, focus=None, fstop=2.8, roll=0):
        """fov is vertical. Visible width at distance d is 1.125 * d * tan(fov / 2)."""
        pos, target = V(pos), V(target); c = self.cam.data; q = (target - pos).to_track_quat("-Z", "Y") @ Quaternion((0, 0, 1), math.radians(roll)); self.cam.matrix_world = Matrix.LocRotScale(pos, q, None); c.angle_y = math.radians(fov); c.dof.focus_distance = max(.05, (V(focus or target) - pos).length); c.dof.aperture_fstop = fstop
    def run(self, update=None):
        """update(t, line, u) sets the picture; leave it out when everything is keyframed (s3d, human)"""
        a = sys.argv[sys.argv.index("--") + 1:]; mode, out, pct, samples = a[0], a[1], int(a[2]), int(a[3]); sc = self.sc; update = update or (lambda *x: None); sc.render.resolution_percentage = pct; sc.eevee.taa_render_samples = samples; os.makedirs(out, exist_ok=True)
        def when(s):
            if s[0] == "t": return float(s[1:])
            i, _, k = s.partition("@"); l = self.lines[int(i) - 1]; return l["t0"] + (l["t1"] - l["t0"]) * float(k or .6)
        jobs = [(f"f{i:05d}", i / 30) for i in range(0, round(self.tm["duration"] * 30), 5 if mode == "check" else 1)] if mode in ("film", "check") else [(s, when(s)) for s in a[4].split(",")]
        jobs = [j for j in jobs if mode != "film" or not os.path.exists(f"{out}/{j[0]}.jpg")]; t0 = time.time()
        for n, (name, t) in enumerate(jobs, 1):
            i = max(k for k, l in enumerate(self.lines) if t >= l["t0"] - 1e-6 or k == 0); t1 = time.time(); sc.frame_set(self.frame(t)); update(t, i + 1, t - self.lines[i]["t0"]); bpy.context.view_layer.update(); t2 = time.time() - t1
            if mode == "check": continue
            sc.render.filepath = f"{out}/part.jpg"; bpy.ops.render.render(write_still=True); os.replace(f"{out}/part.jpg", f"{out}/{name}.jpg"); sp = (time.time() - t0) / n; print(f"FRAME {name} {n}/{len(jobs)} posing {t2:.1f} s, {sp:.1f} s each, {sp * (len(jobs) - n) / 60:.0f} min left", flush=True)
        if mode == "check": print(f"NOTE the scene builds and moves through {len(jobs)} moments without an error; nothing was rendered", flush=True)

# ---- building blocks
def group(name="g", at=(0, 0, 0), parent=None): o = bpy.data.objects.new(name, None); bpy.context.scene.collection.objects.link(o); o.location = at; o.parent = parent; return o
def show(o, on=True):
    for x in [o, *o.children_recursive]: x.hide_render = not on
def shape(name, verts, faces, mat, parent=None, at=(0, 0, 0), rot=(0, 0, 0), smooth=True, bevel=0, sharp=40):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in verts], [], faces); me.materials.append(mat); me.polygons.foreach_set("use_smooth", [smooth] * len(faces)); me.update()
    if smooth: me.set_sharp_from_angle(angle=math.radians(sharp))
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); o.parent = parent; o.location = at; o.rotation_euler = rot
    if bevel: b = o.modifiers.new("edge", "BEVEL"); b.width = bevel; b.segments = 3; b.limit_method = "ANGLE"
    return o
def box(size, at, mat, parent=None, rot=(0, 0, 0), bevel=None):
    x, y, z = (s / 2 for s in size); return shape("box", [(-x, -y, -z), (x, -y, -z), (x, y, -z), (-x, y, -z), (-x, -y, z), (x, -y, z), (x, y, z), (-x, y, z)], [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], mat, parent, at, rot, False, min(.008, min(size) * .2) if bevel is None else bevel)
def lathe(profile, mat, at=(0, 0, 0), parent=None, rot=(0, 0, 0), n=48, bevel=0):
    """spin [(radius, height), ...] around z: cups, wheels, poles, bottles"""
    vs = [(r * math.cos(6.28318531 * i / n), r * math.sin(6.28318531 * i / n), z) for r, z in profile for i in range(n)]; fs = [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(len(profile) - 1) for i in range(n)]; return shape("lathe", vs, fs + [tuple(range(n - 1, -1, -1)), tuple(range((len(profile) - 1) * n, len(profile) * n))], mat, parent, at, rot, bevel=bevel)
def cyl(r, h, at, mat, parent=None, rot=(0, 0, 0), r2=None, n=40): e = min(.004, r * .2, h * .2); r2 = r if r2 is None else r2; return lathe([(r - e, -h / 2), (r, -h / 2 + e), (r2, h / 2 - e), (r2 - e, h / 2)], mat, at, parent, rot, n)
def tube(points, r, mat, parent=None):
    """a smooth rope, pipe or cable through points; set tube.data.splines[0].points to move it"""
    c = bpy.data.curves.new("tube", "CURVE"); c.dimensions = "3D"; c.bevel_depth = r; c.bevel_resolution = 6; c.use_fill_caps = True; s = c.splines.new("NURBS"); s.points.add(len(points) - 1); s.use_endpoint_u = True; s.order_u = 3
    for p, q in zip(s.points, points): p.co = (*q, 1)
    c.materials.append(mat); o = bpy.data.objects.new("tube", c); bpy.context.scene.collection.objects.link(o); o.parent = parent; return o
photo = s3d.tex                                                          # photo("weathered_planks", tile=1.2, tint=(1.4, 1.3, 1.2)); a new name downloads from Poly Haven (CC0)
def paint(name, color, rough=.5, metal=0.0, wear=.25, coat=0.0, glow=0.0, clear=0.0):
    """a plain colour that still looks used: uneven shine and faint scratches"""
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes["Principled BSDF"]; I = b.inputs; L = nt.links.new; ob = node(nt, "TexCoord").outputs["Object"]; I["Metallic"].default_value = metal; I["Coat Weight"].default_value = coat; I["Transmission Weight"].default_value = clear
    def nz(s, d): n = node(nt, "TexNoise"); n.inputs["Scale"].default_value = s; n.inputs["Detail"].default_value = d; L(ob, n.inputs["Vector"]); return n.outputs[0]
    n = nz(7, 6); L(mix(nt, color, tuple(c * .72 for c in color), calc(nt, "MULTIPLY", n, wear * 1.4)), I["Base Color"]); L(calc(nt, "ADD", max(.03, rough - wear * .3), calc(nt, "MULTIPLY", n, wear * .6), True), I["Roughness"]); bu = node(nt, "Bump"); bu.inputs["Strength"].default_value = wear * .35; bu.inputs["Distance"].default_value = .002; L(nz(160, 4), bu.inputs["Height"]); L(bu.outputs[0], I["Normal"])
    if glow: I["Emission Color"].default_value = (*color, 1); I["Emission Strength"].default_value = glow
    if clear: m.use_raytrace_refraction = True
    return m
def leafy(name, colors):
    """thin green things: the sun shines through them; every blade has its own shade"""
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes["Principled BSDF"]; c = node(nt, "Attribute", attribute_name="col").outputs[0]; nt.links.new(c, b.inputs["Base Color"]); b.inputs["Roughness"].default_value = .55; t = node(nt, "BsdfTranslucent"); nt.links.new(c, t.inputs[0]); x = node(nt, "MixShader"); x.inputs[0].default_value = .35; nt.links.new(b.outputs[0], x.inputs[1]); nt.links.new(t.outputs[0], x.inputs[2]); nt.links.new(x.outputs[0], nt.nodes["Material Output"].inputs[0]); return m
def lawn(cx=0, cy=2, w=9, d=10, blades=90000, tall=.09, clear=(), seed=1, wide=1.0, far=True):
    """photo ground plus real curved blades in tufts. clear: [(x0, x1, y0, y1), ...] stays bare"""
    if far: lawn(cx, cy + d / 2 + 4, w * 2.6, 9, 42000, tall * 4, (), seed + 1, 3.2, False); lawn(cx, cy + d / 2 - 1, w * 1.6, 5, 30000, tall * 1.7, (), seed + 2, 1.7, False); shape("ground", [(-60, -60, 0), (60, -60, 0), (60, 60, 0), (-60, 60, 0)], [(0, 1, 2, 3)], photo("leafy_grass", tile=2.0, tint=(.62, .70, .46)), smooth=False)
    r = np.random.default_rng(seed); k = blades // 9; tx, ty = cx + (r.random(k) - .5) * w, cy + (r.random(k) - .5) * d; x, y = np.repeat(tx, 9) + r.normal(0, .022 * wide, k * 9), np.repeat(ty, 9) + r.normal(0, .022 * wide, k * 9); ok = np.ones(len(x), bool)
    for a, b, c, e in clear: ok &= ~((x > a) & (x < b) & (y > c) & (y < e))
    x, y = x[ok], y[ok]; n = len(x); h = tall * (.45 + .75 * r.random(n)) * np.repeat(.6 + .7 * r.random(k), 9)[ok]; a, wd = r.random(n) * 6.283, (.0022 + .0022 * r.random(n)) * wide; ln, ld = h * (.25 + .8 * r.random(n)), r.random(n) * 6.283; P = np.zeros((n, 7, 3))
    for j, (s, q) in enumerate(((0, -1), (0, 1), (.4, -.9), (.4, .9), (.75, -.6), (.75, .6), (1, 0))): P[:, j] = np.stack([x + np.cos(a) * wd * q + np.cos(ld) * ln * s * s, y + np.sin(a) * wd * q + np.sin(ld) * ln * s * s, h * s * (1 - .18 * s)], 1)
    T = (np.array([[0, 1, 2], [1, 3, 2], [2, 3, 4], [3, 5, 4], [4, 5, 6]])[None] + np.arange(n)[:, None, None] * 7).reshape(-1, 3); me = bpy.data.meshes.new("blades"); me.vertices.add(n * 7); me.vertices.foreach_set("co", P.astype(np.float32).ravel()); me.loops.add(T.size); me.loops.foreach_set("vertex_index", T.astype(np.int32).ravel()); me.polygons.add(len(T)); me.polygons.foreach_set("loop_start", np.arange(0, T.size, 3, dtype=np.int32)); me.polygons.foreach_set("use_smooth", np.ones(len(T), bool)); me.update(calc_edges=True)
    dry = (r.random(n) < .16)[:, None]; base = np.where(dry, (.34, .27, .10), np.stack([.07 + .08 * r.random(n), .15 + .11 * r.random(n), .025 + .02 * r.random(n)], 1)); col = np.repeat(base[:, None], 7, 1) * np.array([.45, .45, .8, .8, 1.05, 1.05, 1.15])[None, :, None]; at = me.color_attributes.new("col", "FLOAT_COLOR", "POINT"); at.data.foreach_set("color", np.concatenate([col, np.ones((n, 7, 1))], 2).astype(np.float32).ravel()); me.materials.append(leafy("grass", None)); o = bpy.data.objects.new("blades", me); bpy.context.scene.collection.objects.link(o); return o
def room(w=4, d=4, h=2.7, wall="beige_wall_001", floor="wood_floor_deck", tile=1.8):
    """three walls, floor, ceiling and skirting, open toward the camera"""
    W, F = photo(wall, tile=tile), photo(floor, tile=1.6); box((w, .1, h), (0, d / 2 + .05, h / 2), W, bevel=0); box((.1, d, h), (-w / 2 - .05, 0, h / 2), W, bevel=0); box((.1, d, h), (w / 2 + .05, 0, h / 2), W, bevel=0); box((w, d, .1), (0, 0, -.05), F, bevel=0); box((w, d, .1), (0, 0, h + .05), W, bevel=0); s = paint("skirting", (.75, .72, .66), .4); box((w, .02, .1), (0, d / 2 - .01, .05), s); box((.02, d, .1), (-w / 2 + .01, 0, .05), s); box((.02, d, .1), (w / 2 - .01, 0, .05), s)
