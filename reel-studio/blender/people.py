"""Realistic people made in Blender (MakeHuman bodies, CC0), dressed up so they hold in a close-up: real hair strands, living skin, wet eyes.

make   :  blender -b --python people.py -- make <out.blend> '{"name":"you","shirt":[.05,.25,.3]}'       (once per character, about 20 s)
in a scene:  you = Actor("you.blend", hair=dict(color="brown", top=.05))"""
import math, os, random, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE, os.path.join(HERE, "kylo")]
import bpy, numpy as np
from mathutils import Matrix, Quaternion, Vector as V, noise
from mathutils.bvhtree import BVHTree
import mh
HAIR = dict(black=(.012, .009, .008), brown=(.05, .024, .012), light=(.17, .09, .04), ginger=(.22, .06, .015), grey=(.32, .31, .30), white=(.75, .73, .70))

def node(nt, kind, **k):
    n = nt.nodes.new("ShaderNode" + kind)
    for a, v in k.items(): setattr(n, a, v)
    return n
def mix(nt, a, b, fac=1.0, how="MIX"):
    n = node(nt, "Mix", data_type="RGBA", blend_type=how)
    for i, v in ((0, fac), (6, a), (7, b)):
        if hasattr(v, "is_output"): nt.links.new(v, n.inputs[i])
        else: n.inputs[i].default_value = v if i == 0 else (*v, 1)
    return n.outputs[2]
def calc(nt, op, a, b=0.0, clamp=False):
    n = node(nt, "Math", operation=op, use_clamp=clamp)
    for i, v in enumerate((a, b)):
        if hasattr(v, "is_output"): nt.links.new(v, n.inputs[i])
        else: n.inputs[i].default_value = v
    return n.outputs[0]
def photos(m):
    """every picture inside a material, however deep in groups"""
    out = []
    def dive(nt):
        for n in nt.nodes:
            if n.type == "GROUP" and n.node_tree: dive(n.node_tree)
            elif n.type == "TEX_IMAGE" and n.image: out.append(n.image)
    if m and m.use_nodes: dive(m.node_tree)
    return out

