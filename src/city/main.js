// The Newcastle upon Tyne world (world.html): drive Samy's 520d-style saloon round a real-looking city on the
// Tyne, through traffic, to a square for every part of the portfolio. The house at home leads into the
// Mr. Robot apartment, and the space station's rocket flies you out of Earth into Space flight.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import '../style.css';
import { initUI } from '../ui.js';
import { projects } from '../data.js';
import { makeLabel, NEON } from '../utils.js';
import { createSaloon, createTraffic } from '../drive/car.js';
import { createRocket } from '../rocket.js';
import { buildCity } from './world.js';
import { AVENUES, STREETS, BRIDGES, RIVER, ROAD_W, SQUARES, START, zoneList, inRiver } from './layout.js';

const $ = (s) => document.querySelector(s);
const phone = matchMedia('(pointer: coarse)').matches;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ───────── renderer ───────── */
const canvas = $('#scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
const pixelRatio = Math.min(devicePixelRatio, phone ? 1.25 : 1.75);
renderer.setPixelRatio(pixelRatio);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.75;
renderer.shadowMap.enabled = !phone;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, 1, 0.3, 8000);
const composer = new EffectComposer(renderer);
composer.setPixelRatio(pixelRatio);
composer.addPass(new RenderPass(scene, camera));
composer.addPass(new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.25, 0.4, 0.95));
composer.addPass(new OutputPass());
const resize = () => {
  renderer.setSize(innerWidth, innerHeight);
  composer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
};
addEventListener('resize', resize);
resize();

const city = buildCity(scene, renderer, { projects });
const obstacles = city.obstacles;

/* ───────── home: a house with a gate; its front door leads into the Mr. Robot apartment ───────── */
const home = SQUARES.home;
(function buildHome() {
  const wall = new THREE.MeshStandardMaterial({ color: '#e4e1da', roughness: 0.8 });
  const dark = new THREE.MeshStandardMaterial({ color: '#2a2e36', roughness: 0.6 });
  const glass = new THREE.MeshStandardMaterial({ color: '#7fa6c4', roughness: 0.05, metalness: 0.6 });
  const g = new THREE.Group();
  const add = (geo, mat, x, y, z) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    g.add(m);
    return m;
  };
  add(new THREE.BoxGeometry(16, 6, 11), wall, 0, 3, 0);
  add(new THREE.BoxGeometry(10, 5, 10), wall, -2.5, 8.5, -0.5);
  add(new THREE.BoxGeometry(17, 0.5, 12), dark, 0, 6.2, 0);
  add(new THREE.BoxGeometry(11, 0.5, 11), dark, -2.5, 11.2, -0.5);
  for (const x of [-5.5, -2]) add(new THREE.BoxGeometry(2.4, 2.6, 0.1), glass, x, 3.2, -5.55);
  for (const x of [-5.5, -2, 1.5]) add(new THREE.BoxGeometry(2.4, 2.4, 0.1), glass, x - 1, 8.6, -5.55);
  add(new THREE.BoxGeometry(5, 4.4, 0.1), dark, 4.5, 2.2, -5.55); // garage
  add(new THREE.BoxGeometry(1.6, 3.2, 0.1), new THREE.MeshStandardMaterial({ color: '#7a1f28' }), 1.0, 1.6, -5.55); // front door
  g.position.set(home.x, 0, home.z + 12);
  scene.add(g);
  obstacles.push({ x0: home.x - 8.5, x1: home.x + 8.5, z0: home.z + 6, z1: home.z + 18 });
  const sign = makeLabel('MY APARTMENT', { height: 1.1, color: NEON.magenta });
  sign.position.set(home.x + 1, 7.6, home.z + 5.5);
  scene.add(sign);
  const city = makeLabel('NEWCASTLE UPON TYNE · UK', { height: 1.2, color: '#ffffff' });
  city.position.set(home.x, 15, home.z + 12);
  scene.add(city);
})();
const door = new THREE.Vector3(home.x + 1, 0, home.z + 3);

