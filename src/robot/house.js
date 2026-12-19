// The house itself: rooms, walls, doorways and furniture. x runs left/right, z back (-) to front (+).
import * as THREE from 'three';
import { makeLabel } from '../utils.js';
import { profile, skills, projects } from '../data.js';
import {
  RED, DARK_METAL, block, flat, basic, solid, glow, canvasTexture, brickMaps, wetStreet,
  signTexture, arcadeSignTexture, maskTexture, posterTexture, terminal, hacker,
} from './art.js';
import { buildBedroom, buildCity } from './bedroom.js';
import { buildNightCity } from './nightcity.js';
import { blinkSets, compact } from './compact.js';

export const HEIGHT = 4.4;
export const ROOF = { id: 'sky', name: 'Rooftop', x: [-8, 8], z: [-5.9, 5.9], y: 4.8, color: '#ff8a3d', open: true };
export const LIFT = { x: -6.7, z: -4.5 };

export const ROOMS = [
  { id: 'den', name: 'The den', x: [-8, 8], z: [-6, 6], color: '#ff5a67' },
  { id: 'servers', name: 'Server room', x: [-20, -8], z: [-6, 6], color: '#39ff88' },
  { id: 'arcade', name: 'Arcade', x: [8, 20], z: [-6, 6], color: '#ffb800' },
  { id: 'office', name: 'E Corp office', x: [-12, 0], z: [-17, -6], color: '#6db3ff' },
  { id: 'trophy', name: 'Trophy room', x: [0, 12], z: [-17, -6], color: '#ff2bd6' },
  { id: 'secret', name: '???', x: [2, 10], z: [-24, -17], color: '#ffffff' },
  { id: 'bedroom', name: 'Bedroom', x: [12, 20], z: [-17, -6], color: '#b05cff' },
  { id: 'roof', name: 'Balcony', x: [12, 20], z: [-27, -17], color: '#00e5ff', open: true },
];

export const roomAt = (x, z) => ROOMS.find((r) => x >= r.x[0] && x <= r.x[1] && z >= r.z[0] && z <= r.z[1]) ?? null;

/** helpful points for walking routes: both sides of every doorway and the open middles */
export const WAYPOINTS = [
  [0, 7.4], [0, 4.6], [0, -1], [-3, 0.6], [3, 0.6],
  [-6.6, 0], [-9.6, 0], [6.6, 0], [9.6, 0],
  [-4.6, -4.6], [-4.6, -7.6], [4.6, -4.6], [4.6, -7.6],
  [6, -15.6], [6, -18.6],
  [10.4, -14.9], [13.6, -14.9], [16, -15.4], [16, -18.8], [16.6, -12], [14.2, -21.4],
  [-11.5, -3], [-11.5, 3], [11.5, 0], [-10, -8.6], [-2, -8.6], [-2, -15], [2.5, -9], [9.6, -9], [9.6, -15],
];

/* one point light per row is moved to the room you are in, so many rooms stay cheap to draw */
export const ROOM_LIGHTS = {
  sky: [['#ff8a3d', 16, 6, 8, 4], ['#2fd6e0', 18, -6, 7.5, -3], ['#8fa4ff', 9, 0, 9, -5]],
  street: [['#ff2b3d', 14, 0, 5, 8.6], ['#ffd2a0', 40, 9.4, 3.9, 9.2], ['#8fa4ff', 6, -9, 4, 10]],
  den: [['#ffd2a0', 18, 0, 3.8, 1.6], ['#ff2b3d', 10, 0, 3.0, -4.4], ['#7f9bff', 7, -5, 3, 2]],
  servers: [['#39ff88', 16, -16, 3.6, -2], ['#4aa8ff', 14, -12, 3.8, 2], ['#39ff88', 8, -14, 2.2, 0]],
  arcade: [['#ffb800', 16, 11, 3.6, 0], ['#ff2bd6', 16, 17, 3.6, 1], ['#00f0ff', 10, 14, 3.4, -3]],
  office: [['#e8f1ff', 22, -9, 4.0, -11.5], ['#e8f1ff', 22, -3, 4.0, -11.5], ['#6db3ff', 8, -6, 3, -15.5]],
  trophy: [['#ffd9a0', 22, 6, 4.0, -11.5], ['#ff2bd6', 10, 2.5, 3, -15], ['#ffd9a0', 12, 10.2, 3, -11.5]],
  secret: [['#ff2b3d', 14, 6, 3.6, -20], ['#ff2b3d', 8, 6, 2, -23], ['#ffffff', 3, 4, 3, -19]],
  bedroom: [['#b05cff', 15, 15, 3.6, -11], ['#ff2bd6', 9, 19, 1.6, -9.6], ['#00e5ff', 8, 14, 2.4, -15]],
  roof: [['#00e5ff', 9, 13.5, 2.6, -24], ['#ff2bd6', 9, 18.8, 2.6, -21], ['#8fa4ff', 7, 16, 4.5, -25]],
};

