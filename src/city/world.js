// Builds the Newcastle upon Tyne world in daylight: a sky with a real sun, the river with three bridges
// (a green steel arch, a low swing bridge and a white arch), the quaysides, the street grid, stone, brick and glass
// buildings, trees, street lights, and a square for every part of the portfolio. Original models throughout.
import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { makeLabel, NEON } from '../utils.js';
import { AVENUES, STREETS, BRIDGES, RIVER, ROAD_W, BOUND, SQUARES, blocks } from './layout.js';
import { buildPavilion } from './pavilions.js';
import { createTraffic } from '../drive/car.js';

const rand = (() => {
  let s = 1234567;
  return () => {
    s = (Math.imul(s ^ (s >>> 15), 2246822507) + 0x9e3779b9) >>> 0;
    return s / 4294967296;
  };
})();

function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (repeat) t.repeat.set(...repeat);
  t.anisotropy = 8;
  return t;
}

/* ───────── facades: sandstone terraces, red brick and glass towers ───────── */
function facade(kind) {
  return canvasTex(256, 256, (ctx, w, h) => {
    const base = { stone: '#c9b48e', brick: '#8a4a36', glass: '#3c5a74', modern: '#b9bec6' }[kind];
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 2500; i++) {
      ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.07)';
      ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2);
    }
    if (kind === 'brick') {
      ctx.strokeStyle = 'rgba(40,20,15,0.25)';
      for (let y = 0; y < h; y += 8) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
    }
    // windows: four floors and four bays per tile
    for (let fy = 0; fy < 4; fy++) {
      for (let fx = 0; fx < 4; fx++) {
        const x = fx * 64 + 14;
        const y = fy * 64 + 14;
        if (kind === 'glass') {
          ctx.fillStyle = rand() < 0.5 ? '#9fc4e0' : '#6f92b0';
          ctx.fillRect(fx * 64 + 2, fy * 64 + 4, 60, 56);
        } else {
          ctx.fillStyle = kind === 'stone' ? '#e8dcc2' : '#2a2a2a';
          ctx.fillRect(x - 3, y - 3, 42, 44);
          ctx.fillStyle = rand() < 0.15 ? '#f4d58c' : '#2b3a48';
          ctx.fillRect(x, y, 36, 38);
          ctx.fillStyle = 'rgba(255,255,255,0.18)';
          ctx.fillRect(x, y, 36, 6);
        }
      }
    }
  });
}

function roadTexture() {
  return canvasTex(128, 512, (ctx, w, h) => {
    ctx.fillStyle = '#3a3c40';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 4000; i++) {
      ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.1)';
      ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2);
    }
    ctx.fillStyle = '#eceef0';
    ctx.fillRect(4, 0, 3, h);
    ctx.fillRect(w - 7, 0, 3, h);
    for (let y = 0; y < h; y += 64) ctx.fillRect(w / 2 - 2, y, 4, 30); // dashed centre line
  });
}

