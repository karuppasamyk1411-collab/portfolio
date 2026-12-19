// What it is like to land on a planet: a neon-gridded terrain in that planet's colours, glowing crystals, and a
// hover-rover with the planet's own gravity. The gas giants have no ground, so you hover over a sea of clouds.
import * as THREE from 'three';
import { fbm3 } from './planets.js';
import { NEON } from './data.js';

const SIZE = 1400;
const SEGMENTS = 200;
const LIMIT = 560; // how far from the landing spot you can drive

const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
function seeded(text) {
  let h = 1779033703;
  for (const ch of text) h = Math.imul(h ^ ch.charCodeAt(0), 3432918353);
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function gradientTexture(top, bottom) {
  const c = document.createElement('canvas');
  c.width = 4;
  c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, top);
  g.addColorStop(0.55, bottom);
  g.addColorStop(1, bottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 4, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function gridTexture(color) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = 6;
  ctx.lineWidth = 3;
  ctx.strokeRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(SIZE / 12, SIZE / 12);
  tex.anisotropy = 8;
  return tex;
}

function sunSprite(color, size) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.12, color);
  g.addColorStop(0.4, 'rgba(255,255,255,0.12)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false, toneMapped: false }));
  s.scale.setScalar(size);
  return s;
}

function roverModel() {
  const group = new THREE.Group();
  const hull = new THREE.MeshStandardMaterial({ color: '#0d1426', roughness: 0.35, metalness: 0.7, emissive: '#0a2a44', emissiveIntensity: 0.35, flatShading: true });
  const edge = new THREE.LineBasicMaterial({ color: new THREE.Color(NEON.cyan).multiplyScalar(2), toneMapped: false });
  const add = (geo, x, y, z) => {
    const m = new THREE.Mesh(geo, hull);
    m.position.set(x, y, z);
    m.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo), edge));
    group.add(m);
    return m;
  };
  add(new THREE.BoxGeometry(2.4, 0.55, 4.6), 0, 0, 0);
  add(new THREE.BoxGeometry(1.5, 0.45, 1.8), 0, 0.5, 0.4);
  add(new THREE.BoxGeometry(3.4, 0.12, 1.0), 0, 0.15, 1.8); // rear spoiler
  const glass = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.3, 1.2), new THREE.MeshBasicMaterial({ color: new THREE.Color(NEON.cyan).multiplyScalar(1.5), toneMapped: false }));
  glass.position.set(0, 0.62, 0.1);
  group.add(glass);
  const lamp = new THREE.MeshBasicMaterial({ color: new THREE.Color(NEON.magenta).multiplyScalar(2), toneMapped: false });
  for (const [x, z] of [[-1.2, -2.2], [1.2, -2.2], [-1.2, 2.2], [1.2, 2.2]]) {
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 8), lamp);
    orb.position.set(x, -0.2, z);
    group.add(orb);
  }
  const glow = new THREE.PointLight(NEON.cyan, 3, 16, 2);
  glow.position.set(0, -0.6, 0);
  group.add(glow);
  return group;
}