/* ───────── surfaces ───────── */
const tiled = (draw, tileW, tileH, glowAmount = 0.035, roughness = 0.88) => {
  const base = canvasTexture(256, 256, draw);
  return (length, height = HEIGHT) => {
    const map = base.clone();
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(length / tileW, height / tileH);
    map.needsUpdate = true;
    return new THREE.MeshStandardMaterial({ map, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: glowAmount, roughness });
  };
};
const brickStyle = (length, height = HEIGHT) => {
  const { map, bump } = brickMaps(length / 4, height / 2);
  return new THREE.MeshStandardMaterial({ map, bumpMap: bump, bumpScale: 2.4, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.04, roughness: 0.92 });
};
const panels = (fill, edge, stripe) =>
  tiled((ctx, w, h) => {
    ctx.fillStyle = fill;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = edge;
    ctx.lineWidth = 4;
    ctx.strokeRect(6, 6, w - 12, h - 12);
    ctx.fillStyle = stripe;
    ctx.fillRect(0, h - 40, w, 5);
  }, 2.2, HEIGHT);
const planks = (r, g, b) =>
  tiled((ctx, w, h) => {
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = `rgb(${r + ((i * 7) % 14)}, ${g + ((i * 5) % 9)}, ${b})`;
      ctx.fillRect(i * 32, 0, 31, h);
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(i * 32, (i * 97) % h, 31, 3);
    }
  }, 4, 4, 0.025, 0.55);
const tiles = (a, b, line) =>
  tiled((ctx, w, h) => {
    for (let y = 0; y < 4; y++) {
      for (let x = 0; x < 4; x++) {
        ctx.fillStyle = (x + y) % 2 ? a : b;
        ctx.fillRect(x * 64, y * 64, 64, 64);
        ctx.strokeStyle = line;
        ctx.strokeRect(x * 64 + 1, y * 64 + 1, 62, 62);
      }
    }
  }, 4, 4, 0.04, 0.35);

const picture = (w, h, draw) => basic(canvasTexture(w, h, draw));
const textPanel = (title, sub, bg, fg) =>
  picture(512, 160, (ctx, w, h) => {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    ctx.textAlign = 'center';
    ctx.fillStyle = fg;
    let size = 70;
    do ctx.font = `700 ${(size -= 4)}px "Space Grotesk", sans-serif`;
    while (ctx.measureText(title).width > w - 30 && size > 24);
    ctx.fillText(title, w / 2, sub ? 82 : 104);
    if (sub) {
      ctx.font = '600 24px "JetBrains Mono", monospace';
      ctx.fillText(sub, w / 2, 128);
    }
  });

