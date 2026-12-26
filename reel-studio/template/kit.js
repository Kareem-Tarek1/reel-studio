// Shared 3D kit. Everything must be a pure function of t: HyperFrames seeks frames out of order.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

export { THREE };
export const W = 1080, H = 1920;
export const rnd = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
export const ease = k => { k = Math.min(1, Math.max(0, k)); return k * k * (3 - 2 * k); };

export function stage(canvas, { sky = 0x0a0f24, fog = 0x16203f, exposure = 0.95 } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(W, H, false);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = exposure;
  const dbg = renderer.getContext().getExtension('WEBGL_debug_renderer_info');
  console.log('GPU:', renderer.getContext().getParameter(dbg.UNMASKED_RENDERER_WEBGL));
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(sky); scene.fog = new THREE.Fog(fog, 18, 70);
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.16;
  const camera = new THREE.PerspectiveCamera(42, W / H, 0.1, 400);
  const key = new THREE.DirectionalLight(0xffc58a, 2.6);
  key.position.set(5, 8, 7); key.castShadow = true; key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10 }); key.shadow.bias = -0.0004;
  const rim = new THREE.DirectionalLight(0x5aa8ff, 3.2); rim.position.set(-6, 5, -6);
  scene.add(key, rim, new THREE.HemisphereLight(0x2a3a66, 0x0e0b09, 0.55));
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(W / 2, H / 2), 0.55, 0.5, 0.82));
  composer.addPass(new OutputPass());
  return { renderer, scene, camera, composer, key, rim };
}

export function ground(scene, color = 0x15161c) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshStandardMaterial({ color, roughness: 0.85 }));
  m.rotation.x = -Math.PI / 2; m.receiveShadow = true; scene.add(m); return m;
}

// Cairo apartment blocks: lit windows, rooftop dishes
export function cairoBlocks(scene, z = -19) {
  const group = new THREE.Group(); scene.add(group);
  const facade = seed => {
    const c = document.createElement('canvas'); c.width = 256; c.height = 512; const g = c.getContext('2d');
    const e = document.createElement('canvas'); e.width = 256; e.height = 512; const h = e.getContext('2d');
    g.fillStyle = ['#8d7a66', '#a08a70', '#76695c', '#97806a'][seed % 4]; g.fillRect(0, 0, 256, 512);
    h.fillStyle = '#000'; h.fillRect(0, 0, 256, 512);
    for (let r = 0; r < 10; r++) for (let k = 0; k < 4; k++) {
      const x = 18 + k * 60, y = 18 + r * 49;
      g.fillStyle = '#23252c'; g.fillRect(x, y, 38, 30); g.fillStyle = '#4c4138'; g.fillRect(x - 5, y + 30, 48, 5);
      if (rnd(seed * 97 + r * 13 + k) > 0.68) { h.fillStyle = rnd(r + k + seed) > 0.8 ? '#8fb4ff' : '#ffbe6b'; h.fillRect(x + 2, y + 2, 34, 26); h.fillStyle = '#000'; h.fillRect(x + 18, y + 2, 2, 26); }
    }
    const [map, emissiveMap] = [c, e].map(cv => { const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; });
    return new THREE.MeshStandardMaterial({ map, emissiveMap, emissive: 0xffffff, emissiveIntensity: 1.25, roughness: 0.9, color: 0x6f6a78 });
  };
  const roof = new THREE.MeshStandardMaterial({ color: 0x4a4038, roughness: 1 });
  const dishMat = new THREE.MeshStandardMaterial({ color: 0xc9ccd1, side: THREE.DoubleSide });
  for (let i = -6; i <= 6; i++) {
    const h = 9 + rnd(i + 40) * 6, m = facade(i + 6), bz = z - rnd(i + 3) * 4;
    const b = new THREE.Mesh(new THREE.BoxGeometry(4.3, h, 4), [m, m, roof, roof, m, m]); b.position.set(i * 4.6, h / 2, bz); group.add(b);
    for (let k = 0; k < 3; k++) {
      const d = new THREE.Mesh(new THREE.SphereGeometry(0.4, 16, 8, 0, Math.PI * 2, 0, 1.1), dishMat);
      d.position.set(i * 4.6 - 1.4 + k * 1.3, h + 0.35, bz + 1); d.rotation.set(2.2, 0, rnd(i * k) - 0.5); group.add(d);
    }
  }
  return group;
}

export function stars(scene, n = 1800) {
  const p = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) p.set([(rnd(i) - 0.5) * 300, 8 + rnd(i + 1) * 150, -90 - rnd(i + 2) * 40], i * 3);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const pts = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 0.28, fog: false })); scene.add(pts); return pts;
}

export function planet(scene, { r = 1.5, color = 0x8fe3ee, glow = 0x1c6f80, ring = true } = {}) {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.SphereGeometry(r, 48, 32), new THREE.MeshStandardMaterial({ color, roughness: 0.7, emissive: glow, emissiveIntensity: 0.6, fog: false })));
  if (ring) { const t = new THREE.Mesh(new THREE.TorusGeometry(r * 1.67, r * 0.02, 8, 128), new THREE.MeshBasicMaterial({ color: 0xbfeff5, fog: false })); t.rotation.set(0.35, 1.1, 0.2); g.add(t); }
  scene.add(g); return g;
}

// beam(from, to, grow 0..1)
export function beam(scene, radius = 0.035) {
  const geo = new THREE.CylinderGeometry(1, 1, 1, 12, 1, true); geo.translate(0, 0.5, 0);
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xeaf4ff, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  scene.add(m);
  const v = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  return (from, to, k) => {
    m.visible = k > 0; v.copy(to).sub(from); m.position.copy(from);
    m.quaternion.setFromUnitVectors(up, v.clone().normalize()); m.scale.set(radius, v.length() * k, radius);
  };
}

export function glow(scene) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(210,230,255,.8)'); gr.addColorStop(1, 'rgba(150,190,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), blending: THREE.AdditiveBlending, depthWrite: false }));
  scene.add(s); return s;
}