export function createSurface(def) {
  const S = def.surface;
  const rand = seeded(def.id);
  const scene = new THREE.Scene();
  scene.background = gradientTexture(S.sky[0], S.sky[1]);
  scene.fog = new THREE.Fog(S.fog, S.fogNear, S.fogFar);

  const height = (x, z) => {
    let h;
    if (S.cloud) {
      const warp = fbm3(x * 0.003, 0.4, z * 0.003, 2);
      h = (fbm3(x * 0.006, 1.7, z * 0.006, 3) - 0.5) * S.amp * 2 + Math.sin(z * 0.012 + warp * 5) * S.amp * 0.5;
    } else {
      h = (fbm3(x * 0.0045 + 9, 3.3, z * 0.0045 + 4, 5) - 0.42) * S.amp * 2.2;
    }
    return h * smooth(0, 75, Math.hypot(x, z));
  };

  /* terrain */
  const geo = new THREE.PlaneGeometry(SIZE, SIZE, SEGMENTS, SEGMENTS);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const ground = S.ground.map((c) => new THREE.Color(c));
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = height(x, z);
    pos.setY(i, y);
    let t;
    if (S.cloud) t = 0.5 + 0.5 * Math.sin(z * 0.016 + fbm3(x * 0.004, 2, z * 0.004, 3) * 6);
    else t = THREE.MathUtils.clamp(y / (S.amp * 2.2) + 0.45, 0, 1) + (fbm3(x * 0.05, 5, z * 0.05, 2) - 0.5) * 0.18;
    const k = Math.min(0.9999, Math.max(0, t)) * (ground.length - 1);
    const j = Math.floor(k);
    c.copy(ground[j]).lerp(ground[j + 1], k - j);
    colors.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const terrain = new THREE.Mesh(
    geo,
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, emissive: '#ffffff', emissiveMap: gridTexture(S.grid), emissiveIntensity: S.cloud ? 0.35 : 0.9 }),
  );
  scene.add(terrain);

  /* light */
  const sunDir = new THREE.Vector3(0.5, 0.55, -0.65).normalize();
  scene.add(new THREE.HemisphereLight(S.sky[1], S.ground[0], 0.85));
  const sun = new THREE.DirectionalLight(S.sun, 2.2);
  sun.position.copy(sunDir).multiplyScalar(300);
  scene.add(sun);
  const sunDisc = sunSprite(S.sun, 260 * S.sunSize);
  scene.add(sunDisc);
  let ring = null;
  if (S.ring) {
    const t = document.createElement('canvas');
    t.width = t.height = 256;
    const ctx = t.getContext('2d');
    for (let r = 70; r < 128; r += 1.5) {
      ctx.strokeStyle = `rgba(240,225,170,${0.15 + 0.5 * fbm3(r * 0.2, 1, 1, 2)})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(128, 128, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    const tex = new THREE.CanvasTexture(t);
    ring = new THREE.Mesh(new THREE.RingGeometry(260, 520, 96), new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide, fog: false, depthWrite: false, toneMapped: false }));
    ring.rotation.set(-1.25, 0.2, 0.15);
    scene.add(ring);
  }

  /* crystals (glowing, solid) and plain rocks */
  const obstacles = [];
  if (S.crystals) {
    const crystals = new THREE.InstancedMesh(
      new THREE.OctahedronGeometry(1, 0),
      new THREE.MeshStandardMaterial({ color: '#0b1226', roughness: 0.3, metalness: 0.6, emissive: S.grid, emissiveIntensity: 0.85, flatShading: true }),
      S.crystals,
    );
    const rocks = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: S.ground[0], roughness: 1, flatShading: true }), Math.round(S.crystals * 1.4));
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const place = (mesh, i, big) => {
      let x;
      let z;
      do {
        x = (rand() - 0.5) * (SIZE - 120);
        z = (rand() - 0.5) * (SIZE - 120);
      } while (Math.hypot(x, z) < 38);
      const s = big ? 1.6 + rand() * 3.4 : 0.8 + rand() * 2;
      const sy = big ? s * (1.8 + rand() * 2.6) : s * 0.7;
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rand() * 6.28);
      m.compose(new THREE.Vector3(x, height(x, z) + sy * 0.55, z), q, new THREE.Vector3(s, sy, s));
      mesh.setMatrixAt(i, m);
      if (Math.hypot(x, z) < LIMIT) obstacles.push({ x, z, r: s * 1.05 });
    };
    for (let i = 0; i < crystals.count; i++) place(crystals, i, true);
    for (let i = 0; i < rocks.count; i++) place(rocks, i, false);
    scene.add(crystals, rocks);
  }

  /* the rover */
  const rover = roverModel();
  scene.add(rover);
  const v = { x: 0, z: 40, y: height(0, 40) + 1.4, yaw: 0, speed: 0, vy: 0, pitch: 0, roll: 0, grounded: true };
  const g = 9.8 * S.gravity;
  const forward = new THREE.Vector3();
  const desired = new THREE.Vector3();
  const look = new THREE.Vector3();
  let flash = 0;
  let nextFlash = 2 + rand() * 5;

  function update(dt, input) {
    const top = input.boost ? 70 : 40;
    v.speed += input.thrust * (input.boost ? 64 : 32) * dt;
    v.speed *= Math.exp(-dt * (input.thrust ? 0.35 : 1.3));
    v.speed = THREE.MathUtils.clamp(v.speed, -top * 0.5, top);
    v.yaw += input.steer * dt * 1.9 * Math.min(1, Math.abs(v.speed) / 6) * (v.speed < 0 ? -1 : 1);
    v.x += -Math.sin(v.yaw) * v.speed * dt;
    v.z += -Math.cos(v.yaw) * v.speed * dt;

    const r = Math.hypot(v.x, v.z);
    if (r > LIMIT) {
      v.x *= LIMIT / r;
      v.z *= LIMIT / r;
      v.speed *= 0.8;
    }
    for (const o of obstacles) {
      const dx = v.x - o.x;
      const dz = v.z - o.z;
      const d = Math.hypot(dx, dz);
      const reach = o.r + 1.8;
      if (d < reach && d > 0.001) {
        v.x = o.x + (dx / d) * reach;
        v.z = o.z + (dz / d) * reach;
        v.speed *= 0.55;
      }
    }

    // gravity: this planet's own, so a jump is a short hop on Jupiter and a long float on Mars
    const floor = height(v.x, v.z) + 1.4;
    if (input.jump && v.grounded) {
      v.vy = 9;
      v.grounded = false;
    }
    v.vy -= g * dt;
    v.y += v.vy * dt;
    if (v.y <= floor) {
      v.y = floor;
      v.vy = 0;
      v.grounded = true;
    } else if (v.y > floor + 0.05) v.grounded = false;

    // lean with the slope
    const fx = -Math.sin(v.yaw);
    const fz = -Math.cos(v.yaw);
    const nose = Math.atan2(height(v.x + fx * 3, v.z + fz * 3) - height(v.x - fx * 3, v.z - fz * 3), 6);
    const side = Math.atan2(height(v.x - fz * 2, v.z + fx * 2) - height(v.x + fz * 2, v.z - fx * 2), 4);
    const k = 1 - Math.exp(-dt * 8);
    v.pitch += (nose - v.pitch) * k;
    v.roll += (side - v.roll - input.steer * 0.12 * Math.min(1, Math.abs(v.speed) / 20)) * k;
    rover.position.set(v.x, v.y, v.z);
    rover.rotation.set(v.pitch, v.yaw, v.roll, 'YXZ');

    // follow the sun's glare and the ring across the sky as you drive, so they stay far away
    sunDisc.position.set(v.x, v.y, v.z).addScaledVector(sunDir, 1800);
    ring?.position.set(v.x, v.y + 700, v.z - 1100);

    // storms: lightning that flickers the whole sky
    if (S.cloud || def.storm) {
      nextFlash -= dt;
      if (nextFlash < 0) {
        flash = 1;
        nextFlash = 3 + rand() * 7;
      }
      flash *= Math.exp(-dt * 9);
      sun.intensity = 2.2 + flash * 5;
    }
  }

  function followWith(camera, dt, snap = false) {
    forward.set(-Math.sin(v.yaw), 0, -Math.cos(v.yaw));
    desired.set(v.x, v.y, v.z).addScaledVector(forward, -10.5);
    desired.y += 4.6;
    if (snap) camera.position.copy(desired);
    else camera.position.lerp(desired, 1 - Math.exp(-dt * 5));
    camera.up.set(0, 1, 0);
    look.set(v.x, v.y + 1.4, v.z).addScaledVector(forward, 5);
    camera.lookAt(look);
  }

  return {
    scene,
    update,
    followWith,
    get speed() {
      return Math.abs(v.speed);
    },
    get airborne() {
      return !v.grounded;
    },
    dispose() {
      scene.traverse((o) => {
        o.geometry?.dispose();
        const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
        for (const mat of mats) {
          for (const key of ['map', 'emissiveMap']) mat[key]?.dispose();
          mat.dispose();
        }
      });
      scene.background?.dispose();
    },
  };
}
