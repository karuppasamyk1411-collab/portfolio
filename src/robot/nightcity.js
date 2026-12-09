// The night city around the house: glowing sky, flying cars, patrolling androids, drones and billboards.
import * as THREE from 'three';
import { DARK_METAL, block, flat, basic, solid, glow, canvasTexture } from './art.js';
import { compact, compactAll } from './compact.js';

const CYAN = '#00e5ff';
const PINK = '#ff2bd6';
const AMBER = '#ffb800';

function sky(scene) {
  const texture = canvasTexture(4, 512, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#02050a');
    g.addColorStop(0.28, '#07141c');
    g.addColorStop(0.42, '#123642');
    g.addColorStop(0.5, '#b3571f');
    g.addColorStop(0.545, '#3a1c12');
    g.addColorStop(1, '#060304');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(150, 32, 24),
    new THREE.MeshBasicMaterial({ map: texture, side: THREE.BackSide, fog: false, toneMapped: false }),
  );
  scene.add(dome);
}

function billboard(text, sub, color) {
  return basic(
    canvasTexture(512, 256, (ctx, w, h) => {
      ctx.fillStyle = '#06050d';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = color;
      ctx.lineWidth = 10;
      ctx.strokeRect(10, 10, w - 20, h - 20);
      ctx.textAlign = 'center';
      ctx.shadowColor = color;
      ctx.shadowBlur = 24;
      ctx.fillStyle = color;
      ctx.font = '700 82px "Space Grotesk", sans-serif';
      ctx.fillText(text, w / 2, 130);
      ctx.font = '600 30px "JetBrains Mono", monospace';
      ctx.fillStyle = '#ffffff';
      ctx.fillText(sub, w / 2, 195);
    }),
    { fog: false },
  );
}

/** a hover car: pointed nose towards +x, glowing underside, white headlights and red tail lights */
function flyingCar(color) {
  const car = new THREE.Group();
  const paint = new THREE.MeshStandardMaterial({ color: '#1a1c27', metalness: 0.85, roughness: 0.25, emissive: color, emissiveIntensity: 0.12 });
  const hull = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 1.5, 6, 14), paint);
  hull.rotation.z = Math.PI / 2;
  hull.scale.set(0.62, 1, 1.15);
  const cockpit = new THREE.Mesh(new THREE.SphereGeometry(0.42, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), glow(color, 0.55));
  cockpit.scale.set(1.5, 0.8, 0.95);
  cockpit.position.set(0.15, 0.17, 0);
  car.add(hull, cockpit, block(1.7, 0.05, 0.7, glow(color, 2.2), 0, -0.3, 0));
  for (const s of [-1, 1]) {
    car.add(block(0.08, 0.1, 0.2, glow('#eef6ff', 3), 1.17, 0, s * 0.27), block(0.08, 0.1, 0.24, glow('#ff2b3d', 2.6), -1.17, 0, s * 0.27));
    car.add(block(0.8, 0.08, 0.28, DARK_METAL, -0.45, -0.05, s * 0.62));
  }
  const trail = new THREE.Mesh(
    new THREE.PlaneGeometry(3.2, 0.12),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
  );
  trail.position.x = -2.8;
  car.add(trail);
  compact(car);
  return car;
}