// Characters: CC0 rigged bodies (Quaternius), male and female, with painted clothes and sneakers.
// Clips: Idle_Loop Idle_Talking_Loop Idle_Torch_Loop Walk_Loop Jog_Fwd_Loop Dance_Loop Sitting_Idle_Loop Interact
export async function cast(scene) {
  const loader = new GLTFLoader();
  const load = u => loader.loadAsync(u);
  const [male, female, anim] = await Promise.all([load('assets/male/Superhero_Male_FullBody.gltf'), load('assets/female/Superhero_Female_FullBody.gltf'), load('assets/anims.glb')]);
  const names = ['SimpleParted', 'Buzzed', 'Long', 'Buns'];
  const hairs = Object.fromEntries(await Promise.all(names.map(async n => [n, await load(`assets/hair/Hair_${n}.gltf`)])));
  const tallOf = g => { const b = new THREE.Box3().setFromObject(g.scene); return b.max.y - b.min.y; };
  const heights = new Map([[male, tallOf(male)], [female, tallOf(female)]]);

  function dress(mat, tall, o) {
    const m = mat.clone(), T = tall.toFixed(4);
    // neckline rises over the shoulders, so no bare skin shows when an arm lifts
    const clothed = p => `(${p}.y / ${T} < mix(0.838, 0.90, smoothstep(0.045, 0.075, abs(${p}.x) / ${T})) && abs(${p}.x) / ${T} < ${(o.sleeve).toFixed(3)})`;
    m.color.setScalar(o.skin);
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, { uShirt: { value: new THREE.Color(o.shirt) }, uPants: { value: new THREE.Color(o.pants) }, uShoe: { value: new THREE.Color(o.shoes) } });
      s.vertexShader = `varying vec3 vBind;
` + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        vBind = position;
        float by = position.y / ${T};
        float chest = smoothstep(0.54, 0.60, by) * (1.0 - smoothstep(0.74, 0.80, by)) * (1.0 - smoothstep(0.09, 0.14, abs(position.x) / ${T}));
        transformed.z = mix(transformed.z, clamp(transformed.z, -${(tall * 0.062).toFixed(4)}, ${(tall * 0.062).toFixed(4)}), chest);
        if (by < 0.055) transformed += objectNormal * ${(tall * 0.014).toFixed(4)};
        else if ${clothed('position')} transformed += objectNormal * (by > 0.55 ? mix(${(tall * o.loose).toFixed(4)}, ${(tall * Math.min(0.007, o.loose)).toFixed(4)}, smoothstep(0.09, 0.15, abs(position.x) / ${T})) * (1.0 - smoothstep(0.80, 0.836, by) * (1.0 - smoothstep(0.05, 0.08, abs(position.x) / ${T}))) : ${(tall * 0.012).toFixed(4)}); // tight on the arms: puffy sleeves tear at the elbow`);
      s.fragmentShader = `varying vec3 vBind; uniform vec3 uShirt; uniform vec3 uPants; uniform vec3 uShoe;
` + s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
        float yy = vBind.y / ${T}; float xx = abs(vBind.x) / ${T};
        if (yy < 0.016) diffuseColor.rgb = vec3(0.8);
        else if (yy < 0.062) diffuseColor.rgb = uShoe;
        else if (yy < 0.55 && xx < 0.2) diffuseColor.rgb = uPants;
        else if (yy < mix(0.838, 0.90, smoothstep(0.045, 0.075, xx)) && xx < ${(o.sleeve).toFixed(3)}) diffuseColor.rgb = uShirt * (yy > 0.553 && yy < 0.566 ? 0.45 : 1.0);`)
        .replace('#include <normal_fragment_maps>', `if (!${clothed('vBind')}) {
          #include <normal_fragment_maps>
        }`)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        if ${clothed('vBind')} roughnessFactor = 0.95;`);
    };
    m.customProgramCacheKey = () => 'dress' + [tall, o.shirt, o.pants, o.shoes, o.loose, o.sleeve, o.skin].join();
    return m;
  }
  const A = new THREE.Vector3(), B = new THREE.Vector3(), D = new THREE.Quaternion(), P = new THREE.Quaternion(), Q = new THREE.Quaternion();
  function aim(bone, child, dir, k) {
    bone.updateWorldMatrix(true, true); bone.getWorldPosition(A); child.getWorldPosition(B);
    D.setFromUnitVectors(B.sub(A).normalize(), dir.clone().normalize()); Q.identity().slerp(D, k);
    bone.getWorldQuaternion(D); bone.parent.getWorldQuaternion(P);
    bone.quaternion.copy(P.invert().multiply(Q).multiply(D)); bone.updateWorldMatrix(false, true);
  }

  // sleeve: 0.2 = short sleeves, 0.4 = long. loose: 0.016 tee, 0.028 hoodie.
  return function person({ girl = false, shirt = 0x121214, pants = 0x2b4a7a, shoes = 0xe8e8e8, hair = girl ? 'Long' : 'SimpleParted', hairColor = 0x1a120c,
    skin = 1, loose = 0.016, sleeve = 0.22, scale = 1, clip = 'Idle_Loop', phase = 0, shadow = false } = {}) {
    const body = girl ? female : male;
    const root = clone(body.scene);
    let head, skel; const uBrow = { value: new THREE.Vector2() };
    root.traverse(o => {
      if (o.isBone && o.name === 'Head') head = o;
      if (!o.isMesh) return;
      if (o.isSkinnedMesh && !skel) skel = o;
      o.frustumCulled = false; o.castShadow = o.receiveShadow = shadow;
      if (/MI_Hair/.test(o.material.name)) { o.material = o.material.clone(); o.material.color.set(hairColor); }
      if (/MI_Superhero/.test(o.material.name)) o.material = dress(o.material, heights.get(body), { shirt, pants, shoes, loose, sleeve, skin });
    });
    root.traverse(o => {   // eyebrows: the only facial expression these models have
      if (!o.isMesh || !/brow/i.test(o.name + o.parent.name)) return;
      const base = o.geometry.attributes.position, w = new THREE.Box3().setFromBufferAttribute(base).max.x;
      o.material = o.material.clone();
      o.material.onBeforeCompile = s => { s.uniforms.uBrow = uBrow; s.vertexShader = 'uniform vec2 uBrow;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        transformed.y += uBrow.x + uBrow.y * (0.5 - abs(position.x) / ${w.toFixed(4)});`); };
      o.material.customProgramCacheKey = () => 'brow' + w;
    });
    const h = hairs[hair];
    h.scene.updateMatrixWorld(true);
    h.scene.traverse(o => {
      if (!o.isSkinnedMesh) return;
      const bones = o.skeleton.bones.map(b => skel.skeleton.bones.find(x => x.name === b.name) || head);
      const mat = o.material.clone(); mat.color.set(hairColor);
      const m = new THREE.SkinnedMesh(o.geometry, mat); m.frustumCulled = false;
      m.bind(new THREE.Skeleton(bones, o.skeleton.boneInverses), o.bindMatrix); skel.parent.add(m);
    });
    root.scale.multiplyScalar(scale);
    const mixer = new THREE.AnimationMixer(root);
    const actions = new Map(); let current = null;
    const bone = n => root.getObjectByName(n);
    scene.add(root);
    return {
      root, bone,
      // raise in cm; worry > 0 lifts the inner ends (sad, scared), < 0 scowls (the resting face)
      brow(raise = 0, worry = 0) { uBrow.value.set(raise / 100, worry / 100); },
      pose(t, name = clip) {
        const c = anim.animations.find(a => a.name === name);
        if (current !== name) { if (current) actions.get(current).stop(); if (!actions.has(name)) actions.set(name, mixer.clipAction(c)); actions.get(name).reset().play(); current = name; }
        mixer.setTime((t + phase) % c.duration); root.updateMatrixWorld(true);
      },
      // call after pose(): lift the left arm to the sky, k 0..1
      raiseArm(k) {
        const u = bone('upperarm_l'), l = bone('lowerarm_l'), hd = bone('hand_l');
        const side = Math.sign(u.getWorldPosition(new THREE.Vector3()).x - root.position.x) || 1;
        aim(u, l, new THREE.Vector3(side * 0.35, 0.95, 0.12), k); aim(l, hd, new THREE.Vector3(side * 0.08, 1, -0.05), k);
      },
      hand: out => bone('hand_l').getWorldPosition(out),
    };
  };
}

