// The long drive: an endless night motorway out of Newcastle, driven in Samy's 520d-style saloon through
// traffic. UK rules: you drive on the left, and the right-hand lane is for overtaking.
// Two cameras: behind the car (third person) and from the driver's seat (first person); C switches.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import './style.css';
import { addRealism } from '../realism.js';
import { createSaloon, createTraffic } from './car.js';
import { roadX, roadY, roadSlope, LANES, ONCOMING } from './road.js';

const $ = (s) => document.querySelector(s);
const phone = matchMedia('(pointer: coarse)').matches;
const rand = (a, b) => a + Math.random() * (b - a);
const CHUNK = 240; // metres of road built at a time
const SEG = 48;
const HALF = 15; // half the width of the paved road, metres

/* ───────── renderer ───────── */
const canvas = $('#scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
const pixelRatio = Math.min(devicePixelRatio, phone ? 1.25 : 1.75);
renderer.setPixelRatio(pixelRatio);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
const scene = new THREE.Scene();
scene.background = new THREE.Color('#04060e');
scene.fog = new THREE.Fog('#04060e', 80, 950);
const camera = new THREE.PerspectiveCamera(62, 1, 0.1, 3000);
const composer = new EffectComposer(renderer);
composer.setPixelRatio(pixelRatio);
composer.addPass(new RenderPass(scene, camera));
composer.addPass(new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.7, 0.5, 0.82));
composer.addPass(new OutputPass());
addRealism({ renderer, scene, camera, composer, phone, horizon: '#3a2a6a', reflections: 0.45, occlusion: false });
const resize = () => {
  renderer.setSize(innerWidth, innerHeight);
  composer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
};
addEventListener('resize', resize);
resize();

scene.add(new THREE.HemisphereLight('#6a8ad0', '#141420', 1.1));
const moon = new THREE.DirectionalLight('#9fb6ff', 0.6);
moon.position.set(-200, 300, -100);
scene.add(moon);

/* ───────── where things are on the road: s = metres along it, lat = metres to the right of the centre ───────── */
const fwdAt = (s, out = new THREE.Vector3()) => out.set(roadSlope(s), 0, -1).normalize();
function place(obj, s, lat, lift = 0) {
  const k = roadSlope(s);
  const n = Math.hypot(1, k);
  obj.position.set(roadX(s) + lat / n, roadY(s) + lift, -s + (lat * k) / n);
  obj.rotation.y = Math.atan2(k, -1);
}

/* ───────── the road surface, drawn once and repeated: lanes, dashes, edge lines and the central reservation ───────── */
function roadTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#16181e';
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 9000; i++) {
    ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.25)';
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }
  const px = (lat) => ((lat + HALF) / (HALF * 2)) * 512;
  ctx.fillStyle = '#0d0f13';
  ctx.fillRect(px(-0.9), 0, px(0.9) - px(-0.9), 512); // central reservation
  ctx.fillStyle = '#e9edf2';
  for (const lat of [-12.6, -1.2, 1.2, 12.6]) ctx.fillRect(px(lat) - 2, 0, 4, 512); // solid edge lines
  for (const lat of [-4.8, -8.4, 4.8, 8.4]) ctx.fillRect(px(lat) - 2, 0, 4, 128); // dashes: 3 m on, 9 m off
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}
const roadTex = roadTexture();
// a faint glow of its own, so the lane markings read at night even between street lights
const roadMat = new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.5, metalness: 0.2, emissive: '#ffffff', emissiveMap: roadTex, emissiveIntensity: 0.32 });
const barrierMat = new THREE.MeshStandardMaterial({ color: '#9aa0aa', roughness: 0.5, metalness: 0.7, side: THREE.DoubleSide });
const neonMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#00e5ff').multiplyScalar(2), toneMapped: false, side: THREE.DoubleSide });