export function buildCity(scene, renderer, { projects }) {
  const obstacles = []; // boxes the car cannot drive through: { x0, x1, z0, z1 }
  const updaters = [];

  /* sky and sun, and the sky's light on everything */
  const sky = new Sky();
  sky.scale.setScalar(6000);
  const u = sky.material.uniforms;
  u.turbidity.value = 6;
  u.rayleigh.value = 1.6;
  u.mieCoefficient.value = 0.004;
  u.mieDirectionalG.value = 0.85;
  const sunDir = new THREE.Vector3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(62), THREE.MathUtils.degToRad(210));
  u.sunPosition.value.copy(sunDir);
  scene.add(sky);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const skyScene = new THREE.Scene();
  skyScene.add(sky.clone());
  scene.environment = pmrem.fromScene(skyScene).texture;
  scene.environmentIntensity = 0.6;
  pmrem.dispose();
  scene.fog = new THREE.Fog('#b9cde0', 250, 1400);

  const sun = new THREE.DirectionalLight('#fff3df', 2.6);
  sun.position.copy(sunDir).multiplyScalar(300);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -90, right: 90, top: 90, bottom: -90, near: 10, far: 700 });
  sun.shadow.bias = -0.0004;
  scene.add(sun, sun.target);
  scene.add(new THREE.HemisphereLight('#cfe2ff', '#5a6a4a', 0.7));

  /* ground: grass beyond the city, pavement inside it */
  const grass = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000), new THREE.MeshStandardMaterial({ color: '#56734a', roughness: 1 }));
  grass.rotation.x = -Math.PI / 2;
  grass.position.y = -0.05;
  grass.receiveShadow = true;
  scene.add(grass);
  const pave = canvasTex(128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#a7a39b';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(0,0,0,0.12)';
    for (let i = 0; i <= 128; i += 32) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, h);
      ctx.moveTo(0, i);
      ctx.lineTo(w, i);
      ctx.stroke();
    }
  }, [120, 120]);
  for (const [z0, z1] of [[-BOUND, RIVER.z0 - 2], [RIVER.z1 + 2, BOUND]]) {
    const city = new THREE.Mesh(new THREE.PlaneGeometry(BOUND * 2, z1 - z0), new THREE.MeshStandardMaterial({ map: pave, roughness: 0.95 }));
    city.rotation.x = -Math.PI / 2;
    city.position.set(0, 0, (z0 + z1) / 2);
    city.receiveShadow = true;
    scene.add(city);
  }

  /* the river, its stone quay walls, and three bridges */
  const water = new THREE.Mesh(
    new THREE.PlaneGeometry(4000, RIVER.z1 - RIVER.z0 + 4),
    new THREE.MeshStandardMaterial({ color: '#2c4a5c', roughness: 0.08, metalness: 0.7 }),
  );
  water.rotation.x = -Math.PI / 2;
  water.position.y = -2.2;
  scene.add(water);
  const quayMat = new THREE.MeshStandardMaterial({ color: '#8c8474', roughness: 0.9 });
  for (const z of [RIVER.z0 - 1, RIVER.z1 + 1]) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(4000, 2.4, 2), quayMat);
    wall.position.set(0, -1.1, z);
    scene.add(wall);
  }
  const deckMat = new THREE.MeshStandardMaterial({ color: '#4a4c50', roughness: 0.8 });
  const green = new THREE.MeshStandardMaterial({ color: '#3f7a5c', roughness: 0.5, metalness: 0.4 });
  const white = new THREE.MeshStandardMaterial({ color: '#eef1f4', roughness: 0.4, metalness: 0.3 });
  BRIDGES.forEach((bx, i) => {
    const g = new THREE.Group();
    g.position.set(bx, 0, 0);
    const deck = new THREE.Mesh(new THREE.BoxGeometry(ROAD_W + 3, 0.8, RIVER.z1 - RIVER.z0 + 10), deckMat);
    deck.position.y = -0.4;
    deck.castShadow = deck.receiveShadow = true;
    g.add(deck);
    for (const s of [-1, 1]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.3, 1.1, RIVER.z1 - RIVER.z0 + 10), white);
      rail.position.set(s * (ROAD_W / 2 + 1.3), 0.55, 0);
      g.add(rail);
    }
    if (i === 0) {
      // a big green steel arch with hangers, over the deck
      for (const s of [-1, 1]) {
        const arch = new THREE.Mesh(new THREE.TorusGeometry(24, 0.6, 8, 48, Math.PI), green);
        arch.rotation.y = Math.PI / 2;
        arch.position.set(s * (ROAD_W / 2 + 0.8), -4, 0);
        arch.castShadow = true;
        g.add(arch);
        for (let k = -4; k <= 4; k++) {
          const z = k * 4.6;
          const top = Math.sqrt(24 * 24 - z * z) - 4;
          const h = new THREE.Mesh(new THREE.BoxGeometry(0.15, top, 0.15), green);
          h.position.set(s * (ROAD_W / 2 + 0.8), top / 2, z);
          g.add(h);
        }
      }
      for (const z of [RIVER.z0 - 6, RIVER.z1 + 6]) {
        for (const s of [-1, 1]) {
          const pillar = new THREE.Mesh(new THREE.BoxGeometry(2.6, 14, 4), quayMat);
          pillar.position.set(s * (ROAD_W / 2 + 2.2), 7, z);
          pillar.castShadow = true;
          g.add(pillar);
        }
        const beam = new THREE.Mesh(new THREE.BoxGeometry(ROAD_W + 7, 2.2, 4), quayMat);
        beam.position.set(0, 12.9, z); // high overhead, so lorries fit underneath
        beam.castShadow = true;
        g.add(beam);
        obstacles.push({ x0: bx - ROAD_W / 2 - 3, x1: bx - ROAD_W / 2 - 1, z0: z - 2, z1: z + 2 }, { x0: bx + ROAD_W / 2 + 1, x1: bx + ROAD_W / 2 + 3, z0: z - 2, z1: z + 2 });
      }
    } else if (i === 1) {
      // a low swing bridge with a small control house in the middle
      const hut = new THREE.Mesh(new THREE.BoxGeometry(3, 3, 4), white);
      hut.position.set(ROAD_W / 2 + 2.5, 1.5, 0);
      g.add(hut);
    } else {
      // a slender white arch that leans over the deck
      const arch = new THREE.Mesh(new THREE.TorusGeometry(20, 0.5, 8, 48, Math.PI), white);
      arch.rotation.set(0, Math.PI / 2, -0.4);
      arch.position.set(ROAD_W / 2 + 4, -2, 0);
      g.add(arch);
    }
    scene.add(g);
  });

  /* roads */
  const roadTex = roadTexture();
  const roadMat = new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.85, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  const road = (x, z, length, alongX) => {
    const tex = roadTex.clone();
    tex.repeat.set(1, length / 40);
    tex.needsUpdate = true;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_W, length), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
    m.rotation.x = -Math.PI / 2;
    if (alongX) m.rotation.z = Math.PI / 2;
    m.position.set(x, 0.02, z);
    m.receiveShadow = true;
    scene.add(m);
  };
  void roadMat;
  for (const x of AVENUES) {
    if (BRIDGES.includes(x)) road(x, 0, 440, false);
    else {
      road(x, (-220 + RIVER.z0 - 6) / 2, RIVER.z0 - 6 + 220, false);
      road(x, (220 + RIVER.z1 + 6) / 2, 220 - RIVER.z1 - 6, false);
    }
  }
  for (const z of STREETS) road(0, z, 440 + ROAD_W, true);

  /* buildings: stone near the river, brick in the middle, glass towers further out */
  const mats = Object.fromEntries(
    ['stone', 'brick', 'glass', 'modern'].map((k) => [k, new THREE.MeshStandardMaterial({ map: facade(k), roughness: k === 'glass' ? 0.15 : 0.85, metalness: k === 'glass' ? 0.6 : 0 })]),
  );
  const roof = new THREE.MeshStandardMaterial({ color: '#4a4d52', roughness: 0.9 });
  const box = new THREE.BoxGeometry(1, 1, 1);
  box.translate(0, 0.5, 0);
  function building(x, z, w, d, h, kind) {
    const mat = mats[kind].clone();
    mat.map = mats[kind].map.clone();
    mat.map.repeat.set(Math.max(1, Math.round(w / 12)), Math.max(1, Math.round(h / 12)));
    mat.map.needsUpdate = true;
    const m = new THREE.Mesh(box, [mat, mat, roof, roof, mat, mat]);
    m.scale.set(w, h, d);
    m.position.set(x, 0, z);
    m.castShadow = m.receiveShadow = true;
    scene.add(m);
    obstacles.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2 });
  }
  const trees = [];
  for (const b of blocks()) {
    if (b.square) continue;
    const near = Math.abs(b.z) < 140;
    const cols = 2;
    const rows = 2;
    const cw = (b.x1 - b.x0) / cols;
    const rd = (b.z1 - b.z0) / rows;
    for (let i = 0; i < cols; i++) {
      for (let j = 0; j < rows; j++) {
        const w = cw - 6 - rand() * 6;
        const d = rd - 6 - rand() * 6;
        const kind = near ? (rand() < 0.6 ? 'stone' : 'brick') : rand() < 0.55 ? 'glass' : 'modern';
        const h = kind === 'glass' ? 40 + rand() * 60 : kind === 'modern' ? 20 + rand() * 25 : 12 + rand() * 12;
        building(b.x0 + cw * (i + 0.5), b.z0 + rd * (j + 0.5), w, d, h, kind);
      }
    }
  }
  // a skyline beyond the city edge, for depth (no collisions needed out there)
  for (let i = 0; i < 70; i++) {
    const a = (i / 70) * Math.PI * 2;
    const r = 330 + rand() * 200;
    const m = new THREE.Mesh(box, mats[rand() < 0.5 ? 'glass' : 'modern']);
    m.scale.set(20 + rand() * 25, 25 + rand() * 90, 20 + rand() * 25);
    m.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
    scene.add(m);
  }
  // a low wall round the edge of the city
  for (const [x, z, w, d] of [[0, -BOUND, BOUND * 2, 1], [0, BOUND, BOUND * 2, 1], [-BOUND, 0, 1, BOUND * 2], [BOUND, 0, 1, BOUND * 2]]) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(w, 1.2, d), quayMat);
    wall.position.set(x, 0.6, z);
    scene.add(wall);
    obstacles.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2 });
  }

  /* squares: lawn, trees and benches */
  const trunk = new THREE.MeshStandardMaterial({ color: '#5a4030', roughness: 1 });
  const leaves = new THREE.MeshStandardMaterial({ color: '#3f6e3a', roughness: 0.9 });
  const lawn = new THREE.MeshStandardMaterial({ color: '#5f8a4e', roughness: 1 });
  for (const [name, s] of Object.entries(SQUARES)) {
    if (name === 'home' || name === 'station' || name === 'carpark') continue;
    const g = new THREE.Mesh(new THREE.CircleGeometry(30, 40), lawn);
    g.rotation.x = -Math.PI / 2;
    g.position.set(s.x, 0.03, s.z);
    g.receiveShadow = true;
    scene.add(g);
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      trees.push([s.x + Math.cos(a) * 36, s.z + Math.sin(a) * 30]);
    }
  }
  for (const [x, z] of trees) {
    const t = new THREE.Group();
    const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.35, 3, 6), trunk);
    tr.position.y = 1.5;
    const top = new THREE.Mesh(new THREE.IcosahedronGeometry(2.4, 1), leaves);
    top.position.y = 4.4;
    top.scale.y = 1.2;
    t.add(tr, top);
    t.position.set(x, 0, z);
    t.traverse((o) => (o.castShadow = true));
    scene.add(t);
    obstacles.push({ x0: x - 0.6, x1: x + 0.6, z0: z - 0.6, z1: z + 0.6 });
  }

  /* a real car park next to home: tarmac, painted bays, parked cars, an entry barrier, a pay machine and a P sign */
  {
    const cp = SQUARES.carpark;
    const w = 86;
    const d = 78;
    const tarmac = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({ color: '#3b3d42', roughness: 0.9 }));
    tarmac.rotation.x = -Math.PI / 2;
    tarmac.position.set(cp.x, 0.035, cp.z);
    tarmac.receiveShadow = true;
    scene.add(tarmac);
    const paint = new THREE.MeshBasicMaterial({ color: '#e9ecef' });
    const bayW = 3;
    const bayD = 5.5;
    const rows = [cp.z - 28, cp.z - 14, cp.z + 8, cp.z + 22]; // four rows of bays with aisles between
    let parked = 0;
    rows.forEach((rz, r) => {
      for (let i = 0; i < 24; i++) {
        const bx = cp.x - 36 + i * bayW;
        const line = new THREE.Mesh(new THREE.PlaneGeometry(0.12, bayD), paint);
        line.rotation.x = -Math.PI / 2;
        line.position.set(bx, 0.05, rz);
        scene.add(line);
        // most bays have a car in them
        if (i < 23 && rand() < 0.62) {
          const car = createTraffic(rand() < 0.15 ? 'van' : 'car', parked++);
          car.group.position.set(bx + bayW / 2, 0, rz);
          car.group.rotation.y = r % 2 ? Math.PI : 0;
          car.group.scale.setScalar(0.9);
          car.group.traverse((o) => o.isMesh && (o.castShadow = true));
          scene.add(car.group);
          obstacles.push({ x0: bx + 0.5, x1: bx + bayW - 0.5, z0: rz - 2.3, z1: rz + 2.3 });
        }
      }
    });
    // disabled bays near the entrance, marked blue
    for (let i = 0; i < 3; i++) {
      const mark = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 4.8), new THREE.MeshBasicMaterial({ color: '#2a6bd1', transparent: true, opacity: 0.5 }));
      mark.rotation.x = -Math.PI / 2;
      mark.position.set(cp.x + 36 - i * bayW - bayW / 2, 0.045, cp.z + 22);
      scene.add(mark);
    }
    // entry barrier, pay machine and the P sign by the road
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.1, 0.4), new THREE.MeshStandardMaterial({ color: '#d9d9d9' }));
    post.position.set(cp.x + 40, 0.55, cp.z + d / 2 - 2);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(5, 0.12, 0.12), new THREE.MeshStandardMaterial({ color: '#e11d2a' }));
    arm.position.set(cp.x + 37.5, 1.0, cp.z + d / 2 - 2);
    arm.rotation.z = 1.2; // raised, so you can drive in
    const machine = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.6, 0.6), new THREE.MeshStandardMaterial({ color: '#1f4fa0' }));
    machine.position.set(cp.x + 33, 0.8, cp.z + d / 2 - 3);
    scene.add(post, arm, machine);
    const pc = document.createElement('canvas');
    pc.width = pc.height = 128;
    const pctx = pc.getContext('2d');
    pctx.fillStyle = '#1f4fa0';
    pctx.fillRect(0, 0, 128, 128);
    pctx.fillStyle = '#ffffff';
    pctx.font = '700 100px Arial, sans-serif';
    pctx.textAlign = 'center';
    pctx.textBaseline = 'middle';
    pctx.fillText('P', 64, 70);
    const ptex = new THREE.CanvasTexture(pc);
    ptex.colorSpace = THREE.SRGBColorSpace;
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.8), new THREE.MeshBasicMaterial({ map: ptex, side: THREE.DoubleSide }));
    sign.position.set(cp.x + 42, 4, cp.z + d / 2 - 1);
    const signPole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 4), new THREE.MeshStandardMaterial({ color: '#2e3136', metalness: 0.6, roughness: 0.4 }));
    signPole.position.set(cp.x + 42, 2, cp.z + d / 2 - 1);
    scene.add(sign, signPole);
    obstacles.push({ x0: cp.x + 32.4, x1: cp.x + 33.6, z0: cp.z + d / 2 - 3.4, z1: cp.z + d / 2 - 2.6 }, { x0: cp.x + 39.6, x1: cp.x + 40.4, z0: cp.z + d / 2 - 2.4, z1: cp.z + d / 2 - 1.6 });
    const label = makeLabel('CAR PARK', { height: 1.4, color: '#ffffff' });
    label.position.set(cp.x, 6, cp.z + d / 2);
    scene.add(label);
  }

  /* street lights along every street */
  const poleMat = new THREE.MeshStandardMaterial({ color: '#2e3136', metalness: 0.6, roughness: 0.4 });
  const pole = new THREE.CylinderGeometry(0.1, 0.14, 7, 6);
  pole.translate(0, 3.5, 0);
  for (const z of STREETS) {
    for (let x = -210; x <= 210; x += 35) {
      const p = new THREE.Mesh(pole, poleMat);
      p.position.set(x, 0, z - ROAD_W / 2 - 1.2);
      scene.add(p);
    }
  }

  /* section markers: a ring on the ground and a tall sign, so each square is easy to find */
  const markers = {};
  const COLORS = { about: NEON.cyan, skills: NEON.green, experience: NEON.amber, certs: NEON.violet, thm: NEON.green, contact: NEON.magenta };
  const LABELS = { about: 'ABOUT', skills: 'SKILLS', experience: 'EXPERIENCE', certs: 'CERTIFICATIONS', thm: 'TRYHACKME', contact: 'CONTACT' };
  for (const [id, color] of Object.entries(COLORS)) {
    const s = SQUARES[id];
    const ring = new THREE.Mesh(new THREE.TorusGeometry(17, 0.25, 8, 64), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(1.6), toneMapped: false }));
    ring.rotation.x = Math.PI / 2;
    ring.position.set(s.x, 0.15, s.z);
    scene.add(ring);
    obstacles.push(...buildPavilion(scene, { id, x: s.x, z: s.z, color })); // walk-in pavilion with Samy's photo and details
    const label = makeLabel(LABELS[id], { height: 1.6, color });
    label.position.set(s.x, 10.5, s.z);
    scene.add(label);
    markers[id] = ring;
  }
  // project boards along the north quayside, facing the road
  projects.forEach((p, i) => {
    const x = -80 + i * 40;
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#0b1424';
    ctx.fillRect(0, 0, 512, 256);
    ctx.strokeStyle = p.color || NEON.cyan;
    ctx.lineWidth = 8;
    ctx.strokeRect(6, 6, 500, 244);
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 34px "Space Grotesk", sans-serif';
    const words = p.title.split(' ');
    let line = '';
    let y = 70;
    for (const w of words) {
      if (ctx.measureText(`${line}${w} `).width > 460) {
        ctx.fillText(line, 26, y);
        line = '';
        y += 42;
      }
      line += `${w} `;
    }
    ctx.fillText(line, 26, y);
    ctx.fillStyle = p.color || NEON.cyan;
    ctx.font = '500 22px "JetBrains Mono", monospace';
    ctx.fillText(`PROJECT ${String(i + 1).padStart(2, '0')}`, 26, 220);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const board = new THREE.Mesh(new THREE.PlaneGeometry(9, 4.5), new THREE.MeshBasicMaterial({ map: tex }));
    board.position.set(x, 4.2, RIVER.z0 - 3.5);
    board.rotation.y = Math.PI; // faces the road to the north
    const legs = new THREE.Mesh(new THREE.BoxGeometry(0.3, 2, 0.3), poleMat);
    legs.position.set(x, 1, RIVER.z0 - 3.5);
    scene.add(board, legs);
  });

  /* a little life: boats on the river, an observation wheel on the south quay, an airship over the city */
  const hullMat = new THREE.MeshStandardMaterial({ color: '#f2f4f6', roughness: 0.5 });
  const boats = [0, 1, 2].map((i) => {
    const b = new THREE.Group();
    const hull = new THREE.Mesh(new THREE.BoxGeometry(9, 1.4, 3), hullMat);
    hull.position.y = -1.6;
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(4, 1.6, 2.4), new THREE.MeshStandardMaterial({ color: ['#1d3f8a', '#b8202a', '#0f5a3a'][i], roughness: 0.4 }));
    cabin.position.set(-0.8, -0.2, 0);
    b.add(hull, cabin);
    scene.add(b);
    return { b, speed: (i % 2 ? -1 : 1) * (4 + i * 1.5), x: -300 + i * 250, z: i % 2 ? 7 : -7 };
  });
  const wheel = new THREE.Group();
  wheel.position.set(160, 26, RIVER.z1 + 14);
  const rimW = new THREE.Mesh(new THREE.TorusGeometry(22, 0.5, 8, 64), white);
  wheel.add(rimW);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.2, 22, 0.2), white);
    spoke.position.set(Math.cos(a) * 11, Math.sin(a) * 11, 0);
    spoke.rotation.z = a - Math.PI / 2;
    const pod = new THREE.Mesh(new THREE.SphereGeometry(1.4, 12, 8), new THREE.MeshStandardMaterial({ color: '#9fd4ff', roughness: 0.1, metalness: 0.5 }));
    pod.position.set(Math.cos(a) * 22, Math.sin(a) * 22, 0);
    wheel.add(spoke, pod);
  }
  scene.add(wheel);
  for (const s of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.8, 30, 0.8), white);
    leg.position.set(160 + s * 7, 13, RIVER.z1 + 14);
    leg.rotation.z = s * 0.25;
    scene.add(leg);
  }
  obstacles.push({ x0: 148, x1: 172, z0: RIVER.z1 + 12, z1: RIVER.z1 + 16 });
  const ship = new THREE.Group();
  const envelope = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), new THREE.MeshStandardMaterial({ color: '#e9edf2', roughness: 0.6 }));
  envelope.scale.set(26, 7, 7);
  const gondola = new THREE.Mesh(new THREE.BoxGeometry(6, 1.6, 2), new THREE.MeshStandardMaterial({ color: '#20242c' }));
  gondola.position.y = -7.5;
  ship.add(envelope, gondola);
  const banner = makeLabel('KARUPPASEC · NEWCASTLE', { height: 3.2, color: '#00e5ff' });
  banner.position.y = 9;
  ship.add(banner);
  scene.add(ship);

  updaters.push((t) => {
    for (const ring of Object.values(markers)) ring.rotation.z = t * 0.3;
    for (const bo of boats) {
      bo.x += bo.speed * 0.016;
      if (bo.x > 420) bo.x = -420;
      if (bo.x < -420) bo.x = 420;
      bo.b.position.set(bo.x, 0, bo.z);
      bo.b.rotation.y = bo.speed > 0 ? 0 : Math.PI;
    }
    wheel.rotation.z = t * 0.05;
    const a = t * 0.02;
    ship.position.set(Math.cos(a) * 180, 95, Math.sin(a) * 140);
    ship.rotation.y = -a;
  });
  return {
    obstacles,
    sun,
    update(t, focus) {
      for (const fn of updaters) fn(t);
      // keep the sun's shadow box centred on the car
      sun.position.copy(focus).addScaledVector(sunDir, 300);
      sun.target.position.copy(focus);
    },
  };
}