// A varied crowd member from an index: gender, outfit, hair, skin, height
export function lookFor(i) {
  const pick = (a, k) => a[Math.floor(rnd(i * 7 + k) * a.length)];
  const girl = rnd(i + 31) > 0.55;
  return {
    girl, shirt: pick([0x8c2f39, 0x2f5d8c, 0x55565c, 0xc2a878, 0x2f6b4a, 0xdedbd2, 0x5b3f78, 0xc8662b, 0x101114], 1),
    pants: pick([0x24262e, 0x2b4a7a, 0x6e6455, 0x111216, 0x59616e], 2), shoes: pick([0xe8e8e8, 0x16171a, 0x8c2f39], 3),
    hair: girl ? pick(['Long', 'Buns'], 4) : pick(['SimpleParted', 'Buzzed'], 4), hairColor: pick([0x14100d, 0x2b1b10, 0x0c0c0c, 0x4a3322], 5),
    skin: pick([0.72, 0.9, 1, 1.18], 6), loose: pick([0.015, 0.02, 0.028], 7), sleeve: pick([0.22, 0.4], 8), scale: 0.93 + rnd(i + 77) * 0.12,
  };
}

// Street dressing: lamps with warm pools, parked cars, shopfronts
export function streetProps(scene, z = -16.5) {
  const mat = (color, e = 0, ei = 0) => new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.2, emissive: e, emissiveIntensity: ei });
  const box = (w, h, d, m, x, y, zz) => { const o = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, Math.min(w, h, d) * 0.22), m); o.position.set(x, y, zz); scene.add(o); return o; };
  const pole = mat(0x20242c), bulb = mat(0x000000, 0xffc874, 3.5);
  for (const x of [-7, -2.8, 3.2, 7.6]) {
    box(0.12, 4.2, 0.12, pole, x, 2.1, z + 1.8); box(0.7, 0.14, 0.2, pole, x + 0.3, 4.2, z + 1.8); box(0.3, 0.12, 0.2, bulb, x + 0.55, 4.08, z + 1.8);
    const l = new THREE.PointLight(0xffbe6b, 14, 9, 2); l.position.set(x + 0.55, 3.8, z + 2); scene.add(l);
  }
  const glass = mat(0x0b1018), tyre = mat(0x08080a);
  [[-5, 0x8c2f39], [1.2, 0xd9d9d4], [5.6, 0x2f5d8c]].forEach(([x, c]) => {
    box(2.5, 0.62, 1.2, mat(c), x, 0.62, z + 3); box(1.4, 0.5, 1.12, glass, x - 0.15, 1.15, z + 3);
    for (const dx of [-0.8, 0.8]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 1.26, 20), tyre); w.rotation.x = Math.PI / 2; w.position.set(x + dx, 0.3, z + 3); scene.add(w); }
  });
  [0xffd08a, 0x9fe0c8, 0xff9d7a, 0xbcd4ff, 0xffe6a8].forEach((c, i) => {
    const x = -11 + i * 5.4;
    box(3.4, 1.7, 0.2, mat(0x050505, c, 0.55), x, 1.05, z - 0.4); box(3.9, 0.3, 0.9, mat([0x8c2f39, 0x2f6b4a, 0x2f5d8c][i % 3]), x, 2.15, z - 0.1);
  });
}

// ---- Daylight scenes and prop comedy (added 2026-12-26, umbrella test) ----

// Turn stage() into flat bright day. centre(x, z) moves sun and shadow box to the set in use.
export function daylight(st, { sky = 0xa9c4d8, sun = 2.1, fill = 1.15, fogNear = 25, fogFar = 90 } = {}) {
  const { scene, key, rim, composer } = st;
  scene.background.set(sky); scene.fog.color.set(sky); scene.fog.near = fogNear; scene.fog.far = fogFar;
  scene.environmentIntensity = 0.45;
  key.color.set(0xfff1dc); key.intensity = sun; rim.color.set(0xdfeeff); rim.intensity = 0.9;
  scene.traverse(o => { if (o.isHemisphereLight) { o.color.set(0xe6f1ff); o.groundColor.set(0x7c8a62); o.intensity = fill; } });
  composer.passes.forEach(p => { if (p.strength !== undefined) { p.strength = 0.04; p.threshold = 1; } });
  scene.add(key.target, rim.target); key.shadow.radius = 3;
  Object.assign(key.shadow.camera, { left: -6, right: 6, top: 7, bottom: -5 }); key.shadow.camera.updateProjectionMatrix();
  return (x, z = 0) => { key.position.set(x + 3.5, 8, z + 6); key.target.position.set(x, 0.8, z); rim.position.set(x - 5, 5, z - 6); rim.target.position.set(x, 1, z); };
}

// Two-bone reach: the hand lands on a world point. Call after person.pose(). side 'l' | 'r', k 0..1, hint = elbow direction.
export function reach(p, side, target, k = 1, hint = new THREE.Vector3(0, -1, -0.2)) {
  if (k <= 0) return;
  const u = p.bone('upperarm_' + side), l = p.bone('lowerarm_' + side), h = p.bone('hand_' + side);
  const pos = b => b.getWorldPosition(new THREE.Vector3());
  const turn = (bone, child, to) => {
    const a = pos(bone), q = new THREE.Quaternion().setFromUnitVectors(pos(child).sub(a).normalize(), to.clone().sub(a).normalize());
    const w = new THREE.Quaternion().slerp(q, k), bq = bone.getWorldQuaternion(new THREE.Quaternion()), pq = bone.parent.getWorldQuaternion(new THREE.Quaternion());
    bone.quaternion.copy(pq.invert().multiply(w).multiply(bq)); bone.updateWorldMatrix(false, true);
  };
  const S = pos(u), L1 = S.distanceTo(pos(l)), L2 = pos(l).distanceTo(pos(h));
  const n = target.clone().sub(S), d = Math.min(n.length(), (L1 + L2) * 0.995); n.normalize();
  const a = (L1 * L1 - L2 * L2 + d * d) / (2 * d), r = Math.sqrt(Math.max(0, L1 * L1 - a * a));
  const b = hint.clone().addScaledVector(n, -hint.dot(n)).normalize();
  turn(u, l, S.clone().addScaledVector(n, a).addScaledVector(b, r)); turn(l, h, S.clone().addScaledVector(n, d));
}
// Bend head or spine after pose(), in the person's own axes: degrees, x forward +, y turn to their left +, z tilt
export function bend(p, bone, x = 0, y = 0, z = 0) {
  const b = p.bone(bone), R = THREE.MathUtils.degToRad, body = p.root.getWorldQuaternion(new THREE.Quaternion());
  const q = body.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(R(x), R(y), R(z), 'YXZ'))).multiply(body.clone().invert());
  // these skeletons hang the legs off the lower spine: hold them still, or every lean pushes the feet into or off the ground
  const legs = bone === 'spine_01' ? ['l', 'r'].map(s => p.bone('thigh_' + s)).map(o => [o, wpos(o), o.getWorldQuaternion(new THREE.Quaternion())]) : [];
  setWorld(b, q.multiply(b.getWorldQuaternion(new THREE.Quaternion())));
  for (const [o, at, w] of legs) { o.position.copy(o.parent.worldToLocal(at)); setWorld(o, w); }
}
const setWorld = (b, q) => { b.quaternion.copy(b.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(q)); b.updateWorldMatrix(false, true); };
const wpos = b => b.getWorldPosition(new THREE.Vector3());