function ribbon(s0, lats, heights, material) {
  // a strip along the road between two lateral offsets (or a wall, when heights differ)
  const pos = [];
  const uv = [];
  const idx = [];
  for (let i = 0; i <= SEG; i++) {
    const s = s0 + (i / SEG) * CHUNK;
    const k = roadSlope(s);
    const n = Math.hypot(1, k);
    for (let j = 0; j < 2; j++) {
      const lat = lats[j];
      pos.push(roadX(s) + lat / n, roadY(s) + heights[j], -s + (lat * k) / n);
      uv.push(j, s / 12);
    }
    if (i < SEG) {
      const a = i * 2;
      idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, material);
  m.receiveShadow = true;
  return m;
}

const chunks = new Map();
function buildChunk(i) {
  const s0 = i * CHUNK;
  const g = new THREE.Group();
  g.add(ribbon(s0, [-HALF, HALF], [0, 0], roadMat));
  for (const lat of [-0.4, 0.4]) g.add(ribbon(s0, [lat, lat], [0, 0.85], barrierMat)); // central barrier
  g.add(ribbon(s0, [-0.42, 0.42], [0.86, 0.86], neonMat)); // its glowing top
  for (const lat of [-HALF - 0.2, HALF + 0.2]) g.add(ribbon(s0, [lat, lat], [0, 0.7], barrierMat)); // verge barriers
  scene.add(g);
  chunks.set(i, g);
}
function updateChunks(s) {
  const first = Math.floor((s - 120) / CHUNK);
  for (let i = first; i < first + 6; i++) if (!chunks.has(i)) buildChunk(i);
  for (const [i, g] of chunks) {
    if (i < first - 1 || i > first + 6) {
      scene.remove(g);
      g.traverse((o) => o.geometry?.dispose());
      chunks.delete(i);
    }
  }
}

/* ───────── ground, street lights, city lights and overhead signs ───────── */
const ground = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000), new THREE.MeshStandardMaterial({ color: '#070a10', roughness: 1 }));
ground.rotation.x = -Math.PI / 2;
scene.add(ground);

const lampGlow = (() => {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,230,190,1)');
  g.addColorStop(0.3, 'rgba(255,200,140,0.5)');
  g.addColorStop(1, 'rgba(255,200,140,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
})();
const poleGeo = new THREE.CylinderGeometry(0.09, 0.12, 10, 8);
poleGeo.translate(0, 5, 0);
const armGeo = new THREE.BoxGeometry(7, 0.12, 0.12);
const poleMat = new THREE.MeshStandardMaterial({ color: '#5a606a', metalness: 0.7, roughness: 0.4 });
const lamps = [];
for (let i = 0; i < 26; i++) {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(poleGeo, poleMat));
  const arm = new THREE.Mesh(armGeo, poleMat);
  arm.position.y = 10;
  g.add(arm);
  for (const x of [-3.4, 3.4]) {
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.12, 0.3), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffd9a8').multiplyScalar(3), toneMapped: false }));
    head.position.set(x, 9.9, 0);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: lampGlow, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
    halo.position.set(x, 9.7, 0);
    halo.scale.setScalar(5);
    g.add(head, halo);
  }
  scene.add(g);
  lamps.push(g);
}