/* ───────── the space station: a launch pad and its rocket ───────── */
const station = SQUARES.station;
const rocket = createRocket(scene, null, { reducedMotion, flat: station, scale: 2.4 });
obstacles.push({ x0: station.x - 9, x1: station.x + 9, z0: station.z - 9, z1: station.z + 9 });
const stationSign = makeLabel('SPACE STATION', { height: 1.6, color: NEON.cyan });
stationSign.position.set(station.x, 34, station.z);
scene.add(stationSign);

/* ───────── Samy's car ───────── */
const car = createSaloon();
scene.add(car.group);
car.group.traverse((o) => o.isMesh && (o.castShadow = true));
const me = { x: START.x, z: START.z, yaw: START.yaw, speed: 0, y: 0, vy: 0 };

/* ───────── traffic, on loops round the blocks, keeping left ───────── */
const LOOPS = [
  [[-110, -130], [110, -130], [110, -30], [-110, -30]],
  [[-110, 30], [110, 30], [110, 130], [-110, 130]],
  [[-220, -220], [220, -220], [220, -130], [-220, -130]],
  [[0, -130], [0, 130], [-110, 130], [-110, -130]],
  [[-220, 130], [220, 130], [220, 220], [-220, 220]],
  [[110, -130], [110, 130], [220, 130], [220, -130]],
];
const traffic = [];
const kinds = ['car', 'car', 'van', 'car', 'lorry', 'car', 'car', 'van', 'car', 'car', 'car', 'lorry', 'car', 'car', 'car', 'van', 'car', 'car'];
kinds.forEach((kind, i) => {
  const t = createTraffic(kind, i);
  t.group.traverse((o) => o.isMesh && (o.castShadow = true));
  scene.add(t.group);
  const loop = LOOPS[i % LOOPS.length];
  traffic.push({ ...t, loop, leg: Math.floor((i / LOOPS.length) % 4), u: Math.random(), speed: kind === 'lorry' ? 9 : 11 + Math.random() * 5, cur: 0, x: 0, z: 0 });
});
function legOf(c) {
  const a = c.loop[c.leg];
  const b = c.loop[(c.leg + 1) % c.loop.length];
  return { a, b, len: Math.hypot(b[0] - a[0], b[1] - a[1]) };
}

/* ───────── collisions: buildings, walls, trees, posts and the river ───────── */
const RADIUS = 1.6;
function blocked(x, z) {
  if (inRiver(x, z)) return true;
  for (const o of obstacles) if (x > o.x0 - RADIUS && x < o.x1 + RADIUS && z > o.z0 - RADIUS && z < o.z1 + RADIUS) return true;
  return false;
}

/* ───────── portfolio zones and the UI ───────── */
const zones = zoneList(projects.length);
let current = null;
let dismissed = null;
let started = false;
const cam = { yaw: 0, dist: 11, lift: 4.2 };
let camSnap = true;
let glitch = 0;
const ui = initUI({
  onStart(instant) {
    started = true;
    if (instant) camSnap = true;
  },
  onTeleport(id) {
    const z = zones.find((zz) => zz.id === id);
    if (!z) return;
    // arrive on the road just outside it, facing it
    const nearestRoad = (v, list) => list.reduce((best, r) => (Math.abs(r - v) < Math.abs(best - v) ? r : best));
    const alongStreet = Math.abs(nearestRoad(z.z, STREETS) - z.z) < Math.abs(nearestRoad(z.x, AVENUES) - z.x);
    me.x = alongStreet ? z.x - 18 : nearestRoad(z.x, AVENUES);
    me.z = alongStreet ? nearestRoad(z.z, STREETS) : z.z + 18;
    if (z.id.startsWith('project-')) {
      me.x = z.x - 14;
      me.z = z.z;
    }
    me.yaw = Math.atan2(z.x - me.x, z.z - me.z);
    me.speed = 0;
    dismissed = null;
    current = null;
    camSnap = true;
  },
  onReset() {
    Object.assign(me, { x: START.x, z: START.z, yaw: START.yaw, speed: 0 });
    camSnap = true;
  },
  onDismiss() {
    dismissed = current?.id ?? null;
  },
});
const kick = (a) => (glitch = reducedMotion ? 0 : Math.max(glitch, a));
(function scheduleIntrusion() {
  setTimeout(() => {
    ui.intrusion(kick);
    scheduleIntrusion();
  }, 25000 + Math.random() * 20000);
})();