// Pop: 0 before t0, overshoots, settles at 1
export const pop = (t, t0, d = 0.32) => { const k = Math.min(1, Math.max(0, (t - t0) / d)); return k <= 0 ? 0.0001 : 1 + 2.7 * Math.pow(k - 1, 3) + 1.7 * Math.pow(k - 1, 2); };

// Umbrella. Origin = hand grip. open(k): 0 folded along the shaft, 1 open. droop > 0 sags the edge (heavy skins).
export function umbrella(scene, { r = 0.8, color = 0xd8342b, color2 = null, segs = 8, shaft = 1.15, droop = 0, ribs = true, hook = true, rough = 0.6, cloth = null, seams = 0.72 } = {}) {
  const g = new THREE.Group(), N = segs * 7 - 1, M = 10; scene.add(g);
  const wood = new THREE.MeshStandardMaterial({ color: 0x6b4226, roughness: 0.6 }), steel = new THREE.MeshStandardMaterial({ color: 0xc8ccd2, metalness: 0.8, roughness: 0.3 });
  const mk = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; g.add(o); return o; };
  mk(new THREE.CylinderGeometry(0.016, 0.016, shaft + 0.3, 12), wood, 0, shaft / 2 - 0.1, 0);
  if (hook) { const h = mk(new THREE.TorusGeometry(0.06, 0.02, 10, 24, Math.PI), wood, 0.06, -0.25, 0); h.rotation.z = Math.PI; }
  mk(new THREE.ConeGeometry(0.02, 0.12, 10), steel, 0, shaft + 0.1, 0);
  const pos = new Float32Array((N + 1) * (M + 1) * 3), col = new Float32Array(pos.length), idx = [];
  const c1 = new THREE.Color(color), c2 = new THREE.Color(color2 ?? color);
  for (let i = 0; i <= N; i++) for (let j = 0; j <= M; j++) { const P = Math.floor(i / 7), c = P % 2 ? c2 : c1; c.clone().multiplyScalar((i % 7 === 0 || i % 7 === 6 ? (1 + seams) / 2 : 1) * (0.95 + 0.1 * rnd(P * 13 + Math.floor(j / 3)))).toArray(col, (i * (M + 1) + j) * 3); }
  for (let i = 0; i < N; i++) if (i % 7 !== 6) for (let j = 0; j < M; j++) { const a = i * (M + 1) + j, b = a + M + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.setIndex(idx);
  geo.setAttribute('uv', new THREE.BufferAttribute(Float32Array.from({ length: (N + 1) * (M + 1) * 2 }, (_, n) => { const v = Math.floor(n / 2), i = Math.floor(v / (M + 1)), j = v % (M + 1); return n % 2 ? j / M * r * 2.5 : (i - Math.floor(i / 7)) / (segs * 6) * Math.PI * 2 * r * 1.6; }), 2));
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: rough });
  if (cloth) { const t = surface(cloth); mat.normalMap = t.normalMap; mat.roughnessMap = t.roughnessMap; mat.roughness = 1; }
  const canopy = new THREE.Mesh(geo, mat); canopy.castShadow = canopy.receiveShadow = true; canopy.frustumCulled = false; g.add(canopy);
  const rod = ribs ? Array.from({ length: segs }, () => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 1, 6).translate(0, 0.5, 0), steel); g.add(m); return m; }) : [];
  const top = ribs ? Array.from({ length: segs * 5 }, () => mk(new THREE.CylinderGeometry(0.0055, 0.0055, 1, 5).translate(0, 0.5, 0), steel, 0, 0, 0)) : [];
  const ring = mk(new THREE.CylinderGeometry(0.035, 0.035, 0.07, 16), steel, 0, 0, 0); ring.visible = ribs;
  const at = (ang, s, k) => {
    const cell = (ang / (Math.PI * 2) * segs) % 1, dip = Math.sin(cell * Math.PI);
    const ro = r * s, yo = -0.42 * r * s * s - droop * s * s * (1 + 0.5 * Math.sin(ang * 3)) + 0.05 * dip * s * r, rc = 0.02 + 0.055 * s * (1 - 0.35 * dip), yc = -r * 1.02 * s;
    const R = rc + (ro * (1 - 0.06 * dip * s) - rc) * k, y = shaft + yc + (yo - yc) * k; return [Math.cos(ang) * R, y, Math.sin(ang) * R];
  };
  const U = new THREE.Vector3(0, 1, 0), A = new THREE.Vector3(), B = new THREE.Vector3(); let last = -1;
  const open = k => {
    if (k === last) return; last = k;
    for (let i = 0; i <= N; i++) for (let j = 0; j <= M; j++) { const p = at((i - Math.floor(i / 7)) / (segs * 6) * Math.PI * 2, j / M, k); pos.set(p, (i * (M + 1) + j) * 3); }
    geo.attributes.position.needsUpdate = true; geo.computeVertexNormals();
    ring.position.y = shaft - r * (0.95 - 0.5 * Math.min(1, k));
    top.forEach((m, n) => { const a = Math.floor(n / 5) / segs * Math.PI * 2 + 1e-4, s0 = (n % 5) / 5; A.set(...at(a, s0, k)); B.set(...at(a, s0 + (n % 5 === 4 ? 0.23 : 0.2), k)); A.y += 0.004; B.y += 0.004; m.position.copy(A); B.sub(A); m.scale.set(1, B.length(), 1); m.quaternion.setFromUnitVectors(U, B.normalize()); });
    rod.forEach((m, i) => { A.copy(ring.position); B.set(...at(i / segs * Math.PI * 2 + 1e-4, 0.55, k)); m.position.copy(A); B.sub(A); m.scale.set(1, B.length(), 1); m.quaternion.setFromUnitVectors(U, B.normalize()); });
  };
  open(1);
  // press(fn): fn(worldPoint) may move a canopy vertex (crumple against a wall). Call after open() and after placing g.
  const press = fn => { g.updateWorldMatrix(true, true); const v = new THREE.Vector3(), p = geo.attributes.position; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(g.matrixWorld); if (fn(v, i)) { g.worldToLocal(v); p.setXYZ(i, v.x, v.y, v.z); } } p.needsUpdate = true; geo.computeVertexNormals(); top.concat(rod).forEach(m => { m.visible = false; }); last = -1; };
  return { g, open: k => { top.concat(rod).forEach(m => { m.visible = true; }); open(k); }, press, canopy, ring, mat };
}