export function buildHouse(scene, { reducedMotion }) {
  const solids = []; // [x1, x2, z1, z2] you cannot walk through
  const updaters = [];
  const add = (...o) => scene.add(...o);
  const blockWalk = (x, z, w, d) => solids.push([x - w / 2, x + w / 2, z - d / 2, z + d / 2]);
  const round = (r, h, material, x, y, z, sides = 16) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, sides), material);
    m.position.set(x, y, z);
    return m;
  };
  const label = (text, x, y, z, color, height = 0.32) => {
    const s = makeLabel(text, { height, color });
    s.position.set(x, y, z);
    add(s);
    return s;
  };

  const brick = brickStyle;
  const serverWall = panels('#0d1a1c', '#1f4a44', '#39ff88');
  const arcadeWall = panels('#1b0f2b', '#3d2266', '#ff2bd6');
  const officeWall = panels('#1a2130', '#2b3650', '#2f6bd1');
  const trophyWall = planks(40, 22, 15);

  /* ── walls ── */
  const DOOR_H = 2.9;
  const SILL = 0.65;
  const WINDOW_TOP = 3.45;
  const glass = new THREE.MeshStandardMaterial({ color: '#7fb8d8', transparent: true, opacity: 0.09, roughness: 0.05, metalness: 0.9, depthWrite: false });
  /** a pane you can see the city through, with slim mullions and a light strip on the sill */
  function glaze(axis, at, a, b, color) {
    const span = b - a;
    const mid = (a + b) / 2;
    const place = (length, h, depth, material, along, y) =>
      add(block(axis === 'x' ? length : depth, h, axis === 'x' ? depth : length, material, axis === 'x' ? along : at, y, axis === 'x' ? at : along));
    place(span, WINDOW_TOP - SILL, 0.03, glass, mid, (SILL + WINDOW_TOP) / 2);
    for (let x = a; x <= b + 0.01; x += span / Math.max(1, Math.round(span / 1.6))) place(0.06, WINDOW_TOP - SILL, 0.34, DARK_METAL, x, (SILL + WINDOW_TOP) / 2);
    place(span, 0.06, 0.36, glow(color, 1.1), mid, SILL);
    place(span, 0.08, 0.34, DARK_METAL, mid, WINDOW_TOP);
    blockWalk(axis === 'x' ? mid : at, axis === 'x' ? at : mid, axis === 'x' ? span : 0.3, axis === 'x' ? 0.3 : span);
  }
  /** a wall along 'x' or 'z' at position `at`; `low` is the side facing -, `high` the side facing + */
  function wall(axis, at, from, to, low, high, gaps = []) {
    const piece = (a, b, bottom, height, walkable) => {
      const length = b - a;
      if (length <= 0.01) return;
      const lo = low(length, height);
      const hi = high(length, height);
      const mid = (a + b) / 2;
      const w = axis === 'x' ? length : 0.3;
      const d = axis === 'x' ? 0.3 : length;
      const x = axis === 'x' ? mid : at;
      const z = axis === 'x' ? at : mid;
      const slab = block(w, height, d, [hi, lo], x, bottom + height / 2, z);
      // one patch for the side facing -, everything else in the other material
      slab.geometry.clearGroups();
      const groups = axis === 'x' ? [[0, 30, 0], [30, 6, 1]] : [[0, 6, 0], [6, 6, 1], [12, 24, 0]];
      for (const [start, count, material] of groups) slab.geometry.addGroup(start, count, material);
      add(slab);
      if (!walkable) blockWalk(x, z, w, d);
    };
    let cursor = from;
    for (const [a, b, color = RED, kind] of gaps) {
      piece(cursor, a, 0, HEIGHT, false);
      if (kind === 'window') {
        piece(a, b, 0, SILL, false);
        piece(a, b, WINDOW_TOP, HEIGHT - WINDOW_TOP, true);
        glaze(axis, at, a, b, color);
        cursor = b;
        continue;
      }
      piece(a, b, DOOR_H, HEIGHT - DOOR_H, true);
      const frame = glow(color, 1.6);
      for (const end of [a, b]) add(block(axis === 'x' ? 0.08 : 0.38, DOOR_H, axis === 'x' ? 0.38 : 0.08, frame, axis === 'x' ? end : at, DOOR_H / 2, axis === 'x' ? at : end));
      add(block(axis === 'x' ? b - a : 0.38, 0.08, axis === 'x' ? 0.38 : b - a, frame, axis === 'x' ? (a + b) / 2 : at, DOOR_H, axis === 'x' ? at : (a + b) / 2));
      cursor = b;
    }
    piece(cursor, to, 0, HEIGHT, false);
  }

  // front and back of the middle row
  const AMBER_W = '#ff8a3d';
  const TEAL_W = '#2fd6e0';
  wall('x', 6, -20, -8, serverWall, brick, [[-18, -10, TEAL_W, 'window']]);
  wall('x', 6, -8, 8, brick, brick, [[-7.2, -2.4, AMBER_W, 'window'], [-1.6, 1.6]]);
  wall('x', 6, 8, 20, arcadeWall, brick, [[10, 18, AMBER_W, 'window']]);
  wall('x', -6, -20, -12, brick, serverWall);
  wall('x', -6, -12, -8, officeWall, serverWall);
  wall('x', -6, -8, 0, officeWall, brick, [[-5.8, -3.4, '#6db3ff']]);
  wall('x', -6, 0, 8, trophyWall, brick, [[3.4, 5.8, '#ff2bd6']]);
  wall('x', -6, 8, 12, trophyWall, arcadeWall);
  const bedWall = panels('#14101f', '#2a2145', '#b05cff');
  wall('x', -6, 12, 20, bedWall, arcadeWall);
  wall('z', 20, -17, -6, bedWall, brick);
  wall('x', -17, 12, 20, brick, bedWall, [[12.4, 14.7, '#ff8a3d', 'window'], [15, 17, '#00e5ff'], [17.3, 19.6, '#ff8a3d', 'window']]);
  // sides and dividers
  wall('z', -20, -6, 6, brick, serverWall, [[3.4, 5.6, TEAL_W, 'window']]);
  wall('z', -8, -6, 6, serverWall, brick, [[-1.4, 1.4, '#39ff88']]);
  wall('z', 8, -6, 6, brick, arcadeWall, [[-1.4, 1.4, '#ffb800']]);
  wall('z', 20, -6, 6, arcadeWall, brick, [[1.6, 5.4, AMBER_W, 'window']]);
  wall('z', -12, -17, -6, brick, officeWall);
  wall('z', 0, -17, -6, officeWall, trophyWall);
  wall('z', 12, -17, -6, trophyWall, bedWall, [[-16, -13.8, '#b05cff']]);
  wall('x', -17, -12, 0, brick, officeWall, [[-11.4, -0.6, TEAL_W, 'window']]);
  wall('x', -17, 0, 12, brick, trophyWall, [[5, 7, '#7a1f28']]); // the dim, easy-to-miss door
  wall('z', 2, -24, -17, brick, brick);
  wall('z', 10, -24, -17, brick, brick);
  wall('x', -24, 2, 10, brick, brick);

  /* ── floors and ceilings ── */
  const floors = {
    den: planks(34, 22, 16), servers: tiles('#101a1b', '#0c1415', '#1f4a44'), arcade: tiles('#1a0f2a', '#07050d', '#ff2bd6'),
    office: tiles('#181d27', '#202634', '#2f3a52'), trophy: planks(44, 24, 14), secret: tiles('#22070a', '#150406', '#4a1015'),
    bedroom: planks(26, 18, 30), roof: tiles('#101218', '#0b0d12', '#1b2030'),
  };
  for (const room of ROOMS) {
    const w = room.x[1] - room.x[0];
    const d = room.z[1] - room.z[0];
    const cx = (room.x[0] + room.x[1]) / 2;
    const cz = (room.z[0] + room.z[1]) / 2;
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(w, d), floors[room.id](w, d));
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(cx, 0, cz);
    const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(w, d), solid('#060508', 0.08));
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.set(cx, HEIGHT, cz);
    add(floor);
    if (room.open) continue; // the roof is under the sky
    add(ceiling);
    for (const dx of [-w / 4, w / 4]) add(block(1.4, 0.05, 0.25, glow(room.color, 1.1), cx + dx, HEIGHT - 0.04, cz));
  }
  // names over the doorways, readable from the den side
  label('SERVER ROOM', -7.5, 3.35, 0, '#39ff88');
  label('ARCADE', 7.5, 3.35, 0, '#ffb800');
  label('E CORP OFFICE', -4.6, 3.35, -5.6, '#6db3ff');
  label('TROPHY ROOM', 4.6, 3.35, -5.6, '#ff2bd6');
  label('?', 6, 3.3, -16.6, '#7a1f28', 0.4);
  label('BEDROOM', 11.4, 3.35, -14.9, '#b05cff');
  label('BALCONY', 16, 3.35, -16.5, '#00e5ff', 0.28);

  /* ───────── outside ───────── */
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), wetStreet());
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.03;
  add(ground);
  const stars = [];
  for (let i = 0; i < 420; i++) {
    const a = i * 2.399;
    const r = 46 + ((i * 17) % 30);
    stars.push(Math.cos(a) * r, 8 + ((i * 29) % 34), Math.sin(a) * r);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(stars, 3));
  add(new THREE.Points(starGeo, new THREE.PointsMaterial({ color: '#cfd8ff', size: 0.18, fog: false })));
  const moon = new THREE.Mesh(new THREE.SphereGeometry(1.6, 20, 14), new THREE.MeshBasicMaterial({ color: '#dfe6ff', fog: false }));
  moon.position.set(-26, 22, -22);
  add(moon);
  for (const x of [-14, 14]) add(block(12.3, 0.2, 12.6, solid('#14181f', 0.15), x, HEIGHT + 0.1, 0));
  add(block(0.16, 4.2, 0.16, DARK_METAL, 10.5, 2.1, 9), block(1.0, 0.12, 0.2, DARK_METAL, 10.1, 4.2, 9));
  const lampHead = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 8), glow('#ffd9a0', 2.4));
  lampHead.position.set(9.7, 4.05, 9);
  add(lampHead);
  blockWalk(10.5, 9, 0.3, 0.3);

  const signOn = signTexture(true);
  const signOff = signTexture(false);
  const signMat = basic(signOn, { transparent: true });
  add(block(7.5, 2.0, 0.2, DARK_METAL, 0, HEIGHT + 1.5, 6.45), flat(7.2, 1.8, signMat, 0, HEIGHT + 1.5, 6.56), flat(5.0, 1.25, signMat, 0, 3.25, -5.83));
  updaters.push((t) => {
    signMat.map = Math.sin(t * 4) > 0 ? signOn : signOff;
    signMat.opacity = !reducedMotion && Math.sin(t * 31) > 0.985 ? 0.45 : 1;
  });

  /* ───────── the den ───────── */
  const wood = solid('#33201a', 0.15);
  add(block(4.4, 0.12, 1.1, wood, 0, 0.9, -5.1));
  for (const s of [-1, 1]) add(block(0.14, 0.9, 1.0, DARK_METAL, s * 2.05, 0.45, -5.1));
  add(block(0.95, 0.05, 0.32, solid('#0c0d10', 0.1), 0, 0.99, -4.75), block(0.14, 0.06, 0.2, solid('#101114', 0.1), 0.75, 0.99, -4.72));
  blockWalk(0, -5.0, 4.5, 1.6);
  const ceramic = new THREE.MeshStandardMaterial({ color: '#d9d4c7', roughness: 0.35 });
  const can = new THREE.MeshStandardMaterial({ color: '#b5222f', roughness: 0.25, metalness: 0.8 });
  add(round(0.09, 0.2, ceramic, -1.0, 1.06, -4.72));
  for (const [x, z] of [[1.55, -4.85], [1.72, -4.7], [-1.7, -4.68]]) add(round(0.065, 0.24, can, x, 1.08, z));
  const screens = [
    terminal(['# hello, friend.', '$ whoami', 'elliot', '$ nmap -sV target', '22/tcp open ssh', '80/tcp open http', '$ ssh admin@target', 'password: ********', '# control is an', '# illusion'], 0),
    terminal(['$ ./fsociety.sh', '[*] loading ...', '[*] encrypting ...', '[+] 37% done', '[+] 64% done', '[+] 99% done', '# goodbye, friend.', '$ history -c'], 3),
    terminal(['# blue team view', '[!] rule 100102', '[!] DCSync seen', '[!] rule 100140', '[!] new domain admin', '$ isolate host', 'host isolated', 'logs preserved'], 5),
  ];
  screens.forEach((screen, i) => {
    const s = i - 1;
    const monitor = new THREE.Group();
    monitor.add(block(1.34, 0.9, 0.08, DARK_METAL, 0, 0, 0), flat(1.24, 0.8, screen.material, 0, 0, 0.045));
    monitor.position.set(s * 1.42, 1.7, -5.35 + Math.abs(s) * 0.2);
    monitor.rotation.y = -s * 0.34;
    add(monitor, block(0.12, 0.3, 0.12, DARK_METAL, s * 1.42, 1.1, -5.42 + Math.abs(s) * 0.2));
    updaters.push((t) => screen.update(t));
  });
  const elliot = hacker();
  elliot.scale.setScalar(1.15);
  elliot.position.set(0, 0, -3.9);
  add(elliot);
  blockWalk(0, -3.8, 1.0, 0.9);
  const couch = solid('#511d27', 0.18);
  add(block(3.0, 0.45, 1.1, couch, -3.9, 0.35, 5.0), block(3.0, 0.8, 0.3, couch, -3.9, 0.85, 5.5));
  for (const s of [-1, 1]) add(block(0.3, 0.7, 1.1, couch, -3.9 + s * 1.6, 0.5, 5.0));
  blockWalk(-3.9, 5.1, 3.5, 1.4);
  add(block(1.6, 0.1, 0.9, wood, -3.9, 0.55, 3.2), block(0.12, 0.55, 0.12, DARK_METAL, -3.9, 0.27, 3.2));
  for (let i = 0; i < 3; i++) {
    const pizza = block(0.6, 0.07, 0.6, solid('#8a6a45', 0.1), -4.1, 0.64 + i * 0.075, 3.2);
    pizza.rotation.y = i * 0.3;
    add(pizza);
  }
  blockWalk(-3.9, 3.2, 1.7, 1.0);
  const mask = flat(1.5, 1.9, basic(maskTexture()), 3.3, 2.3, 5.83);
  const poster = flat(1.5, 1.9, basic(posterTexture()), 5.4, 2.3, 5.83);
  mask.rotation.y = poster.rotation.y = Math.PI;
  add(mask, poster);
  for (const points of [[[-1.8, -4.9], [-3.5, -2.4], [-6, -1.8], [-7.7, -1.8]], [[1.6, -4.8], [2.6, -2.4], [5, -1.8], [7.7, -1.8]]]) {
    const curve = new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, 0.03, z)));
    add(new THREE.Mesh(new THREE.TubeGeometry(curve, 40, 0.03, 6), solid('#05070a')));
  }

  /* ───────── server room ───────── */
  const leds = [];
  const ledGeo = new THREE.BoxGeometry(0.03, 0.06, 0.1);
  const green = glow('#39ff88', 2.2);
  const red = glow(RED, 2.2);
  const racks = [];
  const rack = (x, z, turn) => {
    const g = new THREE.Group();
    racks.push(g);
    g.add(block(0.9, 2.8, 1.1, DARK_METAL, 0, 1.4, 0));
    for (let row = 0; row < 10; row++) {
      g.add(block(0.02, 0.02, 1.0, solid('#2a2f3d', 0.3), 0.46, 0.3 + row * 0.25, 0));
      for (let col = 0; col < 4; col++) {
        const led = new THREE.Mesh(ledGeo, (row + col) % 6 ? green : red);
        led.position.set(0.47, 0.42 + row * 0.25, -0.36 + col * 0.23);
        leds.push(led);
        g.add(led);
      }
    }
    g.position.set(x, 0, z);
    g.rotation.y = turn;
    add(g);
  };
  for (let i = 0; i < 6; i++) rack(-19.3, -4.4 + i * 1.5, 0);
  blockWalk(-19.3, -0.65, 1.0, 8.8);
  const blinking = blinkSets(scene, leds);
  for (const rackGroup of new Set(racks)) compact(rackGroup);
  updaters.push((t) => blinking.forEach((set, i) => (set.visible = reducedMotion || Math.sin(t * 5 + i * 2.3) > -0.5)));
  const alerts = terminal(['# WAZUH  live alerts', '[!] 100102 DCSync', 'agent kingslanding', '[!] 100103 AS-REP', '$ tail alerts.json', '[!] 100140 admin add', 'rule fired: level 14', 'response: isolate'], 0);
  add(block(5.2, 2.6, 0.1, DARK_METAL, -14.5, 2.2, -5.78), flat(5.0, 2.4, alerts.material, -14.5, 2.2, -5.72));
  updaters.push((t) => alerts.update(t));
  // hologram: a slowly turning network with your skill groups orbiting it
  const holo = new THREE.Group();
  holo.position.set(-14, 2.1, 0);
  const wire = new THREE.LineBasicMaterial({ color: new THREE.Color('#39ff88').multiplyScalar(1.6), toneMapped: false, transparent: true, opacity: 0.8 });
  holo.add(new THREE.LineSegments(new THREE.WireframeGeometry(new THREE.IcosahedronGeometry(0.85, 1)), wire));
  const nodes = new THREE.IcosahedronGeometry(0.85, 1).attributes.position;
  const dot = new THREE.SphereGeometry(0.045, 8, 6);
  for (let i = 0; i < nodes.count; i += 4) {
    const node = new THREE.Mesh(dot, glow('#b6ffd8', 2.2));
    node.position.fromBufferAttribute(nodes, i);
    holo.add(node);
  }
  const orbit = new THREE.Group();
  orbit.position.copy(holo.position);
  skills.forEach((s, i) => {
    const a = (i / skills.length) * Math.PI * 2;
    const tag = makeLabel(s.category, { height: 0.24, color: s.color });
    tag.position.set(Math.cos(a) * 1.75, Math.sin(i * 1.7) * 0.55, Math.sin(a) * 1.75);
    orbit.add(tag);
  });
  add(holo, orbit, round(0.8, 0.5, DARK_METAL, -14, 0.25, 0), round(0.62, 0.04, glow('#39ff88', 1.6), -14, 0.52, 0));
  blockWalk(-14, 0, 1.6, 1.6);
  updaters.push((t) => {
    if (reducedMotion) return;
    holo.rotation.y = t * 0.35;
    orbit.rotation.y = -t * 0.22;
  });

  /* ───────── arcade: one cabinet per project ───────── */
  const cabinets = projects.map((p, i) => {
    const x = projects.length === 1 ? 14 : 10 + (i * 8.6) / (projects.length - 1);
    const screen = terminal(['', '  PRESS START', '', '  ▲ ▲ ▲ ▲ ▲', '   ▲ ▲ ▲ ▲', '', '      ▄█▄', `  PLAYER ${i + 1}`], 0);
    add(block(1.15, 2.3, 0.9, solid(p.color, 0.14), x, 1.15, -5.35), block(1.17, 0.95, 0.74, DARK_METAL, x, 1.45, -5.27));
    add(flat(0.9, 0.68, screen.material, x, 1.48, -4.885), block(1.15, 0.1, 0.38, solid(p.color, 0.5), x, 0.98, -4.72));
    add(flat(1.1, 0.34, textPanel(p.title.split(':')[0], '', '#0a0710', p.color), x, 2.12, -4.89));
    add(round(0.035, 0.16, DARK_METAL, x - 0.25, 1.1, -4.68), block(0.1, 0.1, 0.1, glow(RED, 1.6), x - 0.25, 1.21, -4.68));
    for (const dx of [0.12, 0.34]) add(round(0.06, 0.05, glow(dx > 0.2 ? '#ffb800' : '#00f0ff', 1.4), x + dx, 1.05, -4.68));
    return { x, project: p };
  });
  blockWalk(14.3, -5.3, 10.2, 1.1);
  const arcadeSign = flat(5.2, 1.36, basic(arcadeSignTexture()), 19.82, 3.1, 0);
  arcadeSign.rotation.y = -Math.PI / 2;
  add(arcadeSign);
  const disco = new THREE.Mesh(new THREE.IcosahedronGeometry(0.45, 2), new THREE.MeshStandardMaterial({ color: '#e8ecff', metalness: 1, roughness: 0.12, flatShading: true, emissive: '#444a66' }));
  disco.position.set(14, 3.65, 1);
  disco.userData.dynamic = true;
  add(disco, block(0.03, 0.4, 0.03, DARK_METAL, 14, 4.2, 1));
  updaters.push((t) => (disco.rotation.y = reducedMotion ? 0 : t * 0.8));
  // air-hockey table
  add(block(1.6, 0.14, 2.8, solid('#e8ecff', 0.2), 16.5, 0.86, 2.4), block(1.4, 0.02, 0.05, glow(RED, 1.6), 16.5, 0.94, 2.4));
  for (const [x, z] of [[15.85, 1.2], [17.15, 1.2], [15.85, 3.6], [17.15, 3.6]]) add(block(0.14, 0.82, 0.14, DARK_METAL, x, 0.41, z));
  blockWalk(16.5, 2.4, 1.7, 2.9);

  /* ───────── E Corp office ───────── */
  add(block(4.6, 0.12, 2.0, solid('#2d1d12', 0.2), -6, 0.9, -11.5));
  for (const x of [-7.8, -4.2]) add(block(0.3, 0.88, 1.2, DARK_METAL, x, 0.44, -11.5));
  const leather = solid('#16181e', 0.2);
  for (const x of [-7.5, -6, -4.5]) {
    for (const s of [-1, 1]) {
      add(block(0.7, 0.1, 0.65, leather, x, 0.55, -11.5 + s * 1.45), block(0.7, 0.9, 0.1, leather, x, 1.05, -11.5 + s * 1.78));
      add(round(0.05, 0.5, DARK_METAL, x, 0.27, -11.5 + s * 1.45));
    }
    add(block(0.55, 0.03, 0.38, DARK_METAL, x, 0.98, -11.5), block(0.55, 0.36, 0.03, glow('#6db3ff', 0.6), x, 1.17, -11.68));
  }
  blockWalk(-6, -11.5, 4.9, 4.0);
  add(flat(2.7, 0.84, textPanel('E CORP', 'together we can change the world', '#9aa6bd', '#0c2147'), -6, 3.93, -16.83));
  const plant = (x, z) => {
    add(round(0.28, 0.5, solid('#7a4a2e', 0.2), x, 0.25, z, 10));
    const leaves = new THREE.Mesh(new THREE.IcosahedronGeometry(0.48, 1), solid('#2f7d46', 0.25));
    leaves.position.set(x, 0.95, z);
    add(leaves);
    blockWalk(x, z, 0.6, 0.6);
  };
  plant(-11.3, -16.2);
  plant(-0.8, -16.2);
  plant(-0.8, -6.9);

  /* ───────── trophy room ───────── */
  const gold = new THREE.MeshStandardMaterial({ color: '#d9a521', metalness: 1, roughness: 0.22, emissive: '#5a3f00' });
  add(block(1.0, 1.1, 1.0, solid('#1a1418', 0.2), 6, 0.55, -11.5), block(1.1, 0.06, 1.1, glow('#ff2bd6', 1.1), 6, 1.12, -11.5));
  const cup = new THREE.Group();
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.16, 0.45, 20), gold);
  bowl.position.y = 0.55;
  cup.add(bowl, round(0.05, 0.28, gold, 0, 0.2, 0), round(0.22, 0.08, gold, 0, 0.04, 0));
  for (const s of [-1, 1]) {
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.03, 8, 20), gold);
    handle.position.set(s * 0.36, 0.6, 0);
    cup.add(handle);
  }
  cup.position.set(6, 1.16, -11.5);
  add(cup);
  updaters.push((t) => (cup.rotation.y = reducedMotion ? 0 : t * 0.6));
  blockWalk(6, -11.5, 1.1, 1.1);
  add(flat(3.4, 1.1, textPanel('TryHackMe', 'hands-on every week', '#07120b', '#39ff88'), 2.6, 3.0, -16.83));
  // bookshelf beside the hidden door
  add(block(2.2, 2.6, 0.4, solid('#3b2415', 0.2), 9.4, 1.3, -16.65));
  for (let row = 0; row < 4; row++) {
    for (let i = 0; i < 9; i++) {
      add(block(0.16, 0.36 + ((i + row) % 3) * 0.06, 0.24, solid(['#a33b3b', '#3b5da3', '#3f8a55', '#b08a2e'][(i * 3 + row) % 4], 0.25), 8.55 + i * 0.21, 0.45 + row * 0.6, -16.42));
    }
  }
  blockWalk(9.4, -16.65, 2.3, 0.5);

  /* ───────── secret room ───────── */
  add(block(2.4, 0.12, 0.9, wood, 6, 0.85, -23.3), block(1.1, 0.9, 0.8, solid('#b9b2a0', 0.2), 6, 1.37, -23.35));
  const crt = terminal(['', ' flag{you_found_it}', '', ' you were curious.', ' that is how', ' defenders learn.', '', ' _'], 0);
  add(flat(0.86, 0.66, crt.material, 6, 1.4, -22.94), flat(2.2, 2.75, basic(maskTexture()), 3.6, 2.2, -23.83), flat(2.2, 2.75, basic(posterTexture()), 8.4, 2.2, -23.83));
  blockWalk(6, -23.3, 2.5, 1.0);
  const flagCloth = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.7), new THREE.MeshStandardMaterial({ color: '#000', emissive: '#ffb800', emissiveIntensity: 1.6, side: THREE.DoubleSide }));
  flagCloth.position.set(3.55, 2.3, -19.5);
  flagCloth.userData.dynamic = true;
  add(round(0.04, 2.8, DARK_METAL, 3, 1.4, -19.5), flagCloth);
  updaters.push((t) => (flagCloth.rotation.y = reducedMotion ? 0 : Math.sin(t * 2) * 0.35));
  blockWalk(3, -19.5, 0.2, 0.2);

  label(`${profile.name.toUpperCase()}'S APARTMENT`, 0, HEIGHT + 3.4, 6.5, '#ffffff', 0.42);

  /* ───────── rooftop, above the den ───────── */
  const roofSolids = [];
  const roofBlock = (x, z, w, d) => roofSolids.push([x - w / 2, x + w / 2, z - d / 2, z + d / 2]);
  const Y = ROOF.y;
  add(block(16.3, 0.3, 12.3, solid('#171c24', 0.18), 0, Y - 0.16, 0));
  const rail = (w, d, x, z) => add(block(w, 0.06, d, glow('#ff8a3d', 1.4), x, Y + 1.05, z), block(w, 1.05, d, new THREE.MeshStandardMaterial({ color: '#2a3340', transparent: true, opacity: 0.28, metalness: 0.8, roughness: 0.2 }), x, Y + 0.52, z));
  rail(16.2, 0.08, 0, 5.95);
  rail(16.2, 0.08, 0, -5.95);
  rail(0.08, 12, 8.05, 0);
  rail(0.08, 12, -8.05, 0);
  // landing pad
  const pad = new THREE.Mesh(new THREE.RingGeometry(2.2, 2.36, 48), glow('#2fd6e0', 1.3));
  pad.rotation.x = -Math.PI / 2;
  pad.position.set(3.4, Y + 0.02, -0.4);
  add(pad, block(0.18, 0.02, 1.9, glow('#2fd6e0', 1), 2.8, Y + 0.02, -0.4), block(0.18, 0.02, 1.9, glow('#2fd6e0', 1), 4, Y + 0.02, -0.4), block(1.2, 0.02, 0.18, glow('#2fd6e0', 1), 3.4, Y + 0.02, -0.4));
  // water tank, vents and a bench facing the city
  add(round(1.0, 1.8, solid('#262b34', 0.12), -5.6, Y + 1.5, 2.6, 20), round(1.06, 0.1, glow('#ff8a3d', 0.9), -5.6, Y + 2.35, 2.6, 20));
  for (const [x, z] of [[-6.2, 2.0], [-5.0, 2.0], [-6.2, 3.2], [-5.0, 3.2]]) add(block(0.12, 0.7, 0.12, DARK_METAL, x, Y + 0.3, z));
  roofBlock(-5.6, 2.6, 2.1, 2.1);
  for (const x of [5.6, 6.7]) add(block(0.8, 0.5, 0.8, solid('#2b313b', 0.1), x, Y + 0.25, 3.8), round(0.3, 0.04, DARK_METAL, x, Y + 0.52, 3.8, 20));
  roofBlock(6.15, 3.8, 2.0, 0.9);
  add(block(2.6, 0.12, 0.6, solid('#3a2a1c', 0.2), -0.6, Y + 0.45, -4.4), block(2.6, 0.5, 0.1, solid('#3a2a1c', 0.2), -0.6, Y + 0.78, -4.12));
  for (const x of [-1.7, 0.5]) add(block(0.12, 0.45, 0.5, DARK_METAL, x, Y + 0.22, -4.4));
  roofBlock(-0.6, -4.35, 2.7, 0.7);
  label('ROOFTOP', 0, Y + 3.1, -5.8, '#ff8a3d', 0.42);
  // lift pads: one in the den, one on the roof
  for (const y of [0, Y]) {
    add(round(0.85, 0.05, solid('#1c2430', 0.3), LIFT.x, y + 0.03, LIFT.z, 32));
    for (const [dx, dz] of [[-0.7, -0.7], [0.7, -0.7]]) add(block(0.1, 0.55, 0.1, glow('#2fd6e0', 1.5), LIFT.x + dx, y + 0.28, LIFT.z + dz));
  }
  label('LIFT TO ROOF', LIFT.x, 3.35, LIFT.z - 0.7, '#2fd6e0', 0.24);

  const bedroom = buildBedroom(scene, { blockWalk, updaters, reducedMotion });
  buildCity(scene);
  updaters.push(buildNightCity(scene, { reducedMotion }));

  return { solids, roofSolids, cabinets, setSleeping: bedroom.setSleeping, update: (t) => updaters.forEach((u) => u(t)) };
}
