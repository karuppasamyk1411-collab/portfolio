// The cyberpunk bedroom, the rooftop with its chair, and the dark city around the house.
import * as THREE from 'three';
import { makeLabel } from '../utils.js';
import { DARK_METAL, block, flat, basic, solid, glow, canvasTexture, terminal } from './art.js';

const CYAN = '#00e5ff';
const PINK = '#ff2bd6';

/** where the person goes when sleeping or sitting; `heading` turns the body, `camera` frames the scene */
export const BED = { x: 17.75, y: 0.87, z: -9.6, heading: Math.PI / 2, camera: { yaw: -1.2, lift: 1.3 } };
export const CHAIR = { x: 16, y: 0, z: -22.9, heading: 0, camera: { yaw: 0.8, lift: 0.05 } };

function quoteTexture() {
  return canvasTexture(1024, 512, (ctx, w, h) => {
    ctx.fillStyle = '#07050d';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = PINK;
    ctx.shadowColor = PINK;
    ctx.shadowBlur = 20;
    ctx.lineWidth = 8;
    ctx.strokeRect(18, 18, w - 36, h - 36);
    ctx.textAlign = 'center';
    ctx.font = '700 66px "Space Grotesk", sans-serif';
    ctx.shadowColor = CYAN;
    ctx.shadowBlur = 22;
    ctx.fillStyle = '#e9fcff';
    ['“The human factor is', "truly security's", 'weakest link.”'].forEach((row, i) => ctx.fillText(row, w / 2, 140 + i * 92));
    ctx.shadowBlur = 10;
    ctx.fillStyle = PINK;
    ctx.font = '600 38px "JetBrains Mono", monospace';
    ctx.fillText('KEVIN MITNICK · The Art of Deception', w / 2, 440);
  });
}

function windowsTexture(seed, tint) {
  return canvasTexture(128, 256, (ctx, w, h) => {
    ctx.fillStyle = '#05060b';
    ctx.fillRect(0, 0, w, h);
    for (let y = 6; y < h; y += 14) {
      for (let x = 6; x < w; x += 15) {
        const n = Math.sin((x * 13 + y * 31 + seed * 57) * 12.9898) * 43758.5453;
        const roll = n - Math.floor(n);
        if (roll > 0.8) {
          ctx.fillStyle = roll > 0.95 ? tint : '#c9a560';
          ctx.fillRect(x, y, 8, 7);
        }
      }
    }
  });
}

const DROP = 45; // how far the street is below the apartment

/** dark towers all around the apartment, with a few lit windows and rooftop beacons */
export function buildCity(scene) {
  const faces = [windowsTexture(1, CYAN), windowsTexture(2, PINK), windowsTexture(3, '#8fa4ff')].map(
    (map) => new THREE.MeshStandardMaterial({ color: '#0a0b12', map, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.55, roughness: 0.9 }),
  );
  const roof = solid('#05060a', 0.05);
  const noise = (n) => {
    const x = Math.sin(n * 91.7) * 43758.5453;
    return x - Math.floor(x);
  };
  // the tower under the apartment
  const tower = faces[2].clone();
  tower.map = faces[2].map.clone();
  tower.map.wrapS = tower.map.wrapT = THREE.RepeatWrapping;
  tower.map.repeat.set(7, 4);
  tower.emissiveMap = tower.map;
  scene.add(block(44.4, DROP - 0.4, 51.4, [tower, tower, roof, roof, tower, tower], 0, -DROP / 2 - 0.25, -1.5));
  let i = 0;
  for (let x = -66; x <= 66; x += 9.5) {
    for (let z = -72; z <= 56; z += 9.5) {
      i++;
      // leave the house, its garden and the street clear
      if (x > -30 && x < 30 && z > -36 && z < 30) continue;
      const w = 4 + noise(i) * 3.5;
      const d = 4 + noise(i + 5) * 3.5;
      const h = 34 + noise(i + 9) ** 2 * 58; // rooftops from well below us to far above
      const face = faces[i % 3];
      const px = x + (noise(i + 2) - 0.5) * 3;
      const pz = z + (noise(i + 3) - 0.5) * 3;
      const towerBlock = block(w, h, d, face, px, h / 2 - DROP, pz);
      const uv = towerBlock.geometry.attributes.uv;
      for (let v = 8; v < 16; v++) uv.setXY(v, 0.01, 0.01); // top and bottom stay dark
      scene.add(towerBlock);
      if (h > 62) scene.add(block(0.3, 0.3, 0.3, glow('#ff2b3d', 2.4), px, h - DROP + 0.3, pz));
    }
  }
}