export function rain(scene, { n = 1400, box = [12, 9, 12], speed = 13, color = 0xe8f4ff } = {}) {
  const m = new THREE.InstancedMesh(new THREE.BoxGeometry(0.005, 0.24, 0.005), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.38 }), n);
  m.frustumCulled = false; scene.add(m); const M = new THREE.Matrix4();
  // dry(x, y, z) → true hides a drop (under a canopy, indoors)
  return (t, cx = 0, cz = 0, on = true, dry = () => false, eye = null) => {
    m.visible = on; if (!on) return;
    for (let i = 0; i < n; i++) {
      const x = cx + (rnd(i) - 0.5) * box[0], near = eye && Math.hypot(x - eye.x, cz + (rnd(i + 5000) - 0.5) * box[2] - eye.z) < 2.3, z = cz + (rnd(i + 5000) - 0.5) * box[2], y = box[1] - ((rnd(i + 9000) * box[1] + t * speed * (0.9 + 0.2 * rnd(i + 3))) % box[1]);
      M.makeTranslation(x, near || dry(x, y, z) ? -50 : y, z); m.setMatrixAt(i, M);
    }
    m.instanceMatrix.needsUpdate = true;
  };
}

// Low-poly outdoor dressing, seeded. Keep a clear lane (|x| < clear) for the actors.
export function meadow(scene, { x = 0, clear = 3.2, color = 0x6f9a4a, trees = 26 } = {}) {
  const g = new THREE.Group(); g.position.x = x; scene.add(g);
  const M = (c, r = 0.95) => new THREE.MeshStandardMaterial({ color: c, roughness: r, flatShading: true });
  const f = new THREE.Mesh(new THREE.CircleGeometry(60, 48), new THREE.MeshStandardMaterial({ color, roughness: 1 })); f.rotation.x = -Math.PI / 2; f.receiveShadow = true; g.add(f);
  const leafM = [0x4d7d3a, 0x5f9142, 0x3f6e3a].map(c => M(c)), bark = M(0x6b4a31), stone = M(0x9a9a92);
  for (let i = 0; i < trees; i++) {
    const a = rnd(i + 1) * Math.PI * 1.1 + Math.PI * 0.95, d = 8 + rnd(i + 50) * 20, tx = Math.cos(a) * d, tz = Math.sin(a) * d - 1; if (Math.abs(tx) < clear && tz > -9) continue;
    const s = 0.9 + rnd(i + 80) * 0.9, tr = new THREE.Mesh(new THREE.CylinderGeometry(0.12 * s, 0.2 * s, 1.6 * s, 7), bark); tr.position.set(tx, 0.8 * s, tz); g.add(tr);
    for (let k = 0; k < 3; k++) { const c = new THREE.Mesh(new THREE.IcosahedronGeometry((1.15 - k * 0.22) * s, 1), leafM[(i + k) % 3]); c.position.set(tx + (rnd(i * 3 + k) - 0.5) * 0.7, (2 + k * 0.75) * s, tz); c.castShadow = true; g.add(c); }
  }
  const blade = new THREE.InstancedMesh(new THREE.ConeGeometry(0.018, 0.2, 3), M(0x86b356), 5000), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  for (let i = 0; i < 5000; i++) { const s = 0.5 + rnd(i + 7); q.setFromEuler(e.set((rnd(i) - 0.5) * 0.6, 0, (rnd(i + 2) - 0.5) * 0.6)); m4.compose(new THREE.Vector3((rnd(i + 100) - 0.5) * 22, 0.08 * s, (rnd(i + 6100) - 0.5) * 18), q, new THREE.Vector3(s, s, s)); blade.setMatrixAt(i, m4); }
  g.add(blade);
  for (let i = 0; i < 14; i++) { const r = new THREE.Mesh(new THREE.IcosahedronGeometry(0.12 + rnd(i + 20) * 0.25, 0), stone); r.position.set((rnd(i + 200) - 0.5) * 16, 0.05, -2 - rnd(i + 300) * 6); r.castShadow = true; g.add(r); }
  return g;
}