class Actor(mh.Person):
    def __init__(self, blend, hair=None, tone=(.80, .62, .52), stubble=.35, seed=1, **k):
        super().__init__(blend, **k); self.seed = seed; self.rng = random.Random(seed)
        self._surface(); sh = [o for o in self.parts if "shoe" in o.name.lower()] or [self.body]; dg = bpy.context.evaluated_depsgraph_get(); self.sole = min((o.matrix_world @ v.co).z for o in sh for v in o.evaluated_get(dg).data.vertices) - self.rig.location.z
        self._skin(tone, stubble); self._eyes(); self._cloth(); self._keys()
        if hair is not False: self._hair(**(hair or {})); self._brows((hair or {}).get("color", "brown"))
    # ---- the body as it stands now, in world space
    def _surface(self):
        bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); ev = self.body.evaluated_get(dg); me = ev.to_mesh(); me.calc_loop_triangles(); W = self.body.matrix_world
        self.vs = [W @ v.co for v in me.vertices]; self.ns = [(W.to_3x3() @ v.normal).normalized() for v in me.vertices]; self.tris = [tuple(t.vertices) for t in me.loop_triangles]; self.bvh = BVHTree.FromPolygons(self.vs, self.tris); ev.to_mesh_clear()
        R = self.rig.matrix_world; self.eye = R @ self.A["eyes"]; self.mouth = R @ self.A["mouth"]; self.nose = R @ self.A["nose_tip"]; self.iod = (R @ self._rest["eye.L"].to_translation() - R @ self._rest["eye.R"].to_translation()).length
    def _skin(self, tone, stubble):
        me = self.body.data; W = self.body.matrix_world; key = me.shape_keys; co = [v.co.copy() for v in me.vertices]
        if key:                                                                  # where each point really is, body shape included
            for kb in key.key_blocks[1:]:
                if kb.value:
                    for i, c in enumerate(co): c += (kb.data[i].co - key.key_blocks[0].data[i].co) * kb.value
        E, MO, N, d = self.eye, self.mouth, self.nose, self.iod; red = me.attributes.new("red", "FLOAT", "POINT"); beard = me.attributes.new("beard", "FLOAT", "POINT"); dark = me.attributes.new("dark", "FLOAT", "POINT"); me.attributes.new("fx_scalp", "FLOAT", "POINT"); g = lambda p, c, r: math.exp(-((p - c).length / r) ** 2); self.real = [W @ c for c in co]
        for i, p in enumerate(self.real):
            if p.z < MO.z - 3 * d: continue
            s = 1 if p.x > E.x else -1; ck = V((E.x + s * .75 * d, N.y + .4 * d, N.z + .05 * d)); ear = V((E.x + s * 1.3 * d, E.y + 1.1 * d, E.z - .2 * d))
            red.data[i].value = min(1, .85 * g(p, N, .38 * d) + .6 * g(p, ck, .5 * d) + .8 * g(p, ear, .5 * d) + .25 * g(p, MO + V((0, 0, -.55 * d)), .35 * d))
            lx, up = abs(p.x - E.x), (p.z - MO.z) / d; jaw = max(0, min(1, (.42 - up) / .15 if lx < .35 * d else (.35 - up + (lx / d - .8) * .9) / .25)) * max(0, min(1, (up + 1.15) / .3)) * (p.y < E.y + 1.3 * d)
            beard.data[i].value = jaw * (1 - g(p, MO, .28 * d) * .9); dark.data[i].value = min(1, g(p, V((E.x + s * .5 * d, E.y - .3 * d, E.z - .28 * d)), .26 * d))
        for slot in self.body.material_slots:
            old = slot.material; ph = [i for i in photos(old) if i.colorspace_settings.name == "sRGB"]
            if not ph: continue
            m = bpy.data.materials.new("skin"); m.use_nodes = True; nt = m.node_tree; L = nt.links.new; b = nt.nodes["Principled BSDF"]; I = b.inputs
            at = lambda n: node(nt, "Attribute", attribute_name=n).outputs["Fac"]; ob = node(nt, "TexCoord").outputs["Object"]
            def nz(scale, detail=3): n = node(nt, "TexNoise"); n.inputs["Scale"].default_value = scale; n.inputs["Detail"].default_value = detail; L(ob, n.inputs["Vector"]); return n.outputs[0]
            t = node(nt, "TexImage", image=ph[0]); c = mix(nt, t.outputs[0], tone, 1, "MULTIPLY")
            c = mix(nt, c, (1.0, .62, .56), calc(nt, "MULTIPLY", at("red"), .62), "MULTIPLY"); c = mix(nt, c, (.74, .60, .62), calc(nt, "MULTIPLY", at("dark"), .5), "MULTIPLY")
            blot = calc(nt, "SUBTRACT", nz(38, 4), .42, True); c = mix(nt, c, (.93, .74, .68), calc(nt, "MULTIPLY", blot, 1.6, True), "MULTIPLY")
            sp = node(nt, "TexVoronoi"); sp.inputs["Scale"].default_value = 900; L(ob, sp.inputs["Vector"]); dots = calc(nt, "LESS_THAN", sp.outputs["Distance"], .42); c = mix(nt, c, (.40, .36, .36), calc(nt, "MULTIPLY", calc(nt, "ADD", calc(nt, "MULTIPLY", dots, .55), .25), calc(nt, "MULTIPLY", at("beard"), stubble)), "MULTIPLY")
            c = mix(nt, c, (.05, .03, .02), calc(nt, "MULTIPLY", at("fx_scalp"), .82)); self.scalp = c.node.inputs[7]; L(c, I["Base Color"]); I["Subsurface Weight"].default_value = .16; I["Subsurface Radius"].default_value = (1, .32, .16); I["Subsurface Scale"].default_value = .009; I["Specular IOR Level"].default_value = .42
            L(calc(nt, "ADD", .40, calc(nt, "MULTIPLY", nz(120, 3), .26)), I["Roughness"]); vo = node(nt, "TexVoronoi"); vo.inputs["Scale"].default_value = 620; L(ob, vo.inputs["Vector"]); h = calc(nt, "ADD", calc(nt, "MULTIPLY", vo.outputs["Distance"], .5), calc(nt, "MULTIPLY", nz(260, 4), .8)); bu = node(nt, "Bump"); bu.inputs["Strength"].default_value = .32; bu.inputs["Distance"].default_value = .0011; L(h, bu.inputs["Height"]); L(bu.outputs[0], I["Normal"]); slot.material = m
    def _eyes(self):
        for o in self.parts:
            n = o.name.lower()
            for slot in o.material_slots:
                m = slot.material; ph = photos(m)
                if "eyebrow" in n or "eyelash" in n:
                    if m: m.surface_render_method = "DITHERED"
                elif ("eye" in n or "high-poly" in n) and ph:
                    m2 = bpy.data.materials.new("eye"); m2.use_nodes = True; nt = m2.node_tree; b = nt.nodes["Principled BSDF"]; t = node(nt, "TexImage", image=ph[0]); mxs = m.node_tree.nodes; tr = node(nt, "BsdfTransparent"); ms = node(nt, "MixShader"); c = mix(nt, t.outputs[0], (.86, .80, .78), 1, "MULTIPLY"); L = nt.links.new
                    L(c, b.inputs["Base Color"]); b.inputs["Roughness"].default_value = .12; b.inputs["Coat Weight"].default_value = 1; b.inputs["Coat Roughness"].default_value = .02; b.inputs["Subsurface Weight"].default_value = .06; b.inputs["Subsurface Scale"].default_value = .004
                    L(t.outputs[1], ms.inputs[0]); L(tr.outputs[0], ms.inputs[1]); L(b.outputs[0], ms.inputs[2]); L(ms.outputs[0], nt.nodes["Material Output"].inputs[0]); m2.surface_render_method = "DITHERED"; slot.material = m2
                elif "teeth" in n and ph:
                    m2 = bpy.data.materials.new("teeth"); m2.use_nodes = True; nt = m2.node_tree; b = nt.nodes["Principled BSDF"]; t = node(nt, "TexImage", image=ph[0]); nt.links.new(mix(nt, t.outputs[0], (.95, .90, .82), 1, "MULTIPLY"), b.inputs["Base Color"]); b.inputs["Roughness"].default_value = .5; b.inputs["Specular IOR Level"].default_value = .15; b.inputs["Emission Color"].default_value = (.85, .74, .60, 1); b.inputs["Emission Strength"].default_value = .22; slot.material = m2   # a little own light: the mouth is a cave
    def _cloth(self):
        """cloth is never as smooth as MakeHuman's: add a weave, wrinkles and a soft edge"""
        for o in self.parts:
            if not any(k in o.name.lower() for k in ("suit", "cloth", "shoe", "fedora")): continue
            for slot in o.material_slots:
                m = slot.material
                if not m or not m.use_nodes: continue
                nt = m.node_tree; b = next((n for n in nt.nodes if n.type == "BSDF_PRINCIPLED"), None)
                if not b: continue
                L = nt.links.new; ob = node(nt, "TexCoord").outputs["Object"]; prev = b.inputs["Normal"].links[0].from_socket if b.inputs["Normal"].links else None; shoe = "shoe" in o.name.lower()
                for scale, detail, dist, st in ((9, 3, .010, .0 if shoe else .55), (1100, 1, .0006, .35)):
                    n = node(nt, "TexNoise"); n.inputs["Scale"].default_value = scale; n.inputs["Detail"].default_value = detail; n.inputs["Distortion"].default_value = 1.2 if scale < 50 else 0; L(ob, n.inputs["Vector"]); bu = node(nt, "Bump"); bu.inputs["Strength"].default_value = st; bu.inputs["Distance"].default_value = dist; L(n.outputs[0], bu.inputs["Height"])
                    if prev: L(prev, bu.inputs["Normal"])
                    prev = bu.outputs[0]
                L(prev, b.inputs["Normal"])
                if not shoe: b.inputs["Sheen Weight"].default_value = .25; b.inputs["Sheen Roughness"].default_value = .5; b.inputs["Roughness"].default_value = .82
    # ---- hair: thousands of real strands, combed from the crown, in clumps
    def _hair(self, color="brown", top=.045, sides=.016, lift=.16, part=.7, grey=0.0, count=24000):
        cap = next((o for o in self.parts if any(k in o.name.lower() for k in ("short0", "afro", "bob0", "long0", "braid", "ponytail"))), None)
        if not cap: return
        dg = bpy.context.evaluated_depsgraph_get(); ev = cap.evaluated_get(dg); me = ev.to_mesh(); me.calc_loop_triangles(); cb = BVHTree.FromPolygons([cap.matrix_world @ v.co for v in me.vertices], [tuple(t.vertices) for t in me.loop_triangles]); ev.to_mesh_clear(); cap.hide_render = cap.hide_viewport = True
        R, E, d = self.rng, self.eye, self.iod; F = (self.rig.matrix_world.to_3x3() @ V((0, -1, 0))).normalized(); X = F.cross(V((0, 0, 1))).normalized()
        def grows(m, n):
            if m.z < E.z - .7 * d or (m - E).length > 4 * d or cb.ray_cast(m - n * .004, n, .045)[0] is None: return False
            f = (m - E).dot(F) / d; return not (f > -1.4 and m.z < E.z + d * (1.05 + .95 * (f + .1) + .10 * noise.noise(m * 60)))       # the hairline: forehead and temples stay clear
        W3 = self.body.matrix_world.to_3x3(); sc = self.body.data.attributes["fx_scalp"].data
        for i, v in enumerate(self.body.data.vertices):
            if grows(self.real[i], (W3 @ v.normal).normalized()): sc[i].value = 1
        self.scalp.default_value = (*(max(.012, x * .8) for x in (HAIR.get(color, color) if isinstance(color, str) else color)), 1)
        tris, ar = [], []
        for t in self.tris:
            a, b, c = (self.vs[i] for i in t); m = (a + b + c) / 3
            n = (b - a).cross(c - a); n = n.normalized() if n.length > 0 else V((0, 0, 1))
            if not grows(m, n): continue
            tris.append((t, n)); ar.append((b - a).cross(c - a).length)
        tot = np.cumsum(ar); C = E - F * 1.55 * d + V((0, 0, .55 * d)); crown = C + V((0, 0, 1.6 * d)) - F * .75 * d
        roots = []
        for _ in range(count):
            t, n = tris[int(np.searchsorted(tot, R.random() * tot[-1]))]; u, v = R.random(), R.random()
            if u + v > 1: u, v = 1 - u, 1 - v
            a, b, c = (self.vs[i] for i in t); na, nb, nc = (self.ns[i] for i in t); roots.append((a + (b - a) * u + (c - a) * v, (na + (nb - na) * u + (nc - na) * v).normalized()))
        P, rad = np.zeros((count, 7, 3), np.float32), np.zeros((count, 7), np.float32)
        for i, (p, n) in enumerate(roots):
            q = p * 95; cl = V([math.floor(x + .5 * noise.noise(p * 260 + V((k * 9, 0, 0)))) for k, x in enumerate(q)]); w = noise.noise_vector(cl * 1.37 + V((self.seed,) * 3)); up = max(0, min(1, (1.2 - abs((p - C).dot(X)) / d) / .4)) * max(0, min(1, (p.z - E.z - .55 * d) / (.45 * d))); up = up * up * (3 - 2 * up)
            ln = (sides + (top - sides) * up) * (1 + .28 * w.x + R.uniform(-.12, .12)); fl = p - crown; fl -= n * fl.dot(n); fl = fl.normalized() if fl.length > 1e-4 else F; fl = (fl + X * part * up * 1.6 + F * .5 * up + w * .55 + noise.noise_vector(p * 900) * .10).normalized(); q = p - n * .001; fluff = R.random(); front = max(0, (p - C).dot(F) / (1.5 * d)) * up
            for k in range(7):
                P[i, k] = q; rad[i, k] = .00011 * (1 - (k / 6) ** 3 * .8); s = k / 6; dr = (fl * (.35 + s) + n * lift * (1.15 - s) * (.35 + .45 * up) + V((0, 0, .32 * front * (1 - s))) - V((0, 0, .18 * s))).normalized(); q = q + dr * ln / 6; hit = self.bvh.find_nearest(q)
                if hit[0] is not None and (q - hit[0]).dot(hit[1]) < .0012 + (.004 + .010 * fluff) * s * up: q = hit[0] + hit[1] * (.0012 + (.004 + .010 * fluff) * s * up)
        hc = bpy.data.hair_curves.new("hair"); hc.add_curves([7] * count); hc.attributes["position"].data.foreach_set("vector", P.ravel()); (hc.attributes.get("radius") or hc.attributes.new("radius", "FLOAT", "POINT")).data.foreach_set("value", rad.ravel())
        m = bpy.data.materials.new("strands"); m.use_nodes = True; nt = m.node_tree; b = nt.nodes["Principled BSDF"]; hi = node(nt, "HairInfo"); base = HAIR.get(color, color) if isinstance(color, str) else color; rd = hi.outputs["Random"]; c = mix(nt, tuple(x * .55 for x in base), tuple(min(1, x * 1.6) for x in base), rd)
        if grey: c = mix(nt, c, HAIR["grey"], calc(nt, "LESS_THAN", rd, grey))
        nt.links.new(c, b.inputs["Base Color"]); b.inputs["Roughness"].default_value = .42; b.inputs["Specular IOR Level"].default_value = .35; hc.materials.append(m); o = bpy.data.objects.new("hair", hc); self.col.objects.link(o); self._to_head(o); self.hair = o
    def _brows(self, color, count=300):
        """each brow is its own bunch of hairs, so moods can lift, lower and tilt it"""
        E, d, R = self.eye, self.iod, self.rng; self.brow = []; base = HAIR.get(color, color) if isinstance(color, str) else color; m = bpy.data.materials.new("brow"); m.use_nodes = True; b = m.node_tree.nodes["Principled BSDF"]; b.inputs["Base Color"].default_value = (*(x * .7 for x in base), 1); b.inputs["Roughness"].default_value = .5
        for o in self.parts:
            if "eyebrow" in o.name.lower(): o.hide_render = True
        for s in (-1, 1):
            P, rad = [], []; piv = V((E.x + s * .5 * d, E.y - .5 * d, E.z + .36 * d))
            for _ in range(count):
                u = R.random() ** .85; z = .30 + .12 * math.sin(min(1, u / .68) * 1.57) - .16 * max(0, u - .68) / .32; th = .105 * (1 - .72 * u) * min(1, .35 + u * 5); h = self.bvh.ray_cast(V((E.x + s * (.17 + .72 * u) * d, E.y - 2 * d, E.z + (z + R.uniform(-1, 1) * th) * d)), V((0, 1, 0)))
                if h[0] is None: continue
                q, n = h[0], h[1]; ln = d * R.uniform(.10, .17) * (1 - .35 * u); a = 1.15 * (1 - u) ** 2 - .25 * u + R.uniform(-.15, .15); t = V((s * math.cos(a), 0, math.sin(a))); t = (t - n * t.dot(n)).normalized()
                for k in range(4): P.append(q - piv + t * ln * k / 3 + n * (.0004 + .0016 * math.sin(k / 3 * 2.6))); rad.append(.00009 * (1 - (k / 3) ** 2 * .8))
            hc = bpy.data.hair_curves.new("brow"); hc.add_curves([4] * (len(P) // 4)); hc.attributes["position"].data.foreach_set("vector", np.array(P, np.float32).ravel()); (hc.attributes.get("radius") or hc.attributes.new("radius", "FLOAT", "POINT")).data.foreach_set("value", rad); hc.materials.append(m); o = bpy.data.objects.new("brow", hc); o.location = piv; self.col.objects.link(o); bpy.context.view_layer.update(); self._to_head(o); self.brow.append((s, o, o.matrix_local.copy()))
    def _to_head(self, o):
        W = o.matrix_world.copy(); o.parent = self.rig; o.parent_type = "BONE"; o.parent_bone = "head"; bpy.context.view_layer.update(); o.matrix_world = W
    # ---- expressions that read at phone size: shape keys on top of the face bones
    def _keys(self):
        E, MO, d = self.eye, self.mouth, self.iod; k_ = d / .064; self.ek = []
        for o in self.parts:
            if not (o is self.body or "eyebrow" in o.name.lower()): continue
            me = o.data; W3 = o.matrix_world.to_3x3().inverted()
            if o is self.body: real = self.real
            else: real = [o.matrix_world @ v.co for v in me.vertices]
            if not me.shape_keys: o.shape_key_add(name="Basis", from_mix=False)
            ks = {n: o.shape_key_add(name="x_" + n, from_mix=False) for n in ("smile", "browup", "browin", "browdown", "sad", "sneer")}; brow = o is not self.body
            for k in ks.values(): k.slider_min, k.slider_max = -1.5, 1.6
            for i, c in enumerate(real):
                if c.z < MO.z - 1.2 * d or c.y > E.y + 1.2 * d: continue
                D = {}
                for s in (-1, 1):
                    r = c - V((E.x + s * .42 * d, MO.y + .19 * d, MO.z)); w = math.exp(-(r.length / (.34 * d)) ** 2); D["smile"] = D.get("smile", V()) + V((s * .0055, .006, .0085)) * w; D["sad"] = D.get("sad", V()) + V((s * .001, .001, -.0075)) * w
                    ck = math.exp(-((c - V((E.x + s * .62 * d, MO.y + .25 * d, MO.z + .55 * d))).length / (.3 * d)) ** 2); D["smile"] += V((s * .001, -.0025, .003)) * ck; nw = math.exp(-((c - V((E.x + s * .2 * d, self.nose.y + .2 * d, self.nose.z))).length / (.17 * d)) ** 2); D["sneer"] = D.get("sneer", V()) + V((s * .001, 0, .004)) * nw
                    wb = math.exp(-((c.x - E.x - s * .52 * d) / (.42 * d)) ** 2 - ((c.z - (E.z + .4 * d)) / (.2 * d)) ** 2); wb *= 1 if brow else max(0, min(1, (c.z - (E.z + .125 * d)) / (.19 * d))); wi = math.exp(-((c.x - E.x - s * .27 * d) / (.28 * d)) ** 2)
                    for n, v in (("browup", V((0, 0, .0105))), ("browin", V((0, 0, .0135 * wi - .004 * (1 - wi)))), ("browdown", V((-s * .002 * wi, -.001, -.009 * wi + .004 * (1 - wi))))): D[n] = D.get(n, V()) + v * wb
                for n, v in D.items():
                    if v.length > 1e-5: ks[n].data[i].co = ks[n].data[i].co + W3 @ v * 1.3 * k_
            self.ek.append(ks)
    MOODS = dict(calm=dict(), happy=dict(smile=.9, browup=.25, lids=-.12), laugh=dict(smile=1.25, jaw=11, lids=-.3, browup=.4, lips=.4), smug=dict(smile=.7, browdown=.35, lids=-.35, sneer=.4), shock=dict(browup=1.4, lids=.9, jaw=13, lips=.5), scared=dict(browin=1.4, lids=.8, jaw=5, sad=.6), angry=dict(browdown=1.4, sneer=1, lids=-.15, sad=.5), sad=dict(browin=1.2, sad=1.1, lids=-.3), strain=dict(browdown=1.1, lids=-.6, sneer=1, jaw=4, lips=.5), think=dict(browup=.5, sad=.25, lids=-.1))
    def mood(self, name="calm", k=1.0, talk=0.0, blink=0.0, **more):
        """every frame: the mood at strength k, talk 0..1 opens the mouth, blink 0..1 shuts the eyes"""
        f = {**self.MOODS[name], **more}; g = lambda n: f.get(n, 0) * k; self._face_bones(jaw=g("jaw") + 7 * talk, lids=max(-1, g("lids") * (1 - blink) - blink), brows=0, lips=g("lips") + .3 * talk)
        for ks in self.ek:
            for n, b in ks.items(): b.value = g(n)
        c = self.iod / .064 * 1.3; dz = .0098 * g("browup") + .0045 * g("browin") - .0035 * g("browdown"); A = self.pb["head"].bone.matrix_local.to_3x3().inverted()      # rig axes -> head-bone axes
        for s, o, M in getattr(self, "brow", ()): T = A.to_4x4() @ Matrix.Translation((0, -.0006 * abs(dz) / .01, dz * c)) @ Matrix.Rotation(s * (.30 * g("browin") - .30 * g("browdown")), 4, "Y") @ A.inverted().to_4x4(); t = M.to_translation(); o.matrix_local = Matrix.Translation(t) @ T @ Matrix.Translation(-t) @ M

    # ---- standing, sitting, living: call at() first in every frame, then arms, then mood
    def at(self, t, x=0.0, y=0.0, facing=0.0, crouch=0.0, sit=0.0, pitch=0.0, yaw=0.0, roll=0.0, bend=0.0, lean=0.0, life=1.0, z=0.0):
        """whole body at second t, breathing and shifting a little. facing 0 looks at the camera (-y), + turns to their left. sit = seat height in metres"""
        s = self.seed * 2.1; self.rig.location = (x, y, z); self.rig.rotation_euler = (0, 0, math.radians(facing)); R = self._rest; hipz = R["upperleg01.L"].to_translation().z
        for q in "LR":
            hip, knee, foot = (R[f"{n}.{q}"].to_translation() for n in ("upperleg01", "lowerleg01", "foot")); a = math.radians(crouch); u, w = (knee - hip).normalized(), (foot - knee).normalized()
            if sit: u, w = V((.10 * (1 if q == "L" else -1), -1, .02)).normalized(), V((0, .02, -1)).normalized()
            elif crouch: u, w = Quaternion((1, 0, 0), -a) @ u, Quaternion((1, 0, 0), a) @ w
            M = self.rig.matrix_world.to_3x3(); self._aim(f"upperleg01.{q}", u, through=f"lowerleg01.{q}"); self._aim(f"lowerleg01.{q}", w, through=f"foot.{q}"); self._set_world_rot(f"foot.{q}", R[f"foot.{q}"].to_3x3())
        self._upd(); drop = min((self.pb[f"foot.{q}"].matrix.to_translation().z - R[f"foot.{q}"].to_translation().z) for q in "LR"); self.rig.location.z = z - drop - self.sole
        self.look(pitch=pitch + life * .8 * math.sin(t * 1.1 + s), yaw=yaw + life * 1.6 * math.sin(t * .7 + s * 2), roll=roll + life * .9 * math.sin(t * .9 + s), spine=bend + life * .7 * math.sin(t * 1.9 + s), lean=lean + life * .6 * math.sin(t * .6 + s)); self.relax()
    def reach(self, side, target, k=1.0, curl=.25, hand_dir=None, palm=None, elbow=(0, .4, -1)):
        """blend the hand from hanging (k 0) to a world point (k 1). hand_dir = where the fingers point, palm = where the palm looks (world directions)"""
        sx = 1 if side == "L" else -1; M = self.rig.matrix_world; S = M @ self.pb[f"upperarm01.{side}"].matrix.to_translation(); rest = S + M.to_3x3() @ V((.07 * sx, -.06, -.55)); w = rest.lerp(V(target), k); mid = 4 * k * (1 - k); w += M.to_3x3() @ V((.06 * sx, -.12, 0)) * mid
        d = V(hand_dir) if hand_dir else (V(target) - S).normalized(); self.arm(side, w, elbow_hint=tuple(M.to_3x3() @ V((elbow[0] + .25 * sx, elbow[1], elbow[2]))), hand_dir=(M.to_3x3() @ V((.05 * sx, -.05, -1))).lerp(d, k), palm=palm if k > .5 else None); self.fingers(side, curl=.18 + (curl - .18) * k, thumb=.1 + .4 * curl * k)
    def head(self):
        """where the eyes are now: the point to focus on"""
        return self.rig.matrix_world @ self.pb["head"].matrix @ self._rest["head"].inverted() @ self.A["eyes"]
    def blink(self, t): p = (t + self.seed * 1.7) % 3.3; return max(0.0, 1 - abs(p - .08) / .08) if p < .16 else 0.0

if __name__ == "__main__" and "make" in sys.argv: i = sys.argv.index("make"); import json; mh.make(sys.argv[i + 1], json.loads(sys.argv[i + 2]) if len(sys.argv) > i + 2 else {})