/* a small map of the city in the corner; click a square to go there */
const map = $('#minimap');
const mctx = map.getContext('2d');
map.width = map.height = 180;
const toMap = (x, z) => [90 + (x / 250) * 82, 90 + (z / 250) * 82];
map.addEventListener('click', (e) => {
  const r = map.getBoundingClientRect();
  const mx = ((e.clientX - r.left) / r.width) * 180;
  const my = ((e.clientY - r.top) / r.height) * 180;
  let best = null;
  let bd = 14;
  for (const z of zones) {
    const [px, py] = toMap(z.x, z.z);
    const d = Math.hypot(px - mx, py - my);
    if (d < bd && z.id !== 'ctf') {
      bd = d;
      best = z;
    }
  }
  if (best) ui.goTo(best.id === 'welcome' ? 'about' : best.id);
});
function drawMap() {
  mctx.clearRect(0, 0, 180, 180);
  mctx.fillStyle = 'rgba(4,10,22,0.85)';
  mctx.fillRect(0, 0, 180, 180);
  const [, ry0] = toMap(0, RIVER.z0);
  const [, ry1] = toMap(0, RIVER.z1);
  mctx.fillStyle = '#1f4a66';
  mctx.fillRect(0, ry0, 180, ry1 - ry0);
  mctx.strokeStyle = 'rgba(200,210,220,0.45)';
  mctx.lineWidth = 2;
  for (const x of AVENUES) {
    const [px] = toMap(x, 0);
    mctx.beginPath();
    if (BRIDGES.includes(x)) {
      mctx.moveTo(px, toMap(0, -220)[1]);
      mctx.lineTo(px, toMap(0, 220)[1]);
    } else {
      mctx.moveTo(px, toMap(0, -220)[1]);
      mctx.lineTo(px, ry0);
      mctx.moveTo(px, ry1);
      mctx.lineTo(px, toMap(0, 220)[1]);
    }
    mctx.stroke();
  }
  for (const z of STREETS) {
    const [, py] = toMap(0, z);
    mctx.beginPath();
    mctx.moveTo(toMap(-220, 0)[0], py);
    mctx.lineTo(toMap(220, 0)[0], py);
    mctx.stroke();
  }
  mctx.font = '700 8px "JetBrains Mono", monospace';
  for (const z of zones) {
    if (z.id === 'ctf') continue;
    const [px, py] = toMap(z.x, z.z);
    mctx.fillStyle = ui.visited.has(z.id) ? '#39ff88' : z.id.startsWith('project') ? '#ff2bd6' : '#00e5ff';
    mctx.beginPath();
    mctx.arc(px, py, z.id.startsWith('project') ? 2.2 : 3.4, 0, Math.PI * 2);
    mctx.fill();
  }
  for (const [label, s] of [['HOME', home], ['STATION', station]]) {
    const [px, py] = toMap(s.x, s.z);
    mctx.fillStyle = '#ffb800';
    mctx.fillText(label, px - 12, py + 3);
  }
  const [px, py] = toMap(me.x, me.z);
  mctx.save();
  mctx.translate(px, py);
  mctx.rotate(-me.yaw + Math.PI);
  mctx.fillStyle = '#ffffff';
  mctx.beginPath();
  mctx.moveTo(0, -6);
  mctx.lineTo(4, 5);
  mctx.lineTo(-4, 5);
  mctx.closePath();
  mctx.fill();
  mctx.restore();
}

