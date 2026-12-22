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
import { createPerson } from '../robot/person.js';
import { buildCity } from './world.js';
import { route, nextTurn } from './nav.js';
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
function blocked(x, z, RADIUS = 1.6) {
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
let drawMap = function drawMapPlain() {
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
};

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

/* ───────── on foot: get out with F, walk into the pavilions, get back in with F ───────── */
const walker = { x: 0, z: 0, yaw: 0, speed: 0 };
let onFoot = false;
const person = createPerson();
person.group.visible = false;
person.group.traverse((o) => o.isMesh && (o.castShadow = true));
scene.add(person.group);
const footBtn = document.body.appendChild(Object.assign(document.createElement('button'), { id: 'foot-btn', type: 'button', hidden: true }));
const active = () => (onFoot ? walker : me); // where "you" are: the car, or you on foot
function toggleFoot() {
  if (!started || rocket.launching) return;
  if (!onFoot) {
    if (Math.abs(me.speed) > 3) return; // stop the car first
    onFoot = true;
    me.speed = 0;
    // step out of the driver's door (right-hand drive)
    walker.x = me.x - Math.cos(me.yaw) * 1.8;
    walker.z = me.z + Math.sin(me.yaw) * 1.8;
    walker.yaw = me.yaw;
    person.group.visible = true;
  } else if (Math.hypot(walker.x - me.x, walker.z - me.z) < 5) {
    onFoot = false;
    person.group.visible = false;
  }
  camSnap = true;
}
addEventListener('keydown', (e) => {
  if (e.code === 'KeyF' && !e.repeat) toggleFoot();
});
footBtn.onclick = () => {
  toggleFoot();
  footBtn.blur();
};
function walk(dt) {
  const input = ui.getInput();
  walker.yaw -= input.steer * dt * 2.4;
  const target = input.throttle * (input.boost ? 6 : 3);
  walker.speed += (target - walker.speed) * Math.min(1, dt * 8);
  const nx = walker.x + Math.sin(walker.yaw) * walker.speed * dt;
  const nz = walker.z + Math.cos(walker.yaw) * walker.speed * dt;
  if (!blocked(nx, nz, 0.45)) {
    walker.x = nx;
    walker.z = nz;
  } else if (!blocked(nx, walker.z, 0.45)) walker.x = nx;
  else if (!blocked(walker.x, nz, 0.45)) walker.z = nz;
  person.group.position.set(walker.x, 0.2, walker.z);
  person.group.rotation.y = walker.yaw;
  person.animate(dt, Math.abs(walker.speed), clockT, false);
}

/* ───────── per frame ───────── */
let bump = 0;
let clockT = 0;
function drive(dt) {
  const input = started && !rocket.launching && !onFoot ? ui.getInput() : { throttle: 0, steer: 0, boost: false, jump: false };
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
    if (Math.abs(me.speed) > 8) {
      kick(0.4);
      thud();
    }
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
    c.waited = blockedByMe ? (c.waited ?? 0) + dt : 0;
    const wait = blockedByMe && c.waited < 2.5; // after a moment they squeeze past rather than queue for ever
    c.cur += ((wait ? 0 : c.speed) - c.cur) * Math.min(1, dt * 2.5);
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
    if (Math.hypot(c.x - me.x, c.z - me.z) < 3.4 && bump <= 0 && c.waited < 2.5 && Math.abs(me.speed) > 2) {
      thud();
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
    const d = Math.hypot(z.x - active().x, z.z - active().z);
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
  ui.setGuide(target && current?.id !== target.id ? target.id : null, target ? Math.hypot(target.x - active().x, target.z - active().z) : 0);
}

const look = new THREE.Vector3();
const chase = { yaw: START.yaw }; // the camera's own heading, which trails the car's
const want = new THREE.Vector3();
function followCamera(dt) {
  car.group.position.set(me.x, me.y, me.z);
  car.group.rotation.y = me.yaw;
  for (const w of car.wheels) w.rotation.x += (me.speed / 0.34) * dt;
  if (drag === null && clockT - lastDrag > 1.5) cam.yaw *= Math.exp(-dt * 2);
  const who = active();
  // racing-game chase camera: low and close, lagging the car's heading so it swings out on corners,
  // pulling back and widening with speed
  const speedK = Math.min(1, Math.abs(me.speed) / 58);
  chase.yaw += Math.atan2(Math.sin(who.yaw - chase.yaw), Math.cos(who.yaw - chase.yaw)) * Math.min(1, dt * (onFoot ? 6 : 3.2));
  const yaw = (onFoot ? who.yaw : chase.yaw) + cam.yaw;
  const dist = onFoot ? 4.6 : cam.dist * 0.52 + speedK * 2.2;
  const lift = onFoot ? 2.2 : me.y + 1.75 + speedK * 0.3;
  want.set(who.x - Math.sin(yaw) * dist, lift, who.z - Math.cos(yaw) * dist);
  if (!onFoot && speedK > 0.65) {
    // a little road buzz at high speed
    want.x += (Math.random() - 0.5) * 0.05 * speedK;
    want.y += (Math.random() - 0.5) * 0.04 * speedK;
  }
  if (!started) {
    // before the session starts: a slow flight over the city
    const a = clockT * 0.05;
    want.set(Math.sin(a) * 260, 140, Math.cos(a) * 260);
    camera.position.lerp(want, 0.02);
    camera.lookAt(0, 0, 0);
    return;
  }
  if (camSnap) {
    chase.yaw = active().yaw;
    camera.position.copy(want);
    camSnap = false;
  } else camera.position.lerp(want, 1 - Math.exp(-dt * (onFoot ? 6 : 10)));
  if (onFoot) look.set(walker.x + Math.sin(walker.yaw) * 3, 1.6, walker.z + Math.cos(walker.yaw) * 3);
  else look.set(me.x + Math.sin(me.yaw) * 9, me.y + 1.05, me.z + Math.cos(me.yaw) * 9);
  camera.lookAt(look);
  const fov = onFoot ? 60 : 62 + Math.min(1, Math.abs(me.speed) / 58) * 24;
  if (Math.abs(camera.fov - fov) > 0.2) {
    camera.fov += (fov - camera.fov) * Math.min(1, dt * 3);
    camera.updateProjectionMatrix();
  }
}

/* ───────── sound: engine, wind, horn and knocks, made with the Web Audio API ───────── */
let audio = null;
let soundOn = true;
const soundBtn = document.body.appendChild(Object.assign(document.createElement('button'), { id: 'sound-btn', type: 'button', textContent: '🔊 sound on' }));
function startSound() {
  if (audio || !soundOn) return;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  const ctx = new AC();
  const out = ctx.createGain();
  out.gain.value = 0.55;
  out.connect(ctx.destination);
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 850;
  filter.connect(out);
  const engineGain = ctx.createGain();
  engineGain.gain.value = 0.04;
  engineGain.connect(filter);
  const oscs = [1, 0.5, 2.02].map((mult, i) => {
    const o = ctx.createOscillator();
    o.type = i === 2 ? 'triangle' : 'sawtooth';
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
  windFilter.frequency.value = 550;
  const windGain = ctx.createGain();
  windGain.gain.value = 0;
  wind.connect(windFilter).connect(windGain).connect(out);
  wind.start();
  audio = { ctx, out, oscs, engineGain, windGain, noise };
}
function engineSound() {
  if (!audio) return;
  const kmh = Math.abs(me.speed) * 3.6;
  const gear = Math.min(8, Math.floor(kmh / 30) + 1);
  const rpm = 850 + ((kmh - (gear - 1) * 30) / 30) * 3000;
  const t = audio.ctx.currentTime;
  for (const { o, mult } of audio.oscs) o.frequency.setTargetAtTime((rpm / 60) * 2 * mult, t, 0.08);
  const throttle = started ? ui.getInput().throttle : 0;
  audio.engineGain.gain.setTargetAtTime(0.025 + (throttle ? 0.045 : 0.008), t, 0.1);
  audio.windGain.gain.setTargetAtTime(Math.min(0.2, (Math.abs(me.speed) / 58) ** 2 * 0.2), t, 0.2);
}
function horn() {
  if (!audio) return;
  const t = audio.ctx.currentTime;
  for (const f of [415, 520]) {
    const o = audio.ctx.createOscillator();
    const g = audio.ctx.createGain();
    o.type = 'square';
    o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.06, t + 0.02);
    g.gain.setValueAtTime(0.06, t + 0.35);
    g.gain.linearRampToValueAtTime(0.0001, t + 0.45);
    o.connect(g).connect(audio.out);
    o.start(t);
    o.stop(t + 0.5);
  }
}
function thud() {
  if (!audio) return;
  const t = audio.ctx.currentTime;
  const src = audio.ctx.createBufferSource();
  src.buffer = audio.noise;
  const f = audio.ctx.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = 260;
  const g = audio.ctx.createGain();
  g.gain.setValueAtTime(0.5, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
  src.connect(f).connect(g).connect(audio.out);
  src.start(t, 0, 0.4);
}
addEventListener('keydown', (e) => {
  startSound();
  if (e.code === 'KeyB' && !e.repeat) horn();
});
addEventListener('pointerdown', startSound);
soundBtn.onclick = () => {
  soundOn = !soundOn;
  soundBtn.textContent = soundOn ? '🔊 sound on' : '🔇 sound off';
  if (audio) audio.out.gain.value = soundOn ? 0.55 : 0;
  else startSound();
  soundBtn.blur();
};

/* ───────── sat-nav: pick anywhere, follow the glowing route and the turn instructions ───────── */
const DESTINATIONS = [
  { id: 'auto', name: 'Next unvisited section' },
  { id: 'home', name: 'Home · my apartment', x: door.x, z: door.z },
  { id: 'station', name: 'Space station', x: station.x, z: station.z + 22 },
  { id: 'about', name: 'About' },
  ...projects.map((p, i) => ({ id: `project-${i}`, name: `Project: ${p.title}` })),
  { id: 'skills', name: 'Skills' },
  { id: 'experience', name: 'Experience' },
  { id: 'certs', name: 'Certifications' },
  { id: 'thm', name: 'TryHackMe' },
  { id: 'contact', name: 'Contact' },
];
for (const d of DESTINATIONS) {
  const z = zones.find((zz) => zz.id === d.id);
  if (z) Object.assign(d, { x: z.x, z: z.z });
}
const navBox = document.body.appendChild(document.createElement('section'));
navBox.id = 'satnav';
navBox.setAttribute('aria-label', 'Sat-nav');
navBox.innerHTML = `<div class="sn-turn"><i id="sn-icon">↑</i><div><b id="sn-dist">–</b><span id="sn-onto"></span></div></div>
  <label class="sn-to">to <select id="sn-dest">${DESTINATIONS.map((d) => `<option value="${d.id}">${d.name.replace(/</g, '&lt;')}</option>`).join('')}</select></label>
  <div class="sn-total" id="sn-total"></div>`;
const destSelect = navBox.querySelector('#sn-dest');
destSelect.onchange = () => {
  routeTimer = 0;
  destSelect.blur();
};
const routeMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#00e5ff').multiplyScalar(1.4), transparent: true, opacity: 0.6, toneMapped: false, depthWrite: false });
let routeMesh = null;
let currentRoute = null;
let routeTimer = 0;
const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.4, 1.4, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color('#00e5ff').multiplyScalar(1.6), toneMapped: false }));
arrow.geometry.rotateX(Math.PI / 2);
scene.add(arrow);
function destination() {
  const id = destSelect.value === 'auto' ? ui.nextTarget() : destSelect.value;
  const known = DESTINATIONS.find((d) => d.id === id);
  if (known) return known;
  const zone = zones.find((z) => z.id === id);
  // the secret flag (and anything else not in the list) still gets a proper name
  return zone ? { ...zone, name: id === 'ctf' ? 'Secret flag' : id } : null;
}
function drawRoute(points) {
  if (routeMesh) {
    scene.remove(routeMesh);
    routeMesh.geometry.dispose();
  }
  const pos = [];
  for (let i = 0; i < points.length - 1; i++) {
    const [ax, az] = points[i];
    const [bx, bz] = points[i + 1];
    const len = Math.hypot(bx - ax, bz - az);
    if (len < 0.1) continue;
    const nx = (-(bz - az) / len) * 0.8;
    const nz = ((bx - ax) / len) * 0.8;
    const y = 0.09;
    pos.push(ax + nx, y, az + nz, bx + nx, y, bz + nz, bx - nx, y, bz - nz, ax + nx, y, az + nz, bx - nx, y, bz - nz, ax - nx, y, az - nz);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  routeMesh = new THREE.Mesh(geo, routeMat);
  routeMesh.material.side = THREE.DoubleSide;
  scene.add(routeMesh);
}
function satnav(dt) {
  routeTimer -= dt;
  const dest = destination();
  if (!dest) {
    navBox.classList.add('done');
    $('#sn-dist').textContent = 'All sections visited';
    $('#sn-onto').textContent = 'pick a destination below';
    arrow.visible = false;
    if (routeMesh) routeMesh.visible = false;
    return;
  }
  if (routeTimer <= 0) {
    routeTimer = 0.4;
    currentRoute = route([active().x, active().z], [dest.x, dest.z]);
    drawRoute(currentRoute.points);
  }
  routeMesh.visible = true;
  const turn = nextTurn(currentRoute);
  const arrived = currentRoute.length < 16;
  const icon = arrived ? '🏁' : turn.dir === 'left' ? '↰' : turn.dir === 'right' ? '↱' : '↑';
  $('#sn-icon').textContent = icon;
  $('#sn-dist').textContent = arrived ? `You have arrived` : turn.dir === 'arrive' ? `${Math.round(turn.dist)} m to go` : `Turn ${turn.dir} in ${Math.round(turn.dist / 10) * 10} m`;
  $('#sn-onto').textContent = arrived ? dest.name : turn.onto ? `onto ${turn.onto}` : `to ${dest.name}`;
  $('#sn-total').textContent = arrived ? '' : `${dest.name} · ${(currentRoute.length / 1000).toFixed(2)} km`;
  // a floating arrow over the car, pointing along the route
  const p = currentRoute.points;
  let target = p[p.length - 1];
  for (let i = 1; i < p.length; i++) {
    if (Math.hypot(p[i][0] - active().x, p[i][1] - active().z) > 7) {
      target = p[i];
      break;
    }
  }
  arrow.visible = false; // the route on the road and the sat-nav panel guide you; an arrow got in the way of the low camera
  arrow.position.set(active().x, (onFoot ? 2.6 : me.y + 3.6) + Math.sin(clockT * 3) * 0.15, active().z);
  arrow.rotation.y = Math.atan2(target[0] - active().x, target[1] - active().z);
}
// the route on the little map too
const drawMapBase = drawMap;
drawMap = function drawMapWithRoute() {
  drawMapBase();
  if (!currentRoute) return;
  mctx.strokeStyle = '#00e5ff';
  mctx.lineWidth = 2.4;
  mctx.beginPath();
  currentRoute.points.forEach(([x, z], i) => {
    const [px, py] = toMap(x, z);
    if (i) mctx.lineTo(px, py);
    else mctx.moveTo(px, py);
  });
  mctx.stroke();
};

const clock = new THREE.Clock();
camera.position.set(0, 140, 260);
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.05);
  clockT += dt;
  drive(dt);
  if (onFoot && started) walk(dt);
  runTraffic(dt);
  if (started) checkZones();
  followCamera(dt);
  rocket.update(dt, clockT);
  city.update(clockT, car.group.position);

  nearHome = started && Math.hypot(door.x - active().x, door.z - active().z) < 12;
  nearStation = started && !rocket.launching && !onFoot && Math.hypot(station.x - me.x, station.z - me.z) < 22;
  footBtn.hidden = !started || (onFoot ? Math.hypot(walker.x - me.x, walker.z - me.z) > 5 : Math.abs(me.speed) > 3);
  footBtn.textContent = onFoot ? '🚗 Get back in the car  [F]' : '🚶 Get out and walk  [F]';
  homeBtn.hidden = !nearHome;
  launchBtn.hidden = !nearStation;
  speedoValue.textContent = Math.round(Math.abs(me.speed) * 3.6);
  engineSound();
  if (started) satnav(dt);
  if (started) drawMap();
  glitch *= Math.exp(-dt * 4);
  canvas.style.filter = glitch > 0.05 ? `hue-rotate(${glitch * 40}deg) contrast(${1 + glitch * 0.3})` : '';
  composer.render();
});

if (new URLSearchParams(location.search).has('debug')) window.__city = { me, walker, zones, traffic, obstacles, blocked, toggleFoot, camera, door, station, homeBtn, launchBtn, rocket, ui, get onFoot() { return onFoot; }, get started() { return started; } };
