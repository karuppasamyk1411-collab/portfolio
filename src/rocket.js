// The rocket on Earth's launch pad: drive up to it and launch into the space-flight world.
import * as THREE from 'three';
import { placeOnSurface, makeLabel, NEON } from './utils.js';

export function createRocket(scene, dir, { reducedMotion = false, flat = null, scale = 1 } = {}) {
  const root = new THREE.Group();
  // on the round planet it stands on the surface; in a flat world, `flat` gives its { x, z }
  if (flat) root.position.set(flat.x, 0, flat.z);
  else placeOnSurface(root, dir);
  root.scale.setScalar(scale);
  const ship = new THREE.Group(); // the part that flies away
  root.add(ship);

  const hull = new THREE.MeshStandardMaterial({ color: '#d9e6f2', roughness: 0.3, metalness: 0.55, flatShading: true });
  const dark = new THREE.MeshStandardMaterial({ color: '#0d1426', roughness: 0.4, metalness: 0.6, flatShading: true });
  const neon = (color, strength = 2.4) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(strength), toneMapped: false });
  const add = (parent, geo, mat, x, y, z) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  };

  // launch pad, with a glowing ring
  add(root, new THREE.CylinderGeometry(3.6, 3.9, 0.35, 28), dark, 0, 0.17, 0);
  const ring = add(root, new THREE.TorusGeometry(3.3, 0.07, 8, 48), neon(NEON.cyan), 0, 0.4, 0);
  ring.rotation.x = Math.PI / 2;
  // a service tower beside it
  add(root, new THREE.BoxGeometry(0.45, 9.5, 0.45), dark, 3.1, 4.9, 0);
  add(root, new THREE.BoxGeometry(2.2, 0.25, 0.25), dark, 2.0, 7.2, 0);
  add(root, new THREE.SphereGeometry(0.22, 10, 8), neon(NEON.magenta), 3.1, 9.8, 0);

  // the rocket: body, nose, glowing bands, windows, fins and a nozzle
  add(ship, new THREE.CylinderGeometry(1.05, 1.3, 6, 24), hull, 0, 3.6, 0);
  add(ship, new THREE.ConeGeometry(1.05, 2.4, 24), new THREE.MeshStandardMaterial({ color: '#ff2b3d', roughness: 0.35, metalness: 0.4, flatShading: true }), 0, 7.8, 0);
  for (const y of [2.4, 5.0]) add(ship, new THREE.TorusGeometry(1.2, 0.07, 8, 32), neon(NEON.cyan), 0, y, 0).rotation.x = Math.PI / 2;
  for (const y of [4.4, 5.8]) add(ship, new THREE.SphereGeometry(0.3, 14, 10), neon(NEON.cyan, 1.6), 0, y, 1.0).scale.z = 0.5;
  for (let i = 0; i < 3; i++) {
    const fin = add(ship, new THREE.BoxGeometry(0.16, 2.2, 1.7), neon(NEON.magenta, 1.1), 0, 1.9, 0);
    const a = (i / 3) * Math.PI * 2;
    fin.position.set(Math.sin(a) * 1.5, 1.7, Math.cos(a) * 1.5);
    fin.rotation.y = a;
  }
  add(ship, new THREE.CylinderGeometry(0.6, 0.85, 0.7, 16), dark, 0, 0.55, 0);

  // exhaust: hidden until the engines start
  const flame = new THREE.Group();
  const outer = add(flame, new THREE.ConeGeometry(0.85, 4, 14), neon('#ff9a3a', 2.2), 0, -1.6, 0);
  outer.rotation.x = Math.PI;
  const inner = add(flame, new THREE.ConeGeometry(0.42, 2.8, 12), neon('#ffffff', 2.6), 0, -1.0, 0);
  inner.rotation.x = Math.PI;
  flame.position.y = 0.3;
  flame.scale.setScalar(0.001);
  ship.add(flame);

  const light = new THREE.PointLight(NEON.cyan, 2.2, 16, 2);
  light.position.set(0, 5, 2.5);
  ship.add(light);

  const label = makeLabel('SPACE PORT', { height: 0.9, color: NEON.cyan });
  label.position.set(0, 12, 0);
  root.add(label);
  scene.add(root);

  let state = 'idle'; // idle, countdown, rising
  let clock = 0;
  let onDone = null;
  return {
    dir,
    get launching() {
      return state !== 'idle';
    },
    /** start the countdown; `done` is called once the rocket has left */
    launch(done) {
      if (state !== 'idle') return;
      state = 'countdown';
      clock = 0;
      onDone = done;
    },
    update(dt, t) {
      ring.rotation.z += dt * 0.5;
      if (state === 'idle') {
        light.intensity = 2.2 + Math.sin(t * 2) * 0.5;
        return;
      }
      clock += dt;
      const flicker = 0.85 + Math.random() * 0.3;
      if (state === 'countdown') {
        const k = Math.min(1, clock / 1.8);
        flame.scale.setScalar((0.25 + k * 0.9) * flicker);
        if (!reducedMotion) ship.position.x = Math.sin(clock * 70) * 0.05 * (0.4 + k);
        if (clock > 1.8) {
          state = 'rising';
          clock = 0;
        }
      } else {
        flame.scale.setScalar(1.4 * flicker);
        ship.position.x = 0;
        ship.position.y = clock * clock * 26;
        if (ship.position.y > 190 || clock > 3.4) {
          state = 'gone';
          onDone?.();
        }
      }
    },
  };
}