/* ───────── buttons: the apartment door and the space station ───────── */
const button = (id, text, color) => {
  const b = document.body.appendChild(Object.assign(document.createElement('button'), { id, type: 'button', hidden: true, textContent: text }));
  b.style.borderColor = color;
  return b;
};
const homeBtn = button('home-btn', '🏠 Go inside my apartment  [H]', '#ff2bd6');
const launchBtn = button('launch-btn', '🚀 Launch to space  [L]', '#00e5ff');
const fade = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'launch-fade' }));
let nearHome = false;
let nearStation = false;
const leave = (url) => {
  fade.classList.add('on');
  setTimeout(() => (location.href = url), 650);
};
homeBtn.onclick = () => nearHome && leave('./robot.html');
launchBtn.onclick = () => {
  if (!nearStation || rocket.launching) return;
  launchBtn.hidden = true;
  rocket.launch(() => leave('./space.html'));
};
addEventListener('keydown', (e) => {
  if (e.repeat) return;
  if (e.code === 'KeyH') homeBtn.onclick();
  if (e.code === 'KeyL') launchBtn.onclick();
});
const speedo = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'speedo', innerHTML: '<b>0</b><span>km/h</span><small>520d</small>' }));
const speedoValue = speedo.querySelector('b');

/* camera: drag to look around, scroll to zoom */
let drag = null;
let lastDrag = -10;
canvas.addEventListener('pointerdown', (e) => {
  drag = e.clientX;
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove', (e) => {
  if (drag === null) return;
  cam.yaw -= (e.clientX - drag) * 0.006;
  drag = e.clientX;
  lastDrag = clockT;
});
canvas.addEventListener('pointerup', () => (drag = null));
canvas.addEventListener('wheel', (e) => (cam.dist = THREE.MathUtils.clamp(cam.dist + e.deltaY * 0.01, 6, 30)), { passive: true });

/* ───────── per frame ───────── */
let bump = 0;
let clockT = 0;
function drive(dt) {
  const input = started && !rocket.launching ? ui.getInput() : { throttle: 0, steer: 0, boost: false, jump: false };
  const max = input.boost ? 58 : 33; // about 210 and 120 km/h
  if (input.throttle) {
    const opposing = Math.sign(input.throttle) !== Math.sign(me.speed) && Math.abs(me.speed) > 0.5;
    me.speed += input.throttle * (opposing ? 22 : input.boost ? 12 : 8) * dt;
  } else me.speed *= Math.exp(-0.9 * dt);
  me.speed = THREE.MathUtils.clamp(me.speed, -10, max);
  if (me.speed > max) me.speed -= 20 * dt;
  const grip = Math.min(1, Math.abs(me.speed) / 4);
  me.yaw -= input.steer * dt * 1.7 * grip * Math.sign(me.speed || 1) * (1 - Math.min(0.5, Math.abs(me.speed) / 120));
  const nx = me.x + Math.sin(me.yaw) * me.speed * dt;
  const nz = me.z + Math.cos(me.yaw) * me.speed * dt;
  if (!blocked(nx, nz)) {
    me.x = nx;
    me.z = nz;
  } else if (!blocked(nx, me.z)) {
    me.x = nx;
    me.speed *= 0.92;
  } else if (!blocked(me.x, nz)) {
    me.z = nz;
    me.speed *= 0.92;
  } else {
    if (Math.abs(me.speed) > 8) kick(0.4);
    me.speed *= -0.25;
  }
  // a little hop with Space
  if (input.jump && me.y <= 0.01) me.vy = 6;
  me.vy -= 22 * dt;
  me.y = Math.max(0, me.y + me.vy * dt);
  car.setBraking(input.throttle < 0 && me.speed > 0);
}

function runTraffic(dt) {
  for (const c of traffic) {
    let { a, b, len } = legOf(c);
    // wait behind Samy's car rather than drive through it
    const dx = (b[0] - a[0]) / len;
    const dz = (b[1] - a[1]) / len;
    const aheadX = c.x + dx * 7;
    const aheadZ = c.z + dz * 7;
    const blockedByMe = Math.hypot(aheadX - me.x, aheadZ - me.z) < 4.5;
    c.cur += ((blockedByMe ? 0 : c.speed) - c.cur) * Math.min(1, dt * 2.5);
    c.u += (c.cur * dt) / len;
    while (c.u >= 1) {
      c.u -= 1;
      c.leg = (c.leg + 1) % c.loop.length;
      ({ a, b, len } = legOf(c));
    }
    const ux = (b[0] - a[0]) / len;
    const uz = (b[1] - a[1]) / len;
    // keep left: offset to the left of the direction of travel
    const lx = uz;
    const lz = -ux;
    c.x = a[0] + (b[0] - a[0]) * c.u - lx * 3;
    c.z = a[1] + (b[1] - a[1]) * c.u - lz * 3;
    c.group.position.set(c.x, 0, c.z);
    c.group.rotation.y = Math.atan2(ux, uz);
    if (Math.hypot(c.x - me.x, c.z - me.z) < 3.4 && bump <= 0) {
      me.speed *= 0.25;
      bump = 0.8;
      kick(0.5);
    }
  }
  bump -= dt;
}