/** an android: white-steel plates, glowing visor and chest core, legs that walk. Faces +x. */
function android(color) {
  const bot = new THREE.Group();
  const plate = new THREE.MeshStandardMaterial({ color: '#aeb6c8', metalness: 0.75, roughness: 0.3, emissive: '#1c2236' });
  const joint = new THREE.MeshStandardMaterial({ color: '#20232e', metalness: 0.7, roughness: 0.4 });
  const capsule = (r, l, material) => new THREE.Mesh(new THREE.CapsuleGeometry(r, l, 4, 12), material);
  const chest = capsule(0.23, 0.3, plate);
  chest.position.y = 1.25;
  chest.scale.set(0.75, 1, 1.1);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 18, 14), plate);
  head.position.y = 1.78;
  head.scale.set(1, 1.1, 0.92);
  bot.add(chest, head, block(0.06, 0.07, 0.24, glow(color, 3), 0.16, 1.8, 0), block(0.04, 0.12, 0.12, glow(color, 2.6), 0.18, 1.28, 0));
  bot.add(block(0.2, 0.14, 0.3, joint, 0, 0.93, 0), block(0.08, 0.12, 0.08, joint, 0, 1.6, 0));
  const limb = (x, y, z, length, radius) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, y, z);
    const upper = capsule(radius, length, plate);
    upper.position.y = -length / 2;
    const knee = new THREE.Mesh(new THREE.SphereGeometry(radius * 1.05, 10, 8), joint);
    knee.position.y = -length - radius * 0.3;
    const lower = capsule(radius * 0.75, length * 0.85, joint);
    lower.position.y = -length * 1.55;
    pivot.add(upper, knee, lower);
    bot.add(pivot);
    return pivot;
  };
  const legs = [-1, 1].map((s) => limb(0, 0.9, s * 0.13, 0.36, 0.085));
  const arms = [-1, 1].map((s) => limb(0, 1.46, s * 0.33, 0.27, 0.065));
  compactAll(bot);
  return {
    group: bot,
    walk(phase) {
      legs.forEach((leg, i) => (leg.rotation.z = Math.sin(phase + i * Math.PI) * 0.45));
      arms.forEach((arm, i) => (arm.rotation.z = Math.sin(phase + (1 - i) * Math.PI) * 0.35));
      bot.position.y = Math.abs(Math.cos(phase)) * 0.04;
    },
  };
}

function drone(color) {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.SphereGeometry(0.28, 16, 12), DARK_METAL), block(0.1, 0.1, 0.1, glow(color, 3), 0.28, 0, 0));
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.03, 8, 28), glow(color, 1.6));
  ring.rotation.x = Math.PI / 2;
  g.add(ring);
  return g;
}

