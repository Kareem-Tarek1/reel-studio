// "How you invented the door". One stone hut: front wall at z 0, inside is z < 0, outside z > 0. Seen from inside, +x is screen left.
// Every cut and every prop move lands on a spoken word from timing.json, so a new voice re-times the film.
import { THREE, stage, daylight, people, reach, bend, grab, pop, garden, cloudySky, surface, texBox, texturesReady, rnd, ease } from './kit.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';

export async function build(canvas, ui, timing) {
  const st = stage(canvas, { exposure: 1.0 }), { renderer, scene, camera, composer, key, rim } = st;
  composer.renderTarget1.samples = composer.renderTarget2.samples = 4;      // smooth edges
  daylight(st, { sky: 0xb9d0e2, fogNear: 14, fogFar: 150 });
  // contact shadows in corners, between planks, under feet
  const ao = new GTAOPass(scene, camera, 1080, 1920); ao.updateGtaoMaterial({ radius: 0.35, distanceExponent: 1.2, thickness: 0.6, scale: 1.25, samples: 12 }); composer.insertPass(ao, 1);
  const fill = new THREE.DirectionalLight(0xfff3e6, 0.6); scene.add(fill, fill.target);
  const lamp = new THREE.PointLight(0xffe2bd, 4, 8, 1.6); lamp.position.set(0.4, 2.3, -2.2); scene.add(lamp);
  const L = Object.fromEntries(timing.lines.map(l => [l.id, l])), D = timing.duration, T = Object.fromEntries(timing.lines.map(l => [l.id, l.t0]));
  const W = (id, word, n = 0) => { const w = L[id].words.filter(x => x[0].toLowerCase().startsWith(word))[n]; if (!w) throw new Error(`no "${word}" in ${id}`); return w[1]; };
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...o });
  const put = (geo, m, x, y, z, parent = scene) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; parent.add(o); return o; };
  const box = (w, h, d, m, x, y, z, parent) => put(new THREE.BoxGeometry(w, h, d), m, x, y, z, parent);
  const tbox = (w, h, d, m, x, y, z, parent, tile = 1.5) => put(texBox(w, h, d, tile), m, x, y, z, parent);
  const cyl = (a, b, h, m, x, y, z, parent, n = 24) => put(new THREE.CylinderGeometry(a, b, h, n), m, x, y, z, parent);
  const group = (x, y, z, parent = scene) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };

  // ---------- cast ----------
  const lift = (m, a, b, c) => { m.color.setRGB(a, b, c); return m; };
  const actor = await people(scene, ['ryan', 'carlos']);
  const you = actor('ryan'), pal = actor('carlos', { phase: 1.3, scale: 0.98 });
  const at = (p, x, z, ry = 0) => { p.root.position.set(x, z > 0.45 ? 0 : 0.05, z); p.root.rotation.set(0, ry, 0); };
  const hands = (p, curl = 0.3) => { p.fingers('l', curl); p.fingers('r', curl); };

  // ---------- outside ----------
  cloudySky(scene, { top: '#2f68b0', low: '#cfe0ec', cloud: 1 });
  const lawn = garden(scene, { trees: [[-4.6, 9, 1.2], [3.2, 13, 1.35], [0.4, 21, 1.2], [8.5, 8, 1], [-9, 15, 1.2], [-6.5, -5, 1.25], [6.4, -7, 1.3], [-11, -14, 1.3], [11, -12, 1.2]], bare: [[-2.7, 2.7, -4.3, 0.55]], blades: 150000, area: [24, 24] });
  { const f = lawn.children?.find(o => o.geometry?.type === 'CircleGeometry'); if (f) f.material.color.setRGB(0.42, 0.6, 0.2); }
  const conc = lift(surface('concrete_wall_006', { repeat: [6, 3], side: THREE.DoubleSide }), 1.9, 1.85, 1.75), plant = group(0, 0, -30), towers = [], puffs = [];
  const steam = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); for (let i = 0; i < 90; i++) { const a = rnd(i) * 6.28, d = Math.sqrt(rnd(i + 1)) * 80, x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d, r = 22 + rnd(i + 2) * 26, l = 226 + rnd(i + 3) * 29 - (y - 128) * 0.3; const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(${l},${l + 3},${l + 6},.35)`); q.addColorStop(1, `rgba(${l},${l + 3},${l + 6},0)`); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  for (const [x, z, s] of [[-3.6, 0, 1.75], [5.4, -3, 1.7]]) {
    const pts = []; for (let i = 0; i <= 30; i++) { const h = i / 30; pts.push(new THREE.Vector2(s * (1.25 + 1.15 * Math.pow(Math.abs(h - 0.72) / 0.72, 1.7)), h * 6.6 * s)); }
    const tw = group(x, 0, z, plant); towers.push(tw); put(new THREE.LatheGeometry(pts, 64), conc, 0, 0, 0, tw); put(new THREE.TorusGeometry(1.34 * s, 0.075 * s, 8, 64), conc, 0, 6.6 * s, 0, tw).rotation.x = Math.PI / 2; put(new THREE.TorusGeometry(1.34 * s, 0.09 * s, 8, 64), mat(0xb8382e), 0, 5.9 * s, 0, tw).rotation.x = Math.PI / 2;
    for (let i = 0; i < 14; i++) { const p = new THREE.Sprite(new THREE.SpriteMaterial({ map: steam, transparent: true, depthWrite: false })); scene.add(p); puffs.push({ p, T: V(x, 6.6 * s, z), i }); }
  }

  // ---------- hut ----------
  const stone = surface('rustic_stone_wall', { tint: 0xd8d2c6 }), wood = lift(surface('weathered_planks'), 1.9, 1.85, 1.75), oak = lift(surface('wood_table_001', { rough: 1 }), 1.9, 2.3, 2.1), slab = surface('concrete_wall_006', { tint: 0x9b968c });
  const hut = group(0, 0, 0), H = 2.7;
  for (const s of [-1, 1]) { tbox(1.75, H, 0.35, stone, s * 1.375, H / 2, 0, hut); tbox(0.35, H, 3.6, stone, s * 2.075, H / 2, -1.975, hut); }
  tbox(1.0, H - 2.15, 0.35, stone, 0, 2.15 + (H - 2.15) / 2, 0, hut); const backWall = tbox(4.5, H, 0.35, stone, 0, H / 2, -3.6, hut);
  tbox(5.1, 0.24, 4.6, slab, 0, H + 0.12, -1.8, hut, 2.4);
  tbox(3.8, 0.1, 3.4, lift(surface('wood_floor_deck'), 1.5, 2.3, 2.3), 0, 0, -1.8, hut, 1.6); tbox(1.0, 0.09, 0.62, stone, 0, 0.005, 0.12, hut);
  for (const s of [-1, 1]) { tbox(0.1, 2.15, 0.42, wood, s * 0.5, 1.075, 0, hut, 0.9); tbox(0.17, 2.32, 0.05, wood, s * 0.615, 1.16, -0.2, hut, 0.9); }
  tbox(1.4, 0.17, 0.05, wood, 0, 2.235, -0.201, hut, 0.9); tbox(1.1, 0.1, 0.42, wood, 0, 2.12, 0, hut, 0.9); for (let i = -1; i < 2; i++) tbox(0.14, 0.16, 3.3, wood, i * 1.3, H - 0.08, -1.8, hut, 0.9);
  // the throne: plank box with a hole, a lid leaning on the wall, a roll of paper
  const loo = group(0, 0.05, -2.95, hut); for (let i = 0; i < 6; i++) tbox(0.196, 0.4, 0.05, oak, -0.5 + i * 0.2, 0.2, 0.26, loo, 0.7); tbox(1.24, 0.05, 0.62, oak, 0, 0.425, 0, loo, 0.7); for (const s of [-1, 1]) tbox(0.05, 0.4, 0.55, oak, s * 0.59, 0.2, 0, loo, 0.7);
  const seat = put(new THREE.TorusGeometry(0.2, 0.035, 12, 40), mat(0xefe9dc, { roughness: 0.35 }), 0, 0.455, 0.02, loo); seat.rotation.x = Math.PI / 2; seat.scale.y = 1.15;
  const lid = put(new THREE.CylinderGeometry(0.24, 0.24, 0.025, 40), mat(0xefe9dc, { roughness: 0.35 }), 0, 0.71, -0.29, loo); lid.rotation.x = Math.PI / 2 - 0.12;
  { const r = group(0.47, 0.51, 0.12, loo), paper = mat(0xf6f3ec, { roughness: 0.95 }); cyl(0.06, 0.06, 0.11, paper, 0, 0, 0, r, 32); cyl(0.021, 0.021, 0.112, mat(0x8a6a48), 0, 0, 0, r); const tail = box(0.002, 0.11, 0.09, paper, 0.061, -0.02, 0, r); tail.rotation.x = Math.PI / 2; }
  // candle on a shelf, so the back wall is not empty
  tbox(0.6, 0.035, 0.2, oak, -1.15, 1.5, -3.33, hut, 0.6); cyl(0.03, 0.03, 0.13, mat(0xf0e4c4), -1.25, 1.58, -3.33, hut); const flame = put(new THREE.SphereGeometry(0.014, 12, 10), new THREE.MeshBasicMaterial({ color: 0xffd98a }), -1.25, 1.67, -3.33, hut); flame.scale.y = 1.9; cyl(0.05, 0.04, 0.09, mat(0x7c4a32, { roughness: 0.5 }), -1.0, 1.565, -3.33, hut);

  // ---------- leather ----------
  const RW = 1.28, RH = 2.12, NX = 26, NY = 46, sheet = new THREE.PlaneGeometry(RW, RH, NX, NY).scale(-1, 1, 1), leather = group(0, 2.24, -0.255);
  const hideM = lift(surface('brown_leather', { rough: 1.25, side: THREE.DoubleSide, repeat: [1, 1.6] }), 1.25, 1.75, 1.5); put(sheet, hideM, 0, 0, 0, leather).frustumCulled = false;
  const roll = cyl(1, 1, RW + 0.02, hideM, 0, 0, 0, leather, 28); roll.rotation.z = Math.PI / 2;
  const iron = mat(0x3a3a3c, { roughness: 0.45, metalness: 0.75 }), steel = mat(0x8e9195, { roughness: 0.32, metalness: 0.85 }), brass = mat(0xd8a234, { roughness: 0.28, metalness: 0.85 });
  const tacks = [-0.58, -0.2, 0.2, 0.58].map(x => put(new THREE.SphereGeometry(0.02, 14, 10), iron, x, -0.03, -0.015, leather));
  // hang(u unrolled, lift by the wind, flutter): each column is a strip whose angle adds up from the top
  const hang = (t, u, lift, flutter) => {
    const p = sheet.attributes.position, len = 0.1 + (RH - 0.1) * u, ds = RH / NY; let end = [0, 0];
    for (let i = 0; i <= NX; i++) {
      const c = i / NX, x = (0.5 - c) * RW; let y = 0, z = 0;
      for (let j = 0; j <= NY; j++) {
        const s = j * ds; p.setXYZ(j * (NX + 1) + i, x * (1 - 0.05 * lift * s / RH) - 0.12 * lift * s / RH, y, z + 0.012 * Math.sin(x * 9 + 1) * s / RH);
        if (s < len) { const a = lift * (1.75 + 0.7 * c) * ease(s / 0.75) + flutter * 0.32 * (s / RH) * Math.sin(s * 5 - t * 15 + c * 2.4); y -= Math.cos(a) * ds; z -= Math.sin(a) * ds; }
      }
      if (i === NX >> 1) end = [y, z];
    }
    p.needsUpdate = true; sheet.computeVertexNormals(); const r = 0.03 + 0.055 * (1 - u); roll.visible = u < 0.995; roll.scale.set(r, 1, r); roll.position.set(0, end[0], end[1] - r * 0.6); roll.rotation.x = -u * 22;
  };

  // ---------- door: pivot on screen-right edge, planks run toward +x; opening is rotation.y > 0 (into the room) ----------
  const PX = -0.56, PZ = -0.245, door = group(PX, 0.06, PZ), PW = 0.224, DH = 2.1, planks = [];
  for (let i = 0; i < 5; i++) { const g = group(PW * (i + 0.5), DH / 2, 0, door), c = [1, 0.88, 1.1, 0.94, 1.05][i], w = lift(surface('weathered_planks'), 2.6 * c, 2.45 * c, 2.25 * c), geo = texBox(PW - 0.006, DH - 0.012 * (i % 3), 0.045, 0.95), uv = geo.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setX(k, uv.getX(k) + i * 0.27); put(geo, w, 0, 0, 0, g); planks.push(g); }
  const braces = group(0, 0, -0.04, door); for (const y of [0.32, 1.78]) tbox(1.06, 0.13, 0.035, wood, 0.56, y, 0, braces, 0.9); const diag = tbox(1.62, 0.11, 0.03, wood, 0.56, 1.05, 0.002, braces, 0.9); diag.rotation.z = 0.97;
  const nails = []; for (let i = 0; i < 5; i++) for (const y of [0.32, 1.78]) for (const d of [-0.05, 0.05]) { const n = put(new THREE.SphereGeometry(0.009, 8, 6), iron, PW * (i + 0.5) + d, y, -0.058, door); nails.push([n, i]); }
  const strap = y => { const g = group(0, y, -0.062, door); box(0.44, 0.05, 0.01, steel, 0.24, 0, 0, g); const tip = cyl(0.025, 0.025, 0.01, steel, 0.46, 0, 0, g); tip.rotation.x = Math.PI / 2; const screws = [0.09, 0.24, 0.39].map(x => { const s = group(x, 0, -0.008, g); const c = cyl(0.014, 0.014, 0.008, iron, 0, 0, 0, s, 18); c.rotation.x = Math.PI / 2; box(0.022, 0.004, 0.003, mat(0x151515), 0, 0, -0.005, s); return s; }); return { g, screws }; };
  const leafP = y => { const g = group(PX, y + 0.06, PZ - 0.062); box(0.13, 0.13, 0.01, steel, -0.075, 0, 0.004, g); cyl(0.018, 0.018, 0.15, steel, 0, 0, -0.004, g); for (const [x, q] of [[-0.05, 0.035], [-0.1, -0.035]]) { const c = cyl(0.012, 0.012, 0.008, iron, x, q, -0.004, g, 16); c.rotation.x = Math.PI / 2; } return g; };
  const hinges = [[strap(1.62), leafP(1.62)], [strap(0.5), leafP(0.5)]];
  // latch: a bar that pivots on the door and falls into a hook on the frame
  const LY = 1.2, latch = group(0.72, LY, -0.075, door); box(0.1, 0.11, 0.012, iron, 0, 0, 0.012, latch); const bar = group(0, 0, -0.008, latch); box(0.6, 0.038, 0.014, iron, 0.27, 0, 0, bar); { const c = cyl(0.022, 0.022, 0.03, steel, 0, 0, -0.004, bar); c.rotation.x = Math.PI / 2; }
  const hook = group(0.655, LY + 0.06, -0.24); box(0.075, 0.16, 0.012, iron, 0, -0.01, 0.006, hook); box(0.05, 0.022, 0.085, iron, 0, -0.035, -0.04, hook); box(0.05, 0.085, 0.014, iron, 0, 0.0, -0.09, hook);
  // bolt: brass rod through two rings on the door, into a socket on the wall side
  const BY = 0.98, boltG = group(0.86, BY, -0.066, door); box(0.44, 0.1, 0.012, iron, 0, 0, 0, boltG); for (const x of [-0.17, 0.17]) { const r = put(new THREE.TorusGeometry(0.026, 0.009, 10, 24), iron, x, 0, -0.03, boltG); r.rotation.y = Math.PI / 2; box(0.03, 0.02, 0.03, iron, x, -0.03, -0.014, boltG); }
  const rod = group(0, 0, -0.03, boltG); { const c = cyl(0.017, 0.017, 0.46, brass, 0, 0, 0, rod); c.rotation.z = Math.PI / 2; const k = cyl(0.009, 0.009, 0.06, brass, -0.06, 0, -0.035, rod); k.rotation.x = Math.PI / 2; put(new THREE.SphereGeometry(0.021, 18, 14), brass, -0.06, 0, -0.07, rod); }
  const socket = group(0.66, BY + 0.06, -0.24); box(0.1, 0.12, 0.014, iron, 0, 0, 0.006, socket); { const r = put(new THREE.TorusGeometry(0.028, 0.011, 10, 24), iron, 0, 0, -0.095 + 0.024, socket); r.rotation.y = Math.PI / 2; box(0.03, 0.02, 0.05, iron, 0, -0.03, -0.03, socket); }
  // hammer and the friend's thin stick
  const hammer = group(0, 0, 0); cyl(0.015, 0.018, 0.32, oak, 0, 0, 0, hammer); { const h = cyl(0.026, 0.026, 0.13, steel, 0, 0.16, 0.01, hammer); h.rotation.x = Math.PI / 2; }
  const stick = group(0, 0, 0); { const s = box(0.012, 0.03, 0.5, surface('bark_brown_02'), 0, 0, 0, stick); s.castShadow = true; }
  const blown = Array.from({ length: 22 }, (_, i) => { const m = put(new THREE.CircleGeometry(0.03 + rnd(i) * 0.02, 5), mat([0x7c8c3a, 0xa0803a, 0x5f7a35][i % 3], { side: THREE.DoubleSide, ...(i % 4 === 1 ? { color: 0xf6f3ec } : {}) }), 0, 0, 0); m.scale.y = 0.55; return m; });

  // reactor dome with the warning sign, the giant fan, its cable and the big switch
  const dome = group(1.0, 0, -7, plant); cyl(1.5, 1.5, 2.6, conc, 0, 1.3, 0, dome, 40); put(new THREE.SphereGeometry(1.5, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2), mat(0xd6d2c8, { roughness: 0.6 }), 0, 2.6, 0, dome);
  { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#f2c500'; g.beginPath(); g.arc(128, 128, 126, 0, 7); g.fill(); g.fillStyle = '#151515'; for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(128, 128); g.arc(128, 128, 104, i * 2.094 - 2.094, i * 2.094 - 1.047); g.fill(); } g.fillStyle = '#f2c500'; g.beginPath(); g.arc(128, 128, 30, 0, 7); g.fill(); g.fillStyle = '#151515'; g.beginPath(); g.arc(128, 128, 20, 0, 7); g.fill(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; for (const z of [1.52, -1.52]) { const o = put(new THREE.CircleGeometry(0.95, 48), mat(0xffffff, { map: t, transparent: true }), 0, 1.5, z, dome); o.castShadow = false; if (z < 0) o.rotation.y = Math.PI; } }
  const fan = group(0.5, 0, 4.6), red = mat(0x9c1610, { roughness: 0.6, metalness: 0.05 }), rotor = group(0, 1.35, 0, fan);
  for (const r of [0.68, 0.5, 0.3]) for (const z of [-0.13, 0.13]) put(new THREE.TorusGeometry(r, r > 0.6 ? 0.028 : 0.006, 10, 56), r > 0.6 ? red : steel, 0, 1.35, z, fan);
  for (let i = 0; i < 16; i++) for (const z of [-0.13, 0.13]) { const a = i / 16 * Math.PI * 2, o = cyl(0.005, 0.005, 0.68, steel, Math.sin(a) * 0.34, 1.35 + Math.cos(a) * 0.34, z, fan, 6); o.rotation.z = -a; }
  for (let i = 0; i < 5; i++) { const b = group(0, 0, 0, rotor); b.rotation.z = i / 5 * Math.PI * 2; const o = box(0.2, 0.5, 0.012, steel, 0, 0.34, 0, b); o.rotation.y = 0.5; } { const o = cyl(0.1, 0.1, 0.2, red, 0, 1.35, 0.02, fan); o.rotation.x = Math.PI / 2; }
  for (const s of [-1, 1]) { const o = box(0.06, 1.35, 0.06, red, s * 0.5, 0.62, 0.05, fan); o.rotation.z = -s * 0.35; } box(1.5, 0.06, 0.5, red, 0, 0.05, 0.05, fan);
  const cable = put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(0.6, 0.06, 4.8), V(1.3, 0.05, 5.6), V(0.7, 0.05, 7.5), V(1.8, 0.05, 10), V(1.0, 0.05, 18)]), 80, 0.035, 10), mat(0xe06a14, { roughness: 0.5 }), 0, 0, 0);
  const sw = group(-0.32, 0, 4.2); box(0.08, 1.0, 0.08, iron, 0, 0.5, 0, sw); box(0.17, 0.24, 0.1, mat(0xe3b81c, { roughness: 0.5 }), 0, 1.1, 0, sw); const lever = group(-0.11, 1.1, 0, sw); cyl(0.013, 0.013, 0.3, steel, 0, 0.15, 0, lever); put(new THREE.SphereGeometry(0.035, 18, 14), red, 0, 0.31, 0, lever);

  const blob = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), q = g.createRadialGradient(64, 64, 4, 64, 64, 64); q.addColorStop(0, 'rgba(0,0,0,.75)'); q.addColorStop(0.5, 'rgba(0,0,0,.35)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })();
  const feet = [you, pal].flatMap(p => ['l', 'r'].map(q => { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.46), new THREE.MeshBasicMaterial({ map: blob, transparent: true, depthWrite: false })); m.rotation.order = 'YXZ'; m.renderOrder = 1; scene.add(m); return [p, q, m]; }));

  // ---------- helpers ----------
  const cam = (p, l, fov = 42, roll = 0) => { camera.fov = fov; camera.position.copy(p); camera.up.set(Math.sin(roll), Math.cos(roll), 0); camera.lookAt(l); camera.updateProjectionMatrix(); fill.position.copy(p).add(V(0.7, 0.7, 0)); fill.target.position.copy(l); };
  const mix = (a, b, k) => a.clone().lerp(b, k), seg = (t, a, b) => Math.min(1, Math.max(0, (t - a) / (b - a))), E = (t, a, d) => ease((t - a) / d);
  const kick = (t, t0, amp = 0.05, len = 0.45) => (t < t0 || t > t0 + len) ? V(0, 0, 0) : V(Math.sin(t * 71), Math.sin(t * 93 + 1), 0).multiplyScalar(amp * (1 - (t - t0) / len));
  const wp = (o, x, y, z) => { o.updateWorldMatrix(true, false); return o.localToWorld(V(x, y, z)); };
  const bump = (t, t0, d) => { const k = (t - t0) / d; return k <= 0 || k >= 1 ? 0 : Math.sin(k * Math.PI); };
  const strikes = (t, times) => times.reduce((a, h) => t < h - 0.22 || t > h + 0.12 ? a : t < h - 0.07 ? ease((t - h + 0.22) / 0.15) : t < h ? 1 - Math.pow((t - h + 0.07) / 0.07, 2) : 0.15 * bump(t, h, 0.12), 0);
  // hammer held at a point, head toward +z rotated by yaw, pulled back by k
  const strike = (p, side, pt, yaw, k) => { hammer.visible = true; hammer.rotation.set(-1.0 * k, yaw, 0, 'YXZ'); hammer.position.copy(pt).add(V(-0.12 * Math.sin(yaw) * k, -0.03 * k, -0.14 * Math.cos(yaw) * k)); hammer.updateWorldMatrix(true, true); grab(p, side, wp(hammer, 0, -0.08, 0), V(0, 1, 0).applyQuaternion(hammer.quaternion)); };
  const hips = (p, sides = ['l', 'r']) => { for (const s of sides) { const k = s === 'l' ? 1 : -1; reach(p, s, wp(p.root, k * 0.19, 1.03, 0.07), 1, V(k, 0, -0.5).applyQuaternion(p.root.quaternion)); p.fingers(s, 0.65); } };
  const lookIn = (t, wave = 0) => { bend(pal, 'spine_01', 24); bend(pal, 'spine_02', 12); bend(pal, 'neck_01', -14, 5 * Math.sin(t * 2.1), 9); pal.crouch(0.12); for (const s of ['l', 'r']) { const k = s === 'l' ? 1 : -1; if (wave > 0 && s === 'r') continue; const kn = pal.bone('calf_' + s).getWorldPosition(V(0, 0, 0)); reach(pal, s, kn.add(V(0, 0.13, 0)).add(V(0, 0, 0.11).applyQuaternion(pal.root.quaternion)), 1, V(k, 0.1, -0.3).applyQuaternion(pal.root.quaternion)); pal.fingers(s, 0.35); } if (wave > 0) { const a = 0.13 * Math.sin(t * 15); reach(pal, 'r', mix(wp(pal.root, -0.3, 0.9, 0.2), wp(pal.root, -0.42 + a, 1.56, 0.28), wave), 1, V(-1, -0.8, 0).applyQuaternion(pal.root.quaternion)); pal.fingers('r', 0.03); } };
  const onLoo = t => { at(you, 0, -2.78, 0); you.pose(t); you.sit(0.475); };
  const leaves = (t, t0, x0 = 0) => blown.forEach((m, i) => { const k = (t - t0) * (1 + rnd(i + 9) * 0.8) - rnd(i + 5) * 0.35; m.visible = k > 0 && k < 1.5; m.position.set(x0 + (rnd(i + 1) - 0.5) * 0.9 + 0.35 * Math.sin(k * 5 + i), 0.5 + rnd(i + 2) * 1.5 - 0.35 * k * k + 0.12 * Math.sin(k * 9 + i), 0.6 - 2.3 * k); m.rotation.set(k * 9 + i, k * 7, i); });

  const w = {
    stop: W('hook', 'stop'), staring: W('hook', 'staring'), nail: W('leather', 'nail'), sheet: W('leather', 'sheet'), leather: W('leather', 'leather'), clever: W('leather', 'clever'), over: W('leather', 'doorway'),
    wind: W('gust', 'wind'), lifts: W('gust', 'lifts'), there: W('gust', 'there'), again: W('gust', 'again'),
    drag: W('heavy', 'dragging'), breaking: W('heavy', 'breaking'), back: W('heavy', 'back'), hinge: W('hinges', 'hinges'), down: W('hinges', 'down'), edge: W('hinges', 'edge'), now: W('hinges', 'now'), swings: W('hinges', 'swings'),
    nuke: W('swing', 'nuclear'), plantW: W('swing', 'plant'), just: W('swing', 'just'), run: W('swing', 'run'), fan: W('swing', 'fan'), blows: W('swing', 'blows'), latch: W('latch', 'latch'), drops: W('latch', 'drops'), hook: W('latch', 'hook'), shuts: W('latch', 'shuts'), much: W('latch', 'much'),
    still: W('open', 'still'), fuck: W('open', 'fucking'), open: W('open', 'open'), bolt: W('bolt', 'bolt'), slides: W('bolt', 'slides'), wall: W('bolt', 'wall'), nothing: W('bolt', 'nothing'), moves: W('bolt', 'moves'), pull: W('bolt', 'pull'), backB: W('bolt', 'back'), has: W('outside', 'has'), wait: W('outside', 'wait'), outside: W('outside', 'outside'),
  };
  const plankAt = [W('planks', 'wooden'), W('planks', 'planks'), W('planks', 'nailed'), W('planks', 'side', 0), W('planks', 'side', 1)].map(x => x + 0.12), lurch = [w.drag + 0.05, W('heavy', 'every'), W('heavy', 'single'), W('heavy', 'time')];

  function render(t) {
    // ---- which parts exist at this point of the story ----
    leather.visible = t >= T.leather && t < T.planks + 0.4; hang(t, 1, 0, 0); leather.position.set(0, 2.24, -0.255); leather.rotation.set(0, 0, 0); roll.visible = false; tacks.forEach(o => { o.visible = true; });
    door.visible = t >= T.planks; door.position.set(PX, 0.06, PZ); door.rotation.set(0, 0, 0); planks.forEach((g, i) => { g.visible = true; g.position.set(PW * (i + 0.5), DH / 2, 0); g.rotation.set(0, 0, 0); });
    braces.visible = true; braces.position.z = -0.04; nails.forEach(([n]) => { n.visible = true; });
    hinges.forEach(([s, l]) => { s.g.visible = l.visible = t >= T.hinges; s.g.scale.setScalar(1); l.scale.setScalar(1); s.screws.forEach(q => { q.position.z = -0.008; q.rotation.z = 0.6; }); });
    latch.visible = hook.visible = t >= T.latch; latch.scale.setScalar(1); hook.scale.setScalar(1); bar.rotation.z = 0; boltG.visible = socket.visible = t >= T.bolt; boltG.scale.setScalar(1); socket.scale.setScalar(1); rod.position.x = 0.16;
    backWall.visible = !(t >= w.blows - 0.06 && t < T.latch); hammer.visible = stick.visible = false; blown.forEach(m => { m.visible = false; }); you.root.visible = pal.root.visible = true;
    const plantOn = t >= T.swing, end = t >= T.outside, fanOn = t >= w.just - 0.05 && t < T.latch; plant.visible = plantOn; plant.position.z = end ? -30 : 27; plant.rotation.y = end ? 0 : Math.PI; dome.visible = !end; towers.forEach(o => o.scale.set(1, 1, 1)); dome.scale.y = 1; fan.visible = cable.visible = sw.visible = fanOn;
    const outsideShot = t < w.stop - 0.06 || t >= T.outside || (t >= T.swing && t < w.blows - 0.06); key.position.set(5.5, 7.5, 5); key.target.position.set(0, 0.8, -0.5); rim.position.set(-5, 5, 6); rim.target.position.set(0, 1, -1); lamp.intensity = 4 + 0.15 * Math.sin(t * 11); fill.intensity = outsideShot ? 0.55 : 0.75; key.intensity = 2.6; ao.enabled = !outsideShot || t < T.leather;

    if (t < w.stop - 0.06) {                                      // over the friend's shoulder, pushing in on you
      onLoo(t); bend(you, 'spine_01', 10); for (const [s, k] of [['l', 1], ['r', -1]]) { reach(you, s, wp(you.root, k * 0.17, 0.66, 0.36), 1, V(k, 0, -0.4)); you.fingers(s, 0.4); } bend(you, 'Head', -2, 6 * Math.sin(t * 2)); you.face('worried', 1.1, 'angry', 0.3);
      at(pal, -0.43, 0.75, Math.PI + 0.12); pal.pose(t); bend(pal, 'spine_01', 8); bend(pal, 'Head', 4, -6, 6);
      const k = ease(seg(t, 0, w.stop)); cam(V(0.3 - 0.16 * k, 1.66 - 0.12 * k, 3.5 - 1.25 * k), V(-0.12, 1.16 - 0.06 * k, -1.6), 45);
    } else if (t < T.leather) {                                   // the friend, staring
      you.root.visible = false; at(pal, 0.02, 0.62, Math.PI); pal.pose(t); lookIn(t); bend(pal, 'Head', -6, -24, 2);
      const z = E(t, w.staring, 0.16); pal.face('creep', 0.7 + 0.4 * z); const k = seg(t, w.stop, T.leather); cam(V(0.06, 1.4, -2.5 + 1.35 * z + 0.12 * k).add(kick(t, w.staring, 0.012, 0.3)), V(0.03, 1.02 + 0.32 * z, 0.3), 46 - 14 * z);
    } else if (t < w.clever - 0.1) {                              // nailing the leather up
      const hits = [w.nail + 0.04, w.sheet + 0.06], u = E(t, w.leather, 0.5); hang(t, 0.06 + 0.94 * u, 0, 0.35 * u * (1 - E(t, w.leather + 0.4, 0.5))); roll.visible = u < 0.99; tacks.forEach((o, i) => { o.visible = t >= hits[i % 2] - 0.02; });
      at(you, -0.12, -0.78, 0.04); you.pose(t); bend(you, 'Head', -14, 0); bend(you, 'spine_01', -4); const d = E(t, w.leather, 0.4);
      if (d < 1) { reach(you, 'l', mix(V(0.3, 2.13, -0.34), V(0.34, 1.2, -0.5), d), 1, V(1, -0.6, -0.4)); you.fingers('l', 0.5); }
      strike(you, 'r', mix(V(-0.32, 2.05, -0.43), V(-0.42, 1.0, -0.6), d), 0, d > 0 ? 0 : strikes(t, hits));
      at(pal, 0.12, 0.85, Math.PI); pal.pose(t); bend(pal, 'Head', 6, 0, 14 * Math.sin(t * 3)); bend(pal, 'spine_01', 6, 0, 10 * Math.sin(t * 3)); pal.face('worried', 1.1); pal.root.visible = u < 0.97;
      const k = ease(seg(t, T.leather, w.clever)); cam(V(0.95 - 0.35 * k, 1.5, -3.05 + 0.1 * k).add(kick(t, hits[0], 0.012, 0.2)).add(kick(t, hits[1], 0.012, 0.2)), V(-0.02, 1.4, -0.3), 45);
    } else if (t < T.gust) {                                      // "Clever!" to camera
      at(you, 0.0, -0.8, Math.PI - 0.12); you.pose(t); hips(you); const n = E(t, w.clever, 0.25); bend(you, 'Head', -1 * n, -14, 4 * n); bend(you, 'spine_01', -5); you.face('smug', 0.7, 'smile', 1);
      pal.root.visible = false; const k = seg(t, w.clever - 0.1, T.gust); cam(V(0.3, 1.5, -2.55 + 0.2 * k), V(0, 1.5, -0.8), 38, 0.03);
    } else if (t < T.planks) {                                    // the wind lifts it; there he is
      you.root.visible = false; const l = E(t, w.lifts - 0.05, 0.4), gust = E(t, w.wind - 0.2, 0.3); hang(t, 1, 0.93 * l * (1 + 0.05 * Math.sin(t * 13)), 0.5 * gust); leaves(t, w.wind - 0.1);
      at(pal, 0.05, 0.62, Math.PI); pal.pose(t); lookIn(t, E(t, w.again - 0.12, 0.25)); pal.face('creep', 1.1); pal.root.visible = l > 0.02;
      const k = ease(seg(t, w.there - 0.1, T.planks)); cam(V(0.5 - 0.3 * k, 1.35, -2.95 + 0.75 * k).add(kick(t, w.lifts, 0.03, 0.5)), V(0.1, 1.12 + 0.1 * k, 0), 48);
    } else if (t < T.heavy) {                                     // planks slam in, one per word
      const off = E(t, T.planks, 0.4); leather.position.y = 2.24 - 2.4 * off * off; leather.rotation.x = 0.5 * off; leather.position.z = -0.255 - 0.5 * off;
      planks.forEach((g, i) => { const k = seg(t, plankAt[i] - 0.3, plankAt[i]), q = k * k; g.visible = k > 0; g.position.x += (i % 2 ? 0.5 : -0.3) * (1 - q); g.position.z = -1.0 * (1 - q); g.position.y += 0.35 * (1 - q); g.rotation.set(0.5 * (1 - q), 0, (i % 2 ? -0.5 : 0.4) * (1 - q)); });
      const br = E(t, plankAt[4] - 0.05, 0.12); braces.visible = br > 0; braces.position.z = -0.04 - 0.4 * (1 - br); nails.forEach(([n]) => { n.visible = br >= 1; });
      at(you, -1.12, -0.72, 0.75); you.pose(t); bend(you, 'spine_01', 6); bend(you, 'Head', 2, 16); strike(you, 'r', V(-0.66, 1.42, -0.52), 0.55, strikes(t, plankAt)); reach(you, 'l', V(-0.58, 1.12, -0.33), 1, V(0.4, -1, -0.4)); you.fingers('l', 0.15); you.face('strain', 0.5 + 0.6 * strikes(t, plankAt), 'smile', 0.35);
      at(pal, 0.25, 0.7, Math.PI); pal.pose(t); lookIn(t); pal.face('sad'); const k = ease(seg(t, T.planks, T.heavy)); cam(plankAt.reduce((v, h) => v.add(kick(t, h, 0.014, 0.18)), V(0.65 - 0.4 * k, 1.5, -3.3 + 0.15 * k)), V(-0.42, 1.22, -0.35), 56);
    } else if (t < w.breaking - 0.1) {                            // dragging it aside, lurch by lurch
      const off = lurch.reduce((a, h) => a + 0.17 * E(t, h, 0.22), 0), pull = lurch.reduce((a, h) => a + bump(t, h - 0.08, 0.36), 0); door.position.set(PX + off, 0.06, PZ - 0.1); door.rotation.z = -0.035 * pull;
      const ex = PX + off + 1.12; at(you, ex + 0.36, -0.56, -Math.PI / 2 + 0.12); you.pose(0.4 + off * 1.4, 'Walk'); you.crouch(0.12 + 0.05 * pull, -0.05); bend(you, 'spine_01', 2 - 9 * pull); bend(you, 'Head', 4, -38);
      grab(you, 'r', wp(door, 1.115, 1.28, 0.0), V(0, 1, 0), null, 0.45); grab(you, 'l', wp(door, 1.115, 0.95, 0.0), V(0, 1, 0), null, 0.45); you.face('strain', 0.7 + 0.6 * pull);
      at(pal, -0.12, 1.1, Math.PI); pal.pose(t); bend(pal, 'Head', 4, 0, 8); pal.face('smile'); const k = ease(seg(t, T.heavy, w.breaking)); cam(lurch.reduce((v, h) => v.add(kick(t, h, 0.012, 0.2)), V(-0.2, 1.45, -3.35 + 0.1 * k)), V(0.6, 1.15, -0.45), 60);
    } else if (t < T.hinges) {                                    // back gives out
      door.position.set(PX + 0.52, 0.06, PZ - 0.1); const g = E(t, w.breaking, 0.3); at(you, 0.42, -0.95, Math.PI - 0.55); you.pose(t); you.crouch(0.12 * g); bend(you, 'spine_01', 26 * g, 0, 8 * g); bend(you, 'Head', -16 * g, 0, 6);
      reach(you, 'l', mix(wp(you.root, 0.3, 0.9, 0.1), wp(you.root, 0.21, 1.0, -0.05), g), 1, V(1, 0.2, -0.5).applyQuaternion(you.root.quaternion)); you.fingers('l', 0.2); reach(you, 'r', wp(door, 0.98, 1.3, -0.09), 1, V(0.6, -1, 0)); you.fingers('r', 0.1); you.face('strain', 0.9, 'sad', 0.7);
      pal.root.visible = false; const k = seg(t, w.breaking - 0.1, T.hinges); cam(V(0.0, 1.42, -2.95 + 0.25 * k).add(kick(t, w.back, 0.02, 0.35)), V(0.4, 1.32, -0.95), 46, 0.05);
    } else if (t < w.now - 0.05) {                                // hinges, macro, camera slides down the edge
      you.root.visible = pal.root.visible = false; [[w.hinge, 0], [w.edge, 1]].forEach(([h, i]) => { const [s, l] = hinges[i], v = Math.max(0.001, pop(t, h - 0.12, 0.28)); s.g.visible = l.visible = t > h - 0.12; s.g.scale.setScalar(v); l.scale.setScalar(v); s.screws.forEach((q, j) => { const e = E(t, h + 0.04 * j, 0.3); q.position.z = -0.008 - 0.05 * (1 - e); q.rotation.z = 9 * (1 - e) + 0.6; }); });
      const k = E(t, w.down, Math.max(0.2, w.edge - w.down)); cam(V(0.02 + 0.03 * Math.sin(t), 1.66 - 1.02 * k, -1.18).add(kick(t, w.hinge, 0.006, 0.2)).add(kick(t, w.edge, 0.006, 0.2)), V(-0.4, 1.67 - 1.1 * k, -0.28), 48, 0.05);
    } else if (t < T.swing) {                                     // one finger and it swings
      const a = E(t, w.now + 0.15, 0.85); door.rotation.y = 1.62 * a + 0.05 * Math.sin((t - w.now) * 6) * seg(t, w.swings, T.swing);
      at(you, 0.78, -1.0, Math.PI + 0.5); you.pose(t); const h = E(t, w.now + 0.5, 0.3); reach(you, 'l', mix(wp(door, 1.08, 1.15, -0.09), wp(you.root, 0.33, 1.1, 0.24), h), 1, V(0.4, -1, 0.2)); you.fingers('l', 0.1); reach(you, 'r', mix(wp(you.root, -0.27, 0.9, 0.06), wp(you.root, -0.36, 1.22, 0.24), h), 1, V(-1, -1, 0).applyQuaternion(you.root.quaternion)); you.fingers('r', 0.05);
      bend(you, 'Head', -3, -20 * (1 - h) + 6, 5 * h); you.face('smile', 1.2, 'shock', 0.35 * h); at(pal, -0.1, 3.2, Math.PI); pal.pose(t, 'Idle'); pal.face('smile');
      const k = ease(seg(t, w.now, T.swing)); cam(V(0.1, 1.45, -3.35 + 0.2 * k), V(0.4, 1.2, -0.6), 57);
    } else if (t < w.just - 0.05) {                               // your friend builds a nuclear power plant
      you.root.visible = false; door.visible = true; at(pal, -0.25, 4.2, Math.PI + 0.1); pal.pose(t); [[w.nuke, 0], [w.plantW, 1]].forEach(([h, i]) => { const v = Math.max(0.001, pop(t, h - 0.12, 0.45)); towers[i].scale.set(1, v, 1); }); dome.scale.y = Math.max(0.001, pop(t, W('swing', 'power') - 0.1, 0.4));
      const g = E(t, w.nuke - 0.1, 0.3), b = 0.03 * Math.sin(t * 9); for (const [q, k] of [['l', 1], ['r', -1]]) { reach(pal, q, mix(wp(pal.root, k * 0.24, 0.95, 0.14), wp(pal.root, k * 0.62, 1.5 + b, 0.1), g), 1, V(k, -1, 0).applyQuaternion(pal.root.quaternion)); pal.fingers(q, 0.05); } bend(pal, 'spine_01', -7 * g); bend(pal, 'Head', -4, 0, 6 * Math.sin(t * 3)); pal.face('laugh', 0.6 + 0.5 * g);
      const k = ease(seg(t, T.swing, w.just)); cam(V(0.45 - 0.2 * k, 0.95, 0.95 - 0.35 * k).add(kick(t, w.nuke, 0.05, 0.45)).add(kick(t, w.plantW, 0.05, 0.45)), V(-0.1, 1.5, 4.2), 56, 0.03);
    } else if (t < w.blows - 0.06) {                              // he throws the switch, the giant fan spins up
      you.root.visible = false; const th = E(t, w.run - 0.05, 0.2), a = Math.max(0, t - w.run); rotor.rotation.z = 9 * a * a; lever.rotation.x = -1.0 + 2.0 * th; at(pal, -0.72, 4.5, Math.PI - 0.25); pal.pose(t); bend(pal, 'spine_01', 9 * th); lever.updateWorldMatrix(true, true); reach(pal, 'r', wp(lever, 0, 0.31, 0.05), 1, V(-0.7, -1, 0).applyQuaternion(pal.root.quaternion)); pal.fingers('r', 0.9); hips(pal, ['l']); bend(pal, 'Head', 4, 22 * (1 - E(t, w.fan, 0.3)), 0); pal.face('creep', 1, 'laugh', 0.3);
      const k = ease(seg(t, w.just, w.blows)); cam(V(-0.3 + 0.3 * k, 1.3, 0.75 - 0.15 * k).add(kick(t, w.fan, 0.012, 0.5)), V(-0.06, 1.2, 4.5), 52, -0.04);
    } else if (t < T.latch) {                                     // from behind you on the toilet: the door is blown wide open
      const h = w.blows + 0.08, g = E(t, h - 0.05, 0.2), r = t > h + 0.16 ? 0.14 * Math.exp(-(t - h - 0.16) * 6) * Math.sin((t - h) * 24) : 0; door.rotation.y = 1.66 * g - Math.abs(r) + 0.02 * g * Math.sin(t * 40); leaves(t, h - 0.05); rotor.rotation.z = t * 31;
      onLoo(t); const j = E(t, h, 0.2); bend(you, 'spine_01', 6 - 20 * j); for (const [q, k] of [['l', 1], ['r', -1]]) { reach(you, q, mix(wp(you.root, k * 0.17, 0.66, 0.36), wp(you.root, k * 0.42, 1.2, 0.34), j), 1, V(k, -0.6, -0.4)); you.fingers(q, 0.4 - 0.35 * j); } you.face('shock');
      at(pal, -0.36, 3.4, Math.PI); sw.visible = false; pal.pose(t); const a = 0.13 * Math.sin(t * 15); reach(pal, 'r', wp(pal.root, -0.36 + a, 1.68, 0.22), 1, V(-1, -0.8, 0).applyQuaternion(pal.root.quaternion)); pal.fingers('r', 0.03); bend(pal, 'Head', 3, 0, 9); pal.face('laugh', 1.2);
      const k = seg(t, w.blows, T.latch); cam(V(0.62, 1.75, -4.35).add(kick(t, h + 0.12, 0.035, 0.5)), V(0.02, 1.05, -0.4), 48 - 5 * k);
    } else if (t < w.much - 0.12) {                               // latch, macro
      you.root.visible = pal.root.visible = false; const cl = seg(t, w.drops - 0.05, w.shuts + 0.05); door.rotation.y = 0.32 * (1 - cl * cl); latch.visible = t > w.latch - 0.1; latch.scale.setScalar(Math.max(0.001, pop(t, w.latch - 0.1, 0.28))); hook.visible = t > w.hook - 0.3; hook.scale.setScalar(Math.max(0.001, pop(t, w.hook - 0.3, 0.25)));
      const f = seg(t, w.shuts + 0.05, w.shuts + 0.17); bar.rotation.z = 0.5 * (1 - f * f) + (f >= 1 ? 0.05 * Math.exp(-(t - w.shuts - 0.17) * 12) * Math.abs(Math.sin((t - w.shuts) * 30)) : 0);
      const k = ease(seg(t, T.latch, w.much)); cam(V(0.0 + 0.1 * k, 1.42, -2.0 + 0.55 * k).add(kick(t, w.shuts + 0.06, 0.012, 0.25)), V(0.42, 1.22, -0.3), 38, -0.04);
    } else if (t < T.open) {                                      // "Much better!", feet up in peace
      onLoo(t); pal.root.visible = false; bend(you, 'spine_01', -7); bend(you, 'Head', 6, -8, 4 * Math.sin((t - w.much) * 5)); for (const [s, k] of [['l', 1], ['r', -1]]) { const hd = you.bone('Head').getWorldPosition(V(0, 0, 0)); reach(you, s, hd.add(V(k * 0.125, 0.1, -0.1)), 1, V(k, 0.5, 0.25)); you.fingers(s, 0.2); } you.face('smile', 1.2, 'laugh', 0.25);
      const k = seg(t, w.much - 0.12, T.open); cam(V(-0.32, 1.12, -1.12 - 0.12 * k), V(0, 1.0, -2.8), 40, 0.04);
    } else if (t < w.fuck - 0.05) {                               // a stick through the gap lifts the latch
      you.root.visible = pal.root.visible = false; const i = E(t, T.open, 0.3), up = E(t, w.still - 0.05, 0.32); stick.visible = true; stick.position.set(0.578, 1.19 + 0.17 * up, 0.12 - 0.26 * i); bar.rotation.z = 0.5 * up;
      const k = ease(seg(t, T.open, w.fuck)); cam(V(0.02, 1.4, -1.5 + 0.22 * k), V(0.48, 1.27, -0.3), 38, -0.05);
    } else if (t < w.open - 0.1) {                                // your face
      onLoo(t); pal.root.visible = false; const sh = Math.sin(t * 60) * 0.6; bend(you, 'spine_01', 12); bend(you, 'Head', -9 + sh, 0, sh); for (const [s, k] of [['l', 1], ['r', -1]]) { reach(you, s, wp(you.root, k * 0.3, 1.02, 0.3), 1, V(k, -0.7, -0.2)); you.fingers(s, 0.55); } you.face('shock', 1.05, 'angry', 0.25);
      cam(V(0.08, 1.2, -1.62 - 0.5 * seg(t, w.fuck, w.open)).add(kick(t, w.fuck, 0.02, 0.5)), V(0, 1.24, -2.75), 41, 0.05);
    } else if (t < T.bolt) {                                      // it flies open, he celebrates
      const g = E(t, w.open - 0.05, 0.16); door.rotation.y = 1.68 * g; bar.rotation.z = 0.5 * (1 - E(t, w.open + 0.1, 0.2)); you.root.visible = false; at(pal, 0.02, 0.5 - 0.35 * E(t, w.open, 0.4), Math.PI); pal.pose(t);
      const u = E(t, w.open + 0.02, 0.22), b = 0.05 * Math.sin(t * 17); for (const [s, k] of [['l', 1], ['r', -1]]) { reach(pal, s, mix(wp(pal.root, k * 0.3, 1, 0.2), wp(pal.root, k * 0.36, 1.86 + b, 0.12), u), 1, V(k, -0.6, 0).applyQuaternion(pal.root.quaternion)); pal.fingers(s, 0.9); } bend(pal, 'spine_01', -6 * u); bend(pal, 'Head', -4, 0, 5); pal.face('laugh', 1.1);
      cam(V(0.3, 1.3, -2.75 + 0.35 * seg(t, w.open, T.bolt)).add(kick(t, w.open + 0.08, 0.04, 0.45)), V(0, 1.36, 0.1), 44, 0.04);
    } else if (t < w.nothing - 0.06) {                            // bolt, macro, your hand slides it home
      pal.root.visible = false; boltG.scale.setScalar(Math.max(0.001, pop(t, w.bolt - 0.1, 0.28))); socket.scale.setScalar(Math.max(0.001, pop(t, w.bolt, 0.28))); const s = E(t, w.slides, Math.max(0.15, w.wall - w.slides)); rod.position.x = -0.05 + 0.21 * s;
      at(you, 0.78, -0.78, -Math.PI / 2 + 0.1); you.pose(t); bend(you, 'spine_01', 22); const h = E(t, w.bolt + 0.02, 0.22); grab(you, 'l', mix(V(0.6, 0.9, -0.75), wp(rod, -0.06, 0, -0.075), h), V(0, 0, -1), V(0, -1, -0.5), 0.75);
      const k = ease(seg(t, T.bolt, w.nothing)); cam(V(-0.3 + 0.1 * k, 1.32, -1.5 + 0.12 * k).add(kick(t, w.wall, 0.01, 0.22)), V(0.46, 1.06, -0.36), 46, 0.04);
    } else if (t < T.outside) {                                   // rattles, holds; you pull it back
      pal.root.visible = false; const r = bump(t, w.nothing, 0.3) + bump(t, w.moves, 0.3); door.rotation.y = 0.012 * r * Math.sin(t * 70); const pl = E(t, w.pull, Math.max(0.15, w.backB - w.pull + 0.1)); rod.position.x = 0.16 - 0.2 * pl;
      at(you, 0.92 - 0.16 * E(t, W('bolt', 'until') - 0.1, 0.35), -0.82, -Math.PI / 2 - 0.35); you.pose(t); const g = E(t, W('bolt', 'until'), 0.3); bend(you, 'Head', 4, 14 - 26 * g, 0); bend(you, 'spine_01', 16 * g); if (g > 0) grab(you, 'l', mix(wp(you.root, 0.2, 1.05, 0.12), wp(rod, -0.06, 0, -0.075), g), V(0, 0, -1), V(0, -1, -0.5), 0.75); else hips(you, ['l']); hips(you, ['r']); you.face('smug', 1, 'smile', 0.5);
      const k = ease(seg(t, w.nothing, T.outside)); cam(V(-0.2 + 0.1 * k, 1.5, -3.1 + 0.2 * k).add(kick(t, w.nothing, 0.012, 0.25)).add(kick(t, w.moves, 0.012, 0.25)), V(0.62, 1.26, -0.6), 50);
    } else {                                                      // locked out; pull back to the cooling towers
      you.root.visible = false; const turn = E(t, w.outside - 0.05, 0.4); at(pal, 0.02, 0.62, Math.PI * (1 - turn) + 0.12 * turn); pal.pose(t); const hits = [T.outside + 0.15, w.has, w.wait], q = strikes(t, hits);
      if (turn < 0.5) { reach(pal, 'r', V(0.18, 1.5 + 0.06 * q, -0.08 + 0.3 * q), 1, V(1, -0.6, 0.2)); pal.fingers('r', 0.95); reach(pal, 'l', V(-0.22, 1.28, -0.1), 1, V(-1, -0.6, 0.2)); pal.fingers('l', 0.1); bend(pal, 'spine_01', 8); }
      else { const u = (turn - 0.5) * 2, dn = E(t, w.outside + 0.9, 0.4); for (const [s, k] of [['l', 1], ['r', -1]]) { reach(pal, s, mix(wp(pal.root, k * 0.28, 0.85, 0.08), wp(pal.root, k * 0.42, 1.18, 0.22), u * (1 - dn)), 1, V(k, -1, -0.2)); pal.fingers(s, 0.15); } bend(pal, 'Head', 6 + 8 * dn, 0, 7); } pal.face('sad', 1.2);
      door.rotation.y = 0.006 * q; const k = ease(seg(t, T.outside + 0.1, D - 0.3)); cam(V(0.95 - 0.55 * k, 1.5 + 0.7 * k, 3.7 + 3.9 * k), V(0.05 + 0.1 * k, 1.3 + 1.25 * k, 0), 44 + 4 * k);
    }
    plant.updateWorldMatrix(true, true); puffs.forEach(({ p, T: q, i }) => { const o = wp(plant, q.x, q.y, q.z), up = q.x < 0 ? w.nuke : w.plantW; p.visible = end || (plantOn && t > up + 0.25); const c = (t * 0.12 + i / 14 + (q.x > 0 ? 0.037 : 0)) % 1, grow = end ? 1 : Math.min(1, (t - up) * 1.4); p.position.set(o.x + (rnd(i) - 0.5) * 1.8 + c * 3.4, o.y + 0.4 + c * 6.5 * grow, o.z + (rnd(i + 3) - 0.5) * 1.5); p.scale.setScalar(2.8 + c * 4.4); p.material.opacity = 0.95 * Math.min(1, c * 7) * (1 - c); p.material.rotation = i * 2.1 + c; });
    feet.forEach(([p, q, m]) => { const f = wp(p.bone('foot_' + q), 0, 0, 0), g = p.root.position.y, lift = Math.max(0, f.y - g - 0.12); m.visible = p.root.visible; m.position.set(f.x + Math.sin(p.root.rotation.y) * 0.07, g + 0.008, f.z + Math.cos(p.root.rotation.y) * 0.07); m.rotation.set(-Math.PI / 2, p.root.rotation.y, 0); m.material.opacity = Math.max(0, 1 - lift * 5); });
    composer.render();
  }
  await texturesReady();
  await renderer.compileAsync(scene, camera);
  render(0);
  return render;
}
