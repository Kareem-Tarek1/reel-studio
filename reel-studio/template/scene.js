// Starter: replace the shots. Two realistic people in a garden; every frame is a pure function of time.
// example_scene.js holds a finished 11-shot story (a hut, a door, a power plant) to copy sets, props and poses from.
import { THREE, stage, daylight, people, garden, cloudySky, texturesReady, bend } from './kit.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
export async function build(canvas, ui, timing) {
  const st = stage(canvas, { exposure: 1 }), { renderer, scene, camera, composer } = st, L = timing.lines;
  composer.renderTarget1.samples = composer.renderTarget2.samples = 4; daylight(st, { sky: 0xb9d0e2, fogNear: 14, fogFar: 150 });
  const ao = new GTAOPass(scene, camera, 1080, 1920); ao.updateGtaoMaterial({ radius: .35, distanceExponent: 1.2, thickness: .6, scale: 1.25, samples: 12 }); composer.insertPass(ao, 1);
  cloudySky(scene, { top: '#2f68b0', low: '#cfe0ec' }); garden(scene, { trees: [[-3.4, -7, 1.2], [3.6, -9, 1.35], [0, -15, 1.3]], blades: 120000, area: [22, 22] });
  const actor = await people(scene, ['ryan', 'carlos']), you = actor('ryan'), pal = actor('carlos', { phase: 1.3 });
  you.root.position.set(-.45, 0, 0); you.root.rotation.y = .5; pal.root.position.set(.45, 0, -.1); pal.root.rotation.y = -.5;
  // seconds at which a word is spoken: on(l, 'open'). Land every action on its word.
  const on = (l, w) => { const h = l.words.find(x => x[0].toLowerCase().startsWith(w)); if (!h) throw new Error('no word ' + w); return h[1]; };
  await texturesReady(); await renderer.compileAsync(scene, camera);
  return t => { let i = L.length - 1; while (i > 0 && t < L[i].t0) i--; const u = t - L[i].t0, odd = i % 2;
    you.pose(t, odd ? 'Laugh' : 'Shrug'); pal.pose(t, odd ? 'Laugh' : 'Talk'); you.face(odd ? 'laugh' : 'shock', .8); pal.face(odd ? 'laugh' : 'smug', .8); bend(you, 'Head', 0, 8, 0);
    camera.fov = 34; camera.position.set(odd ? -.5 : .3, 1.55, (odd ? 3.4 : 4.6) - .12 * u); camera.lookAt(0, 1.25, 0); camera.updateProjectionMatrix(); composer.render(); };
}