// ---- Realistic people: Microsoft Rocketbox (MIT), assets/people/*.glb. Real clothes, recorded movement, 52 face shapes ----
// Use these for the actors. cast() above is only for distant crowds: its bodies are superhero-shaped (looks unreal up close).
const CAP = { browOuterUp: 1.2, browOuterUpRight: 1.2, mouthFrown: 1.5, browDown: 1.5, jawOpen: 1.4 };
const FACES = {
  neutral: {},
  smile: { mouthSmile: 1.8, mouthUpperUp: 0.5, mouthLowerDown: 0.3, jawOpen: 0.25, cheekSquint: 0.9, eyeSquint: 0.3 },
  laugh: { mouthSmile: 1.9, jawOpen: 0.95, cheekSquint: 1.4, eyeSquint: 0.9, mouthUpperUp: 0.7, browOuterUp: 0.6 },
  creep: { mouthSmile: 1.9, mouthUpperUp: 0.9, mouthLowerDown: 0.6, jawOpen: 0.3, cheekSquint: 1.1, eyeWide: 1.7, browOuterUp: 1 },
  smug: { mouthSmileLeft: 2, mouthSmileRight: 1.1, browOuterUpRight: 1.2, browDownLeft: 0.9, eyeSquint: 0.9 },
  angry: { browDown: 1.4, noseSneer: 1.4, eyeSquint: 0.6, mouthStretch: 0.8, mouthUpperUp: 0.6, mouthLowerDown: 0.9, jawOpen: 0.35 },
  shock: { browInnerUp: 1.6, browOuterUp: 1, eyeWide: 1.9, jawOpen: 1.3, mouthFunnel: 0.3 },
  sad: { browInnerUp: 1.7, mouthFrown: 1.4, mouthShrugLower: 0.9, eyeSquint: 0.3 },
  worried: { browInnerUp: 1.5, mouthFrown: 0.9, mouthStretch: 0.7, eyeWide: 0.6 },
  strain: { browDown: 1.3, eyeSquint: 1.6, cheekSquint: 1, mouthStretch: 1.4, mouthUpperUp: 0.7, mouthLowerDown: 1, jawOpen: 0.2 },
};
const BONES = { upperarm: 'Arm', lowerarm: 'ForeArm', hand: 'Hand', thigh: 'UpLeg', calf: 'Leg', foot: 'Foot' }, MID = { spine_01: 'Spine', spine_02: 'Spine1', spine_03: 'Spine2', neck_01: 'Neck', Head: 'Head', pelvis: 'Hips' };
// const actor = await people(scene, ['ryan', 'carlos']);  const you = actor('ryan', { outfit: 'original', tint: 0x88aaff, scale: 1 })
// Clips: Idle Walk Wave Talk Confident Argue Cheer Laugh Drink Clap Think Shrug Phone. Order per frame: root.position, pose, crouch or sit, bend, grab or reach, face.
export async function people(scene, names) {
  const loader = new GLTFLoader(), files = Object.fromEntries(await Promise.all(names.map(async n => [n, await loader.loadAsync(`assets/people/${n}.glb`)])));
  return function actor(who, { outfit = 'original', tint = null, scale = 1, phase = 0 } = {}) {
    const f = files[who], root = clone(f.scene), morphs = [];
    const keep = new RegExp({ original: '^(Outfit|Skin)_original', formal: '^(Outfit|Skin)_formal', shirt: '^(Top|Skin)_shirt|^Trousers', tee: '^(Top|Skin)_tee|^Trousers' }[outfit]);
    root.traverse(o => {
      if (!o.isMesh) return;
      const name = /^(Mesh|m\d)/.test(o.name) ? o.parent.name : o.name;
      o.visible = /^(Outfit|Skin|Top|Trousers)/.test(name) ? keep.test(name) : name !== 'Shoes' || outfit !== 'original';
      if (!o.visible) return;
      o.frustumCulled = false; o.castShadow = o.receiveShadow = true;
      const m = o.material = o.material.clone(); m.metalness = 0; m.side = THREE.DoubleSide;
      if (/^Hair/.test(name)) { m.alphaTest = 0.45; m.transparent = false; m.depthWrite = true; m.roughness = 0.8; m.envMapIntensity = 0.5; }
      else if (tint != null && /^(Outfit|Top)/.test(name)) m.color.set(tint);
      if (o.morphTargetInfluences) { o.morphTargetInfluences = o.morphTargetInfluences.map(() => 0); morphs.push(o); }
    });
    root.scale.multiplyScalar(scale); scene.add(root);
    const all = {}; root.traverse(o => { if (o.isBone) all[o.name.replace(/^mixamorig:?/, '')] = o; });
    const bone = n => { const s = /_(l|r)$/.exec(n); const b = MID[n] ? all[MID[n]] : s ? all[(s[1] === 'l' ? 'Left' : 'Right') + BONES[n.slice(0, -2)]] : all[n]; if (!b) throw new Error('no bone ' + n); return b; };
    // Clips are sampled by hand, not through AnimationMixer: the mixer skips unchanged values, so bend/grab/finger edits would pile up frame after frame.
    const rest = Object.values(all).map(o => [o, o.position.clone(), o.quaternion.clone()]), cache = {}; let blink = 0;
    const clip = name => cache[name] ??= (() => {
      const c = f.animations.find(a => a.name === name); if (!c) throw new Error('no clip ' + name);
      const tracks = c.tracks.map(tr => { const { nodeName, propertyName } = THREE.PropertyBinding.parseTrackName(tr.name); return { o: THREE.PropertyBinding.findNode(root, nodeName), prop: propertyName, i: tr.createInterpolant(), tr }; }).filter(x => x.o && x.prop !== 'morphTargetInfluences');
      // root motion (Walk travels forward): keep the sway, drop the travel, so the scene moves the root at p.speed(name) without sliding
      const h = tracks.find(x => x.o === all.Hips && x.prop === 'position'), v = h.tr.values, n = v.length, T = h.tr.times[h.tr.times.length - 1], d = [v[n - 3] - v[0], v[n - 1] - v[2]], travel = Math.hypot(...d);
      return { c, tracks, x0: v[0], z0: v[2], d: travel > 0.4 ? d : null, T, speed: travel > 0.4 ? travel / T * root.scale.y : 0 };
    })();
    const p = {
      root, bone, bones: all, speed: name => clip(name).speed,
      pose(t, name = 'Idle') {
        const k = clip(name), u = (((t + phase) % k.c.duration) + k.c.duration) % k.c.duration;
        for (const [o, pos, q] of rest) { o.position.copy(pos); o.quaternion.copy(q); }
        for (const x of k.tracks) x.o[x.prop].fromArray(x.i.evaluate(u));
        if (k.d) { all.Hips.position.x -= k.x0 + k.d[0] * u / k.T; all.Hips.position.z -= k.z0 + k.d[1] * u / k.T; }
        const d = (((t + phase * 1.7) % 3.1) + 3.1) % 3.1; blink = d < 0.14 ? Math.sin(d / 0.14 * Math.PI) : 0; root.updateMatrixWorld(true); p.face('neutral');
      },
      // face('shock', 0.8, 'smile', 0.2): named expressions with weights
      face(...a) {
        const v = {}; for (let i = 0; i < a.length; i += 2) for (const [k, x] of Object.entries(FACES[a[i]])) v[k] = Math.min(CAP[k] ?? 2, (v[k] || 0) + x * (a[i + 1] ?? 1));   // Rocketbox shapes are subtle at 1, so FACES goes near 2; CAP is where each shape starts to crease or spike
        for (const m of morphs) for (const [k, i] of Object.entries(m.morphTargetDictionary)) m.morphTargetInfluences[i] = v[k] ?? v[k.replace(/(Left|Right)$/, '')] ?? (/^eyeBlink/.test(k) ? blink : 0);
      },
      // hips down by dy metres (and forward dz), feet stay planted
      crouch(dy, dz = 0) {
        const feet = ['l', 'r'].map(s => [s, wpos(bone('foot_' + s)), bone('foot_' + s).getWorldQuaternion(new THREE.Quaternion())]), q = root.getWorldQuaternion(new THREE.Quaternion());
        const h = all.Hips, w = wpos(h).add(new THREE.Vector3(0, -dy, dz).applyQuaternion(q)); h.position.copy(h.parent.worldToLocal(w)); h.updateWorldMatrix(false, true);
        for (const [s, at, fq] of feet) { limb(p, 'thigh_' + s, 'calf_' + s, 'foot_' + s, at, 1, new THREE.Vector3(s === 'l' ? 0.15 : -0.15, 0, 1).applyQuaternion(q)); setWorld(bone('foot_' + s), fq); }
      },
      // hips at seat height, feet on the floor in front; root stands where the seat is
      sit(seat = 0.5) {
        const q = root.getWorldQuaternion(new THREE.Quaternion()), o = wpos(root), h = all.Hips, w = o.clone().add(new THREE.Vector3(0, seat + 0.1, 0)); h.position.copy(h.parent.worldToLocal(w)); h.updateWorldMatrix(false, true);
        for (const s of ['l', 'r']) { const x = s === 'l' ? 0.13 : -0.13, fq = bone('foot_' + s).getWorldQuaternion(new THREE.Quaternion()); limb(p, 'thigh_' + s, 'calf_' + s, 'foot_' + s, o.clone().add(new THREE.Vector3(x, 0.09, 0.45).applyQuaternion(q)), 1, new THREE.Vector3(x, 0.6, 1).applyQuaternion(q)); setWorld(bone('foot_' + s), fq); }
      },
      // 0 open .. 1 fist
      fingers(side, curl = 0.9) {
        const S = side === 'l' ? 'Left' : 'Right', ax = wpos(all[S + 'HandIndex1']).sub(wpos(all[S + 'HandPinky1'])).normalize().multiplyScalar(side === 'l' ? -1 : 1);
        for (const n of ['Index', 'Middle', 'Ring', 'Pinky']) for (const [i, deg] of [[1, 52], [2, 68], [3, 40]]) { const b = all[`${S}Hand${n}${i}`]; setWorld(b, new THREE.Quaternion().setFromAxisAngle(ax, deg * curl * Math.PI / 180).multiply(b.getWorldQuaternion(new THREE.Quaternion()))); }
        for (const i of [2, 3]) { const b = all[`${S}HandThumb${i}`]; setWorld(b, new THREE.Quaternion().setFromAxisAngle(ax, 28 * curl * Math.PI / 180).multiply(b.getWorldQuaternion(new THREE.Quaternion()))); }
      },
    };
    return p;
  };
}
function limb(p, a, b, c, target, k, hint) {
  const u = p.bone(a), l = p.bone(b), h = p.bone(c);
  const turn = (bone, child, to) => { const o = wpos(bone), q = new THREE.Quaternion().setFromUnitVectors(wpos(child).sub(o).normalize(), to.clone().sub(o).normalize()); setWorld(bone, new THREE.Quaternion().slerp(q, k).multiply(bone.getWorldQuaternion(new THREE.Quaternion()))); };
  const S = wpos(u), L1 = S.distanceTo(wpos(l)), L2 = wpos(l).distanceTo(wpos(h)), n = target.clone().sub(S), d = Math.max(Math.abs(L1 - L2) + 0.01, Math.min(n.length(), (L1 + L2) * 0.995)); n.normalize();
  const x = (L1 * L1 - L2 * L2 + d * d) / (2 * d), r = Math.sqrt(Math.max(0, L1 * L1 - x * x)), e = hint.clone().addScaledVector(n, -hint.dot(n)).normalize();
  turn(u, l, S.clone().addScaledVector(n, x).addScaledVector(e, r)); turn(l, h, S.clone().addScaledVector(n, d));
}
// Hand closes around a pole at a world point (people() actors). up = the pole's direction. The pole runs through the fist, not the wrist.
export function grab(p, side, point, up = new THREE.Vector3(0, 1, 0), hint = null, curl = 1) {
  const s = side === 'l' ? 1 : -1, S = side === 'l' ? 'Left' : 'Right', body = p.root.getWorldQuaternion(new THREE.Quaternion()), H = p.bone('hand_' + side), k = p.root.scale.y || 1;
  const from = wpos(p.bone('upperarm_' + side)), y = up.clone().normalize(), f = point.clone().sub(from).addScaledVector(new THREE.Vector3(-s, 0, 0).applyQuaternion(body), 0.12); f.addScaledVector(y, -f.dot(y)).normalize();
  const n = new THREE.Vector3().crossVectors(y, f).multiplyScalar(-s), wrist = point.clone().addScaledVector(f, -0.085 * k).addScaledVector(n, -0.032 * k);
  limb(p, 'upperarm_' + side, 'lowerarm_' + side, 'hand_' + side, wrist, 1, hint || new THREE.Vector3(s * 0.7, -1, -0.3).applyQuaternion(body));
  const basis = (a, b) => { const X = a.clone().normalize(), Y = b.clone().addScaledVector(X, -b.dot(X)).normalize(); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, new THREE.Vector3().crossVectors(X, Y))); };
  const now = basis(wpos(p.bones[S + 'HandMiddle1']).sub(wpos(H)), wpos(p.bones[S + 'HandIndex1']).sub(wpos(p.bones[S + 'HandPinky1'])));
  setWorld(H, basis(f, y).multiply(now.invert()).multiply(H.getWorldQuaternion(new THREE.Quaternion()))); p.fingers(side, curl);
}