function windowTexture() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#05070c';
  ctx.fillRect(0, 0, 64, 128);
  for (let y = 4; y < 128; y += 8) {
    for (let x = 4; x < 64; x += 8) {
      if (Math.random() < 0.45) {
        ctx.fillStyle = ['#ffd38a', '#9fe6ff', '#ff9ad8', '#fff1c8'][Math.floor(Math.random() * 4)];
        ctx.fillRect(x, y, 4, 4);
      }
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const towerMats = Array.from({ length: 4 }, () => {
  const map = windowTexture();
  return new THREE.MeshStandardMaterial({ color: '#0c0f18', map, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 1.1, roughness: 0.8 });
});
const towerGeo = new THREE.BoxGeometry(1, 1, 1);
towerGeo.translate(0, 0.5, 0);
const towers = [];
for (let i = 0; i < 150; i++) {
  const m = new THREE.Mesh(towerGeo, towerMats[i % towerMats.length]);
  const w = rand(14, 40);
  m.scale.set(w, rand(18, 130), rand(14, 40));
  const t = { mesh: m, s: rand(-200, 1500), lat: (i % 2 ? 1 : -1) * rand(90, 520) };
  scene.add(m);
  towers.push(t);
}

const SIGNS = [
  ['A1(M) NORTH', 'Newcastle upon Tyne  2'],
  ['TYNE BRIDGE', 'Quayside · City Centre'],
  ['A19', 'Tyne Tunnel · Sunderland'],
  ['GATESHEAD', 'Angel of the North  3'],
  ['A1 SOUTH', 'Durham · The South'],
  ['A69 WEST', 'Hexham · Carlisle'],
];
function signTexture([top, bottom]) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 160;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#0b5a32';
  ctx.fillRect(0, 0, 512, 160);
  ctx.strokeStyle = '#f2f7f4';
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, 496, 144);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 46px "Space Grotesk", sans-serif';
  ctx.fillText(top, 28, 70);
  ctx.font = '500 34px "Space Grotesk", sans-serif';
  ctx.fillText(bottom, 28, 124);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const signMats = SIGNS.map((s) => new THREE.MeshBasicMaterial({ map: signTexture(s) }));
const GANTRY_EVERY = 1100;
const gantries = [0, 1].map(() => {
  const g = new THREE.Group();
  // the group's +x is the left-hand carriageway once it is turned to face the traffic
  for (const x of [0.6, 14.4]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.35, 7.5, 0.35), poleMat);
    post.position.set(x, 3.75, 0);
    g.add(post);
  }
  const beam = new THREE.Mesh(new THREE.BoxGeometry(14.4, 0.4, 0.4), poleMat);
  beam.position.set(7.5, 7.3, 0);
  const board = new THREE.Mesh(new THREE.PlaneGeometry(8, 2.5), signMats[0]);
  board.position.set(7.0, 6.0, -0.25);
  board.rotation.y = Math.PI; // faces the drivers coming towards it
  g.add(beam, board);
  scene.add(g);
  return { group: g, board, s: 0 };
});

/* ───────── Samy's car, with a cockpit for the first-person view ───────── */
const car = createSaloon();
scene.add(car.group);
const cockpit = new THREE.Group();
const dashMat = new THREE.MeshStandardMaterial({ color: '#101219', roughness: 0.7 });
const dash = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.26, 0.55), dashMat);
dash.position.set(0, 0.86, 0.78);
const wheelRing = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.03, 8, 28), dashMat);
wheelRing.position.set(-0.38, 0.96, 0.5);
wheelRing.rotation.x = -0.5;
const cluster = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.12), new THREE.MeshBasicMaterial({ color: new THREE.Color('#00e5ff').multiplyScalar(1.6), toneMapped: false }));
cluster.position.set(-0.38, 1.0, 0.66);
cluster.rotation.x = -0.5;
cluster.rotation.y = Math.PI;
const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.16), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff2bd6').multiplyScalar(1.2), toneMapped: false }));
screen.position.set(0.12, 1.0, 0.8);
screen.rotation.set(-0.4, Math.PI, 0);
cockpit.add(dash, wheelRing, cluster, screen);
car.group.add(cockpit);
const headlight = new THREE.SpotLight('#eaf4ff', 60, 120, 0.42, 0.5, 1.4);
headlight.position.set(0, 0.8, 2.3);
headlight.target.position.set(0, 0, 30);
car.group.add(headlight, headlight.target);
const carFill = new THREE.PointLight('#cfe3ff', 6, 14, 1.6); // street-light glow on the bodywork
carFill.position.set(0, 4.5, -2);
car.group.add(carFill);

/* ───────── traffic ───────── */
const traffic = [];
const kinds = ['car', 'car', 'car', 'van', 'car', 'lorry', 'car', 'car', 'van', 'car', 'lorry', 'car', 'car', 'car'];
kinds.forEach((kind, i) => {
  const t = createTraffic(kind, i);
  const lane = kind === 'lorry' ? (i % 2 ? 0 : 1) : i % 3;
  const v = { ...t, kind, lane, lat: LANES[lane], s: 40 + i * 55 + rand(0, 30), speed: laneSpeed(kind, lane), ahead: true, flash: 0 };
  scene.add(t.group);
  traffic.push(v);
});
function laneSpeed(kind, lane) {
  if (kind === 'lorry') return rand(23, 25);
  return [rand(25, 29), rand(29, 33), rand(33, 39)][lane];
}
const oncoming = [];
for (let i = 0; i < 12; i++) {
  const kind = i % 5 === 4 ? 'lorry' : i % 4 === 3 ? 'van' : 'car';
  const t = createTraffic(kind, i + 3);
  const lane = i % 3;
  oncoming.push({ ...t, lane, lat: ONCOMING[lane], s: 100 + i * 90, speed: rand(26, 36) });
  scene.add(t.group);
}