function checkZones() {
  let best = null;
  let bd = Infinity;
  for (const z of zones) {
    const d = Math.hypot(z.x - me.x, z.z - me.z);
    if (d < z.r && d < bd) {
      best = z;
      bd = d;
    }
  }
  if ((best?.id ?? null) !== (current?.id ?? null)) {
    current = best;
    ui.setCurrent(best?.id ?? null);
    if (best) {
      if (dismissed !== best.id) ui.show(best.id);
    } else {
      ui.hide();
      dismissed = null;
    }
  }
  const next = ui.nextTarget();
  const target = next && zones.find((z) => z.id === next);
  ui.setGuide(target && current?.id !== target.id ? target.id : null, target ? Math.hypot(target.x - me.x, target.z - me.z) : 0);
}

const look = new THREE.Vector3();
const want = new THREE.Vector3();
function followCamera(dt) {
  car.group.position.set(me.x, me.y, me.z);
  car.group.rotation.y = me.yaw;
  for (const w of car.wheels) w.rotation.x += (me.speed / 0.34) * dt;
  if (drag === null && clockT - lastDrag > 1.5) cam.yaw *= Math.exp(-dt * 2);
  const yaw = me.yaw + cam.yaw;
  want.set(me.x - Math.sin(yaw) * cam.dist, me.y + cam.lift + cam.dist * 0.12, me.z - Math.cos(yaw) * cam.dist);
  if (!started) {
    // before the session starts: a slow flight over the city
    const a = clockT * 0.05;
    want.set(Math.sin(a) * 260, 140, Math.cos(a) * 260);
    camera.position.lerp(want, 0.02);
    camera.lookAt(0, 0, 0);
    return;
  }
  if (camSnap) {
    camera.position.copy(want);
    camSnap = false;
  } else camera.position.lerp(want, 1 - Math.exp(-dt * 6));
  look.set(me.x + Math.sin(me.yaw) * 6, me.y + 1.6, me.z + Math.cos(me.yaw) * 6);
  camera.lookAt(look);
  const fov = 60 + (Math.abs(me.speed) / 58) * 14;
  if (Math.abs(camera.fov - fov) > 0.2) {
    camera.fov += (fov - camera.fov) * Math.min(1, dt * 3);
    camera.updateProjectionMatrix();
  }
}

const clock = new THREE.Clock();
camera.position.set(0, 140, 260);
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.05);
  clockT += dt;
  drive(dt);
  runTraffic(dt);
  if (started) checkZones();
  followCamera(dt);
  rocket.update(dt, clockT);
  city.update(clockT, car.group.position);

  nearHome = started && Math.hypot(door.x - me.x, door.z - me.z) < 12;
  nearStation = started && !rocket.launching && Math.hypot(station.x - me.x, station.z - me.z) < 22;
  homeBtn.hidden = !nearHome;
  launchBtn.hidden = !nearStation;
  speedoValue.textContent = Math.round(Math.abs(me.speed) * 3.6);
  if (started) drawMap();
  glitch *= Math.exp(-dt * 4);
  canvas.style.filter = glitch > 0.05 ? `hue-rotate(${glitch * 40}deg) contrast(${1 + glitch * 0.3})` : '';
  composer.render();
});

if (new URLSearchParams(location.search).has('debug')) window.__city = { me, zones, traffic, obstacles, blocked, get started() { return started; } };
