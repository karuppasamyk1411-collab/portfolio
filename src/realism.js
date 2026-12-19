// A realism pass shared by both 3D worlds. Three.js on the web can't match a game engine such as Unreal,
// but real-time reflections and contact shadows go a long way:
//  - image-based lighting: glossy things (metal, glass, wet ground) reflect a night sky with neon light in it
//  - ambient occlusion: corners, furniture and feet get the soft dark contact shadows that make things look solid
// Phones keep the light work (reflections only), because ambient occlusion costs a second pass over the scene.
import * as THREE from 'three';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';

/** a small stand-in scene: a night-sky gradient dome and a few bright neon panels to reflect */
function environmentScene(horizon) {
  const env = new THREE.Scene();
  const c = document.createElement('canvas');
  c.width = 4;
  c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, '#04070f');
  g.addColorStop(0.5, '#0c1a2a');
  g.addColorStop(0.62, horizon);
  g.addColorStop(1, '#050507');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 4, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  env.add(new THREE.Mesh(new THREE.SphereGeometry(50, 24, 16), new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide })));
  // neon "windows" and signs, brighter than white so they show up in reflections
  const neon = [
    ['#00e5ff', -30, 6, -28, 14, 6], ['#ff2bd6', 28, 8, -24, 12, 5], ['#ffb800', 0, 4, 34, 18, 4], ['#ff2b3d', -34, 10, 20, 8, 5], ['#8fa4ff', 34, 12, 22, 10, 4],
  ];
  for (const [color, x, y, z, w, h] of neon) {
    const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(5), side: THREE.DoubleSide });
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
    p.position.set(x, y, z);
    p.lookAt(0, 2, 0);
    env.add(p);
  }
  return env;
}

export function addRealism({ renderer, scene, camera, composer, phone = false, horizon = '#5a2a14', reflections = 0.35, occlusion = true }) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(environmentScene(horizon), 0.03).texture;
  scene.environmentIntensity = reflections;
  pmrem.dispose();

  // ?ao=0 in the address turns the contact shadows off, for a slower graphics card
  if (phone || !occlusion || new URLSearchParams(location.search).get('ao') === '0') return null;
  const ao = new GTAOPass(scene, camera, innerWidth, innerHeight);
  ao.output = GTAOPass.OUTPUT.Default;
  ao.updateGtaoMaterial({ radius: 0.7, distanceExponent: 1.3, thickness: 1.4, scale: 1.1, samples: 12, distanceFallOff: 1, screenSpaceRadius: false });
  ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 5, rings: 2, samples: 12 });
  composer.insertPass(ao, 1); // right after the scene is drawn, before the glow
  return ao;
}