// Photo surface from assets/tex (Poly Haven, CC0). tile = metres per repeat; pass the geometry size to texBox so nothing stretches.
const texCache = {};
export function surface(name, { tint = 0xffffff, rough = 1, repeat = [1, 1], ...o } = {}) {
  const get = k => { const id = `${name}_${k}|${repeat}`; if (!texCache[id]) { const t = texCache[id] = new THREE.TextureLoader().load(`assets/tex/${name}_${k}.jpg`); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); t.anisotropy = 8; if (k === 'diff') t.colorSpace = THREE.SRGBColorSpace; } return texCache[id]; };
  return new THREE.MeshStandardMaterial({ map: get('diff'), normalMap: get('nor'), roughnessMap: get('rough'), color: tint, roughness: rough, ...o });
}
export function texBox(w, h, d, tile = 1.5) {
  const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv, S = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let i = 0; i < uv.count; i++) { const [a, b] = S[Math.floor(i / 4)]; uv.setXY(i, uv.getX(i) * a / tile, uv.getY(i) * b / tile); } return g;
}
// Wait for every surface() image before the first frame
export const texturesReady = () => Promise.all(Object.values(texCache).map(t => new Promise(r => { const f = () => t.image && (t.image.complete ?? true) ? r() : setTimeout(f, 20); f(); })));