export function buildNightCity(scene, { reducedMotion }) {
  sky(scene);

  // billboards standing among the towers
  const boards = [
    ['E CORP', 'we are watching', CYAN, -34, 12, -44], ['fsociety', 'hello, friend', '#ff2b3d', 6, 15, -52],
    ['SLEEP.EXE', 'dream securely', PINK, 36, 11, -40], ['ANDROID CO', 'model K-14', AMBER, -44, 10, -8],
    ['NIGHT CITY', 'open all night', PINK, 44, 14, -4], ['ZERO TRUST', 'verify everything', CYAN, -18, 11, 44],
  ];
  for (const [text, sub, color, x, y, z] of boards) {
    const panel = flat(9, 4.5, billboard(text, sub, color), x, y, z);
    panel.lookAt(0, y * 0.5, -6);
    scene.add(panel, block(0.3, y + 45, 0.3, solid('#090a12', 0.05), x, (y - 45) / 2 - 2.2, z));
  }

  // traffic lanes: [axis the car travels along, fixed coordinate, height, speed (sign = direction), cars]
  const lanes = [
    ['x', -33, 6.5, 9, 3], ['x', -41, 11, -13, 3], ['x', -52, 17, 8, 2], ['x', -12, 13.5, -7, 2],
    ['x', 21, 9, 11, 3], ['x', 30, 15, -9, 2], ['z', -33, 9.5, 10, 3], ['z', 34, 12, -12, 3],
  ];
  const colors = [CYAN, PINK, AMBER, '#8f7bff'];
  const cars = [];
  lanes.forEach(([axis, at, y, speed, count], lane) => {
    for (let i = 0; i < count; i++) {
      const car = flyingCar(colors[(lane + i) % colors.length]);
      car.rotation.y = axis === 'x' ? (speed > 0 ? 0 : Math.PI) : speed > 0 ? -Math.PI / 2 : Math.PI / 2;
      scene.add(car);
      cars.push({ car, axis, at, y, speed, offset: (i / count) * 130 + lane * 17 });
    }
  });

  // androids patrolling the street and the ground beyond the terrace: [from x, to x, z, speed, eye colour]
  const patrols = [
    [-19, -3, 15.5, 1.1, CYAN], [3, 19, 14, 0.9, PINK], [-14, 14, 19, 1.3, '#39ff88'], [8, 24, 17, 1.0, CYAN],
    [-20, -8, 11, 0.8, AMBER], [-21, -13, -22, 0.9, CYAN], [-20, -2, -25, 1.2, PINK], [-18, 0, -20, 1.0, '#39ff88'],
  ];
  const bots = patrols.map(([from, to, z, speed, color], i) => {
    const bot = android(color);
    scene.add(bot.group);
    return { ...bot, from, to, z, speed, offset: i * 7.3 };
  });

  // two sentry androids by the front door
  for (const s of [-1, 1]) {
    const guard = android('#ff2b3d');
    guard.group.position.set(s * 2.9, 0, 7);
    guard.group.rotation.y = -Math.PI / 2;
    scene.add(guard.group);
  }

  const drones = [[-9, 5.5, 11, CYAN], [11, 6.5, 12, PINK], [16, 3.4, -30, '#39ff88'], [-4, 8, -14, AMBER]].map(([x, y, z, color], i) => {
    const d = drone(color);
    d.position.set(x, y, z);
    scene.add(d);
    return { d, x, y, z, i };
  });

  // tall vertical neon signs, the kind that fill a rainy future street
  const vertical = (word, color) =>
    basic(
      canvasTexture(128, 512, (ctx, w, h) => {
        ctx.fillStyle = '#07050b';
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = color;
        ctx.lineWidth = 6;
        ctx.strokeRect(6, 6, w - 12, h - 12);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.shadowColor = color;
        ctx.shadowBlur = 20;
        ctx.fillStyle = color;
        const letters = [...word];
        ctx.font = `700 ${Math.min(88, 440 / letters.length)}px "Space Grotesk", sans-serif`;
        letters.forEach((c, i) => ctx.fillText(c, w / 2, (h * (i + 0.5)) / letters.length));
      }),
      { fog: false },
    );
  // 夜の街 night city · 安全 safety · 電脳 cyber · 雨の夜 rainy night
  const signs = [
    ['夜の街', '#ff8a3d', -26, 6, -37], ['安全第一', '#2fd6e0', 25, 8, -37], ['電脳', '#ff2bd6', -31, 4, 16],
    ['雨の夜', '#ff2b3d', 31, 7, 18], ['夢', '#ffd166', -9, 9, -39], ['防御', '#2fd6e0', 11, 5, -38],
  ];
  for (const [word, color, x, y, z] of signs) {
    const sign = flat(2.2, 8.8, vertical(word, color), x, y, z);
    sign.lookAt(0, y, -6);
    scene.add(sign);
  }

  // searchlights sweeping the clouds
  const beam = new THREE.MeshBasicMaterial({ color: '#bfe9ff', transparent: true, opacity: 0.05, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
  const searchlights = [[-48, -52], [52, -40], [-40, 48]].map(([x, z], i) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, -6, z);
    const cone = new THREE.Mesh(new THREE.CylinderGeometry(6, 0.4, 80, 20, 1, true), beam);
    cone.position.y = 40;
    pivot.add(cone);
    scene.add(pivot);
    return { pivot, i };
  });

  const update = (t) => {
    for (const { pivot, i } of searchlights) {
      pivot.rotation.z = Math.sin(t * 0.17 + i * 2) * 0.5;
      pivot.rotation.x = Math.cos(t * 0.13 + i) * 0.35;
    }
    for (const c of cars) {
      // loop from -65 to 65, in the lane's direction
      const along = ((((c.offset + t * c.speed) % 130) + 130) % 130) - 65;
      const bob = Math.sin(t * 1.4 + c.offset) * 0.18;
      if (c.axis === 'x') c.car.position.set(along, c.y + bob, c.at);
      else c.car.position.set(c.at, c.y + bob, along);
    }
    for (const b of bots) {
      const span = b.to - b.from;
      const run = (b.offset + t * b.speed) % (span * 2);
      const outward = run < span;
      b.group.position.set(b.from + (outward ? run : span * 2 - run), b.group.position.y, b.z);
      b.group.position.z = b.z;
      b.group.rotation.y = outward ? 0 : Math.PI;
      b.walk(t * b.speed * 4.2 + b.offset);
    }
    for (const { d, x, y, z, i } of drones) {
      d.position.set(x + Math.sin(t * 0.5 + i) * 1.6, y + Math.sin(t * 1.7 + i) * 0.2, z + Math.cos(t * 0.4 + i) * 0.9);
      d.rotation.y = t * 0.8 + i;
    }
  };
  update(0);
  return reducedMotion ? () => {} : update;
}