/* ───────── controls ───────── */
const held = new Set();
const KEYS = { KeyW: 'gas', ArrowUp: 'gas', KeyS: 'brake', ArrowDown: 'brake', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', ShiftLeft: 'sport', ShiftRight: 'sport' };
let view = 'tpp'; // tpp: behind the car, fpp: the driver's seat
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code === 'KeyC' && !e.repeat) view = view === 'tpp' ? 'fpp' : 'tpp';
  const k = KEYS[e.code];
  if (!k) return;
  if (e.code.startsWith('Arrow')) e.preventDefault();
  held.add(k);
  startSound();
  setTimeout(() => $('#keys').classList.add('fade'), 8000);
});
addEventListener('keyup', (e) => held.delete(KEYS[e.code]));
addEventListener('blur', () => held.clear());
document.querySelectorAll('[data-hold]').forEach((b) => {
  const k = b.dataset.hold;
  b.addEventListener('pointerdown', (e) => {
    b.setPointerCapture(e.pointerId);
    held.add(k);
    startSound();
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(type, () => held.delete(k));
});
canvas.addEventListener('dblclick', () => (view = view === 'tpp' ? 'fpp' : 'tpp'));

/* ───────── engine and wind, made with the Web Audio API ───────── */
let audio = null;
let soundOn = true;
function startSound() {
  if (audio || !soundOn) return;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  const ctx = new AC();
  const out = ctx.createGain();
  out.gain.value = 0.5;
  out.connect(ctx.destination);
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 900;
  filter.connect(out);
  const engineGain = ctx.createGain();
  engineGain.gain.value = 0.05;
  engineGain.connect(filter);
  const oscs = [1, 0.5].map((mult) => {
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.value = 40;
    o.connect(engineGain);
    o.start();
    return { o, mult };
  });
  const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const wind = ctx.createBufferSource();
  wind.buffer = noise;
  wind.loop = true;
  const windFilter = ctx.createBiquadFilter();
  windFilter.type = 'bandpass';
  windFilter.frequency.value = 600;
  const windGain = ctx.createGain();
  windGain.gain.value = 0;
  wind.connect(windFilter).connect(windGain).connect(out);
  wind.start();
  audio = { ctx, out, oscs, engineGain, windGain };
}
$('#sound').onclick = (e) => {
  soundOn = !soundOn;
  e.currentTarget.textContent = soundOn ? '🔊 engine on' : '🔇 engine off';
  e.currentTarget.setAttribute('aria-pressed', String(soundOn));
  if (audio) audio.out.gain.value = soundOn ? 0.5 : 0;
  else startSound();
  e.currentTarget.blur();
};

/* ───────── driving ───────── */
const me = { s: 0, lat: LANES[1], latV: 0, v: 22, roll: 0 };
let crashTimer = 0;
let shake = 0;
let overtakes = 0;
let best = 0;
const camPos = new THREE.Vector3();
const look = new THREE.Vector3();
const fwd = new THREE.Vector3();
const tmp = new THREE.Vector3();

function drive(dt) {
  const gas = held.has('gas');
  const brake = held.has('brake');
  const sport = held.has('sport');
  const vmax = sport ? 75 : 69; // 270 or 250 km/h
  let a = gas ? (sport ? 8 : 5.5) * (1 - (me.v / vmax) ** 2) : 0;
  if (brake) a -= 14;
  a -= 0.0004 * me.v * me.v + (gas ? 0 : 0.6); // air drag, and engine braking off the throttle
  me.v = THREE.MathUtils.clamp(me.v + a * dt, 0, vmax);

  const steer = (held.has('left') ? -1 : 0) + (held.has('right') ? 1 : 0);
  const target = steer * (3.5 + me.v * 0.05);
  me.latV += (target - me.latV) * Math.min(1, dt * 4);
  me.lat += me.latV * dt;
  // stay between the verge and the central barrier; scraping a barrier costs speed
  const lo = -HALF + 1.1;
  const hi = -1.4;
  if (me.lat < lo || me.lat > hi) {
    me.lat = THREE.MathUtils.clamp(me.lat, lo, hi);
    me.latV *= -0.3;
    me.v *= 1 - dt * 0.8;
    shake = Math.max(shake, 0.25);
  }
  me.s += me.v * dt;
  car.setBraking(brake);
  return { gas, brake };
}

function runTraffic(dt) {
  for (const c of traffic) {
    // keep a safe gap to whoever is ahead in the same lane
    let limit = c.speed;
    for (const o of traffic) {
      if (o === c || o.lane !== c.lane) continue;
      const gap = o.s - c.s - (o.length + c.length) / 2;
      if (gap > 0 && gap < 30) limit = Math.min(limit, o.speed - 1);
    }
    const ds0 = c.s - me.s;
    if (Math.abs(c.lat - me.lat) < 2.4 && ds0 > 0 && ds0 < 25) limit = Math.min(limit, me.v); // do not drive into the back of Samy
    c.cur = (c.cur ?? c.speed) + (limit - (c.cur ?? c.speed)) * Math.min(1, dt * 2);
    c.s += c.cur * dt;
    const ds = c.s - me.s;
    if (c.ahead && ds < -(c.length / 2 + 2.5)) {
      overtakes++;
      c.ahead = false;
    }
    // far behind or far ahead: bring it back into view, in a lane, well away from the car
    if (ds < -120 || ds > 1100) {
      c.lane = c.kind === 'lorry' ? Math.floor(rand(0, 2)) : Math.floor(rand(0, 3));
      c.lat = LANES[c.lane];
      c.speed = laneSpeed(c.kind, c.lane);
      c.cur = c.speed;
      c.s = ds < 0 ? me.s + rand(350, 900) : me.s - rand(80, 110);
      c.ahead = c.s > me.s;
    }
    // collisions
    if (Math.abs(c.s - me.s) < c.length / 2 + 2.45 && Math.abs(c.lat - me.lat) < 1.9) {
      if (c.s > me.s) {
        me.v = Math.min(me.v, c.cur * 0.7);
        me.s = c.s - (c.length / 2 + 2.5);
      } else {
        c.s = me.s - (c.length / 2 + 2.5);
        c.cur = me.v * 0.8;
      }
      me.latV += (me.lat > c.lat ? 1 : -1) * 2;
      crashTimer = 1.2;
      shake = 0.6;
    }
    place(c.group, c.s, c.lat);
  }
  for (const c of oncoming) {
    c.s -= c.speed * dt;
    if (c.s < me.s - 150) {
      c.s = me.s + rand(700, 1200);
      c.speed = rand(26, 36);
    }
    place(c.group, c.s, c.lat);
    c.group.rotation.y += Math.PI;
  }
}

function placeScenery() {
  // lamps every 50 m in the central reservation
  const base = Math.floor(me.s / 50) * 50 - 100;
  lamps.forEach((l, i) => place(l, base + i * 50, 0));
  for (const t of towers) {
    if (t.s < me.s - 300) t.s += 1800;
    place(t.mesh, t.s, t.lat);
    t.mesh.position.y = -1;
  }
  const next = Math.ceil((me.s - 50) / GANTRY_EVERY);
  gantries.forEach((g, i) => {
    const n = next + i;
    g.s = n * GANTRY_EVERY;
    g.board.material = signMats[((n % SIGNS.length) + SIGNS.length) % SIGNS.length];
    place(g.group, g.s, 0);
  });
  ground.position.set(roadX(me.s), roadY(me.s) - 0.05, -me.s);
}

function follow(dt) {
  place(car.group, me.s, me.lat);
  const k = roadSlope(me.s);
  const yaw = Math.atan2(k, -1) - Math.atan2(me.latV, Math.max(6, me.v)) * 0.9;
  car.group.rotation.y = yaw;
  me.roll += (-me.latV * 0.012 - me.roll) * Math.min(1, dt * 6);
  car.group.rotation.z = me.roll;
  for (const w of car.wheels) w.rotation.x += (me.v / 0.34) * dt;

  fwd.set(Math.sin(yaw), 0, Math.cos(yaw)); // the car's nose
  shake *= Math.exp(-dt * 4);
  const speedShake = me.v > 55 ? (me.v - 55) * 0.0025 : 0;
  const jitter = () => (Math.random() - 0.5) * (shake * 0.6 + speedShake);
  if (view === 'fpp') {
    // the driver's seat: right-hand drive, as in the UK
    tmp.set(-0.38, 1.22, -0.05).applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
    camPos.copy(car.group.position).add(tmp);
    camera.position.copy(camPos);
    camera.position.x += jitter();
    camera.position.y += jitter();
    look.copy(camPos).addScaledVector(fwd, 30);
    look.y -= 0.6;
    camera.lookAt(look);
  } else {
    camPos.copy(car.group.position).addScaledVector(fwd, -7.8);
    camPos.y += 2.5;
    camera.position.lerp(camPos, 1 - Math.exp(-dt * 8));
    camera.position.x += jitter();
    camera.position.y += jitter();
    look.copy(car.group.position).addScaledVector(fwd, 6);
    look.y += 1.1;
    camera.lookAt(look);
  }
  const wantFov = (view === 'fpp' ? 70 : 60) + (me.v / 75) * 18;
  if (Math.abs(camera.fov - wantFov) > 0.1) {
    camera.fov += (wantFov - camera.fov) * Math.min(1, dt * 3);
    camera.updateProjectionMatrix();
  }
}

function sound(gas) {
  if (!audio) return;
  const kmh = me.v * 3.6;
  const gear = Math.min(8, Math.floor(kmh / 34) + 1);
  const rpm = 900 + ((kmh - (gear - 1) * 34) / 34) * 3300;
  const t = audio.ctx.currentTime;
  for (const { o, mult } of audio.oscs) o.frequency.setTargetAtTime((rpm / 60) * 2 * mult, t, 0.08);
  audio.engineGain.gain.setTargetAtTime(0.03 + (gas ? 0.05 : 0.01), t, 0.1);
  audio.windGain.gain.setTargetAtTime(Math.min(0.25, (me.v / 75) ** 2 * 0.25), t, 0.2);
}

/* ───────── loop ───────── */
const dashKmh = $('#kmh');
const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.05);
  const { gas } = drive(dt);
  updateChunks(me.s);
  runTraffic(dt);
  placeScenery();
  follow(dt);
  cockpit.visible = view === 'fpp';
  carFill.visible = view === 'tpp'; // a light over the roof would glare off the dashboard from inside
  sound(gas);

  const kmh = Math.round(me.v * 3.6);
  best = Math.max(best, kmh);
  dashKmh.textContent = kmh;
  $('#km').textContent = `${(me.s / 1000).toFixed(1)} km`;
  $('#overtakes').textContent = overtakes;
  $('#best').textContent = `${best} km/h`;
  $('#bar-fill').style.width = `${Math.min(100, (kmh / 270) * 100)}%`;
  crashTimer -= dt;
  $('#crash').hidden = crashTimer <= 0;
  const gantry = gantries.find((g) => g.s - me.s > 0 && g.s - me.s < 400);
  const sign = $('#road-sign');
  sign.hidden = !gantry;
  if (gantry) {
    const n = Math.round(gantry.s / GANTRY_EVERY);
    const [top, bottom] = SIGNS[((n % SIGNS.length) + SIGNS.length) % SIGNS.length];
    sign.textContent = `${top} · ${bottom}`;
  }
  composer.render();
});

// for testing: ?debug exposes the driving state
if (new URLSearchParams(location.search).has('debug')) window.__drive = { me, traffic, held, get view() { return view; }, setView: (v) => (view = v) };