export function buildBedroom(scene, { blockWalk, updaters, reducedMotion }) {
  const add = (...o) => scene.add(...o);
  const round = (r, h, material, x, y, z) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 16), material);
    m.position.set(x, y, z);
    return m;
  };

  /* ── bed against the east wall ── */
  const frame = solid('#14121c', 0.1);
  add(block(2.7, 0.35, 1.9, frame, 18.55, 0.28, -9.6), block(0.18, 1.35, 2.1, frame, 19.82, 0.75, -9.6));
  add(block(2.55, 0.22, 1.75, solid('#2a2740', 0.12), 18.55, 0.56, -9.6));
  add(block(0.55, 0.14, 1.2, solid('#bfc3d8', 0.12), 19.45, 0.73, -9.6));
  add(block(2.75, 0.05, 0.05, glow(PINK, 1.8), 18.55, 0.1, -8.63), block(2.75, 0.05, 0.05, glow(PINK, 1.8), 18.55, 0.1, -10.57));
  add(block(0.05, 0.05, 2.1, glow(CYAN, 1.8), 19.72, 1.45, -9.6));
  blockWalk(18.55, -9.6, 2.75, 2.0);
  // duvet: folded at the foot of the bed, pulled up over the sleeper
  const duvet = solid('#3a1d5c', 0.18);
  const folded = block(0.8, 0.16, 1.78, duvet, 17.65, 0.74, -9.6);
  const covering = block(1.3, 0.16, 1.3, duvet, 18.15, 0.93, -9.6);
  covering.visible = false;
  covering.userData.dynamic = folded.userData.dynamic = true;
  add(folded, covering);

  /* ── the quote ── */
  const quote = flat(4.6, 2.3, basic(quoteTexture()), 19.82, 2.9, -9.6);
  quote.rotation.y = -Math.PI / 2;
  add(quote);

  /* ── night stand, hologram clock, desk with a rig, shelf, rug, window ── */
  add(block(0.7, 0.55, 0.6, DARK_METAL, 19.4, 0.28, -8.1), round(0.07, 0.2, solid('#d9d4c7', 0.15), 19.4, 0.66, -8.0));
  const clock = makeLabel('03:14', { height: 0.14, color: CYAN });
  clock.position.set(19.35, 0.92, -8.1);
  add(clock);
  blockWalk(19.4, -8.1, 0.75, 0.65);

  add(block(2.4, 0.1, 0.9, solid('#191622', 0.1), 14, 0.9, -6.7));
  for (const x of [12.95, 15.05]) add(block(0.1, 0.9, 0.8, DARK_METAL, x, 0.45, -6.7));
  const code = terminal(['# 03:14  cannot sleep', '$ git log --oneline', 'a1f9 fix rule 100101', 'c07d tune noisy rule', '$ python score.py', 'recall: 84%', '# one more test...', '$ _'], 0);
  const screen = flat(1.3, 0.78, code.material, 14, 1.55, -6.45);
  screen.rotation.y = Math.PI;
  add(block(1.4, 0.88, 0.06, DARK_METAL, 14, 1.55, -6.4), screen, block(0.9, 0.04, 0.3, solid('#0c0d10', 0.1), 14, 0.97, -6.95));
  updaters.push((t) => code.update(t));
  add(block(0.5, 0.9, 0.55, DARK_METAL, 12.65, 0.45, -6.65), block(0.04, 0.7, 0.04, glow(CYAN, 1.8), 12.92, 0.45, -6.95), block(2.4, 0.03, 0.03, glow(PINK, 1.6), 14, 0.84, -7.14));
  blockWalk(13.9, -6.7, 2.6, 0.95);


  add(block(1.9, 0.07, 0.35, DARK_METAL, 18.4, 2.5, -6.35));
  for (let i = 0; i < 7; i++) add(block(0.14, 0.3 + (i % 3) * 0.06, 0.22, solid(['#a33b6b', '#2f6bd1', '#2f8a6a'][i % 3], 0.3), 17.7 + i * 0.17, 2.7 + (i % 3) * 0.03, -6.35));
  const rug = new THREE.Mesh(new THREE.RingGeometry(0.15, 1.5, 48), new THREE.MeshStandardMaterial({ color: '#241338', roughness: 1 }));
  rug.rotation.x = -Math.PI / 2;
  rug.position.set(15.6, 0.012, -11.6);
  const rugEdge = new THREE.Mesh(new THREE.RingGeometry(1.5, 1.56, 48), glow(PINK, 0.9));
  rugEdge.rotation.x = -Math.PI / 2;
  rugEdge.position.copy(rug.position);
  add(rug, rugEdge);

  // a small drone that hovers by the window
  const drone = new THREE.Group();
  drone.add(block(0.34, 0.1, 0.34, DARK_METAL, 0, 0, 0), block(0.06, 0.06, 0.06, glow('#ff2b3d', 2.4), 0, 0, 0.19));
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) drone.add(round(0.12, 0.012, DARK_METAL, x * 0.24, 0.07, z * 0.24));
  drone.position.set(13.6, 3.1, -15.2);
  add(drone);
  updaters.push((t) => {
    if (reducedMotion) return;
    drone.position.set(13.8 + Math.sin(t * 0.5) * 0.7, 3.1 + Math.sin(t * 2) * 0.08, -15.2 + Math.cos(t * 0.4) * 0.4);
    drone.rotation.y = t * 0.6;
  });

  /* ───────── rooftop ───────── */
  const parapet = solid('#15121a', 0.12);
  const edge = (w, d, x, z) => {
    add(block(w, 1.0, d, parapet, x, 0.5, z), block(w, 0.05, d, glow(CYAN, 1.2), x, 1.03, z));
    blockWalk(x, z, w, d);
  };
  edge(0.3, 10, 12, -22);
  edge(0.3, 10, 20, -22);
  edge(8.3, 0.3, 16, -27);

  // the chair, facing the city
  const leather = solid('#2b1020', 0.18);
  add(block(0.86, 0.16, 0.8, leather, CHAIR.x, 0.43, CHAIR.z), block(0.86, 0.7, 0.18, leather, CHAIR.x, 0.83, CHAIR.z + 0.42));
  for (const s of [-1, 1]) {
    add(block(0.14, 0.28, 0.78, leather, CHAIR.x + s * 0.5, 0.62, CHAIR.z), block(0.15, 0.03, 0.8, glow(PINK, 1.3), CHAIR.x + s * 0.5, 0.775, CHAIR.z));
  }
  add(round(0.09, 0.36, DARK_METAL, CHAIR.x, 0.18, CHAIR.z), round(0.42, 0.05, DARK_METAL, CHAIR.x, 0.03, CHAIR.z));
  blockWalk(CHAIR.x, CHAIR.z, 1.15, 1.05);
  add(round(0.36, 0.05, DARK_METAL, 17.5, 0.62, -23), round(0.05, 0.62, DARK_METAL, 17.5, 0.31, -23));
  add(block(0.34, 0.02, 0.24, DARK_METAL, 17.45, 0.66, -23), block(0.34, 0.22, 0.015, glow(CYAN, 0.7), 17.45, 0.78, -23.13), round(0.055, 0.13, solid('#c22b3a', 0.35), 17.75, 0.71, -22.85));
  blockWalk(17.5, -23, 0.75, 0.75);
  // air unit, antenna
  add(block(1.2, 0.7, 0.9, solid('#22242c', 0.08), 13, 0.35, -25.8), round(0.04, 3.4, DARK_METAL, 19, 1.7, -25.8), block(0.2, 0.2, 0.2, glow('#ff2b3d', 2.4), 19, 3.5, -25.8));
  blockWalk(13, -25.8, 1.3, 1.0);

  return { setSleeping: (asleep) => ((covering.visible = asleep), (folded.visible = !asleep)) };
}