export function cloudySky(scene, { top = '#7f93a6', low = '#c3ccd2', cloud = 1, x = 0 } = {}) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d'), G = g.createLinearGradient(0, 0, 0, 270); G.addColorStop(0, top); G.addColorStop(1, low); g.fillStyle = G; g.fillRect(0, 0, 1024, 512);
  const im = g.getImageData(0, 0, 1024, 512), d = im.data, h = (x, y, p) => rnd(((x % p) + p) % p * 1.37 + y * 57.3 + p), mixl = (a, b, k) => a + (b - a) * k;
  const noise = (u, v, p) => { const x = u * p, y = v * p * 0.5, i = Math.floor(x), j = Math.floor(y), a = ease(x - i), b = ease(y - j); return mixl(mixl(h(i, j, p), h(i + 1, j, p), a), mixl(h(i, j + 1, p), h(i + 1, j + 1, p), a), b); };
  for (let y = 0; y < 270; y++) for (let x = 0; x < 1024; x++) {   // stretched sideways, thicker toward the horizon
    const u = x / 1024, v = y / 512 * 2.2; let n = 0, w = 0.5; for (const p of [9, 18, 36, 72, 144, 288]) { n += w * noise(u, v, p); w *= 0.52; }
    const k = ease((n - 0.62 + 0.13 * cloud) / 0.2) * Math.min(1, (270 - y) / 40) * 0.92, q = (y * 1024 + x) * 4, lit = 250 - 26 * ease((n - 0.56) / 0.25), dither = rnd(q) - 0.5;
    d[q] = mixl(d[q], lit, k) + dither; d[q + 1] = mixl(d[q + 1], lit + 2, k) + dither; d[q + 2] = mixl(d[q + 2], lit + 5, k) + dither;
  } g.putImageData(im, 0, 0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Mesh(new THREE.SphereGeometry(95, 40, 24), new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide, fog: false, depthWrite: false })); m.position.x = x; m.renderOrder = -1; scene.add(m); return m;
}
// Photo-textured lawn, thick grass and leafy trees. trees: [[x, z, size], ...]
export function garden(scene, { x = 0, trees = [], blades = 26000, area = [16, 14], bare = [] } = {}) {
  const g = new THREE.Group(); g.position.x = x; scene.add(g);
  const f = new THREE.Mesh(new THREE.CircleGeometry(90, 48), surface('leafy_grass', { repeat: [80, 80], tint: 0x8c9a6c })); f.rotation.x = -Math.PI / 2; f.receiveShadow = true; g.add(f);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color();
  const bl = new THREE.BufferGeometry(); bl.setAttribute('position', new THREE.Float32BufferAttribute([-0.009, 0, 0, 0.009, 0, 0, -0.007, 0.07, 0.012, 0.007, 0.07, 0.012, 0, 0.13, 0.05], 3)); bl.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4]); bl.setAttribute('normal', new THREE.Float32BufferAttribute(Array(5).fill([0, 1, 0.25]).flat(), 3));
  const I = new THREE.InstancedMesh(bl, new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.9 }), blades); I.receiveShadow = true; I.frustumCulled = false;
  for (let i = 0; i < blades; i++) { const px = (rnd(i + 100) - 0.5) * area[0], pz = (rnd(i + 60100) - 0.62) * area[1], s = 0.32 + rnd(i + 7) * 0.5, off = bare.some(([a, b, c, d]) => px > a && px < b && pz > c && pz < d); m4.compose(P.set(px, off ? -9 : 0, pz), q.setFromEuler(e.set((rnd(i) - 0.5) * 0.5, rnd(i + 2) * 6.28, 0)), S.set(s, s, s)); I.setMatrixAt(i, m4); I.setColorAt(i, C.setHSL(0.2 + rnd(i + 5) * 0.07, 0.42, 0.13 + rnd(i + 11) * 0.13)); } g.add(I);
  const bark = surface('bark_brown_02', { repeat: [1, 3] }), leaf = new THREE.BufferGeometry(); leaf.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, -0.055, 0.08, 0.015, 0.055, 0.08, 0.015, 0, 0.19, 0], 3)); leaf.setIndex([0, 2, 1, 1, 2, 3]); leaf.computeVertexNormals();
  const per = 9000, L = new THREE.InstancedMesh(leaf, new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.75 }), Math.max(1, per * trees.length)); L.castShadow = L.receiveShadow = true; L.frustumCulled = false;
  trees.forEach(([tx, tz, s], j) => {
    const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.1 * s, 0.2 * s, 2.6 * s, 10), bark); tr.position.set(tx, 1.3 * s, tz); tr.castShadow = true; g.add(tr);
    for (let b = 1; b < 9; b++) { const a = b * 2.4 + j, from = new THREE.Vector3(0, (1.9 + (b % 3) * 0.25) * s, 0), d = new THREE.Vector3(Math.cos(a) * 0.85, 2.7 + (b % 3) * 0.55, Math.sin(a) * 0.85).multiplyScalar(s).sub(from), br = new THREE.Mesh(new THREE.CylinderGeometry(0.02 * s, 0.06 * s, d.length(), 6).translate(0, d.length() / 2, 0), bark); br.position.set(tx, 0, tz).add(from); br.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); g.add(br); }
    for (let i = 0; i < per; i++) { const k = j * per + i, b = i % 9, a = b * 2.4 + j, cx = b ? Math.cos(a) * 0.85 : 0, cz = b ? Math.sin(a) * 0.85 : 0, cy = 2.7 + (b ? (b % 3) * 0.55 : 1.5), th = rnd(k) * 6.283, ph = Math.acos(2 * rnd(k + 70000) - 1), r = 0.88 * Math.cbrt(0.35 + 0.65 * rnd(k + 140000)); const dy = Math.cos(ph);
      m4.compose(P.set(tx + (cx + r * Math.sin(ph) * Math.cos(th)) * s, (cy + r * 0.8 * dy) * s, tz + (cz + r * Math.sin(ph) * Math.sin(th)) * s), q.setFromEuler(e.set(rnd(k + 1) * 6, rnd(k + 2) * 6, rnd(k + 3) * 6)), S.setScalar(s * (0.36 + rnd(k + 4) * 0.36))); L.setMatrixAt(k, m4); L.setColorAt(k, C.setHSL(0.23 + rnd(k + 6) * 0.06, 0.36, 0.07 + 0.06 * (dy + 1) + rnd(k + 8) * 0.05)); }
  }); if (trees.length) g.add(L);
  { const c = document.createElement('canvas'); c.width = 2048; c.height = 256; const k = c.getContext('2d'); // far tree line
    for (let layer = 0; layer < 2; layer++) for (let i = 0; i < 9000; i++) { const u = rnd(i + 11 + layer * 9999) * 2048, h = (layer ? 46 : 78) * (0.55 + 0.25 * Math.sin(u * 0.021 + layer) + 0.2 * Math.sin(u * 0.067 + layer * 3)), y = 256 - rnd(i + 37 + layer * 777) * h, l = (layer ? 62 : 86) + rnd(i + 5) * 30; k.fillStyle = `rgb(${l - 14},${l},${l - 16})`; k.beginPath(); k.arc(u, y, 3 + rnd(i + 3) * 7, 0, 7); k.fill(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.repeat.set(3, 1);
    const line = new THREE.Mesh(new THREE.CylinderGeometry(70, 70, 10, 64, 1, true), new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide, transparent: true, alphaTest: 0.4 })); line.position.y = 4.6; g.add(line); }
  return g;
}
