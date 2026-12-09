// NOVA's body: an original adult guide drawn in the same style as your character (same proportions, 3D face,
// cel shading and ink outlines), dressed in high-tech gear. She blinks, talks and walks. Faces -z.
import * as THREE from 'three';
import { OUTFIT } from './outfit.js';
import { reach } from './reach.js';
import { compactAll } from './compact.js';

// the same three light steps as your character, so the two look like they belong together
const steps = new THREE.DataTexture(new Uint8Array([90, 170, 255]), 3, 1, THREE.RedFormat);
steps.needsUpdate = true;
steps.minFilter = steps.magFilter = THREE.NearestFilter;
const toon = (color, glow = 0.12) => new THREE.MeshToonMaterial({ color, gradientMap: steps, emissive: color, emissiveIntensity: glow });
const light = (color) => new THREE.MeshBasicMaterial({ color, toneMapped: false });
const ink = new THREE.MeshBasicMaterial({ color: '#050304', side: THREE.BackSide });

const skin = toon('#b57655', 0.16);
const hair = toon('#2b1714', 0.14);
const streak = toon('#1c8fa8', 0.35);
const jacket = toon(OUTFIT.jacket, 0.2);
const lapel = toon(OUTFIT.lapel, 0.14);
const ivory = toon(OUTFIT.ivory, 0.08);
const accent = toon(OUTFIT.accent, 0.4);
const dress = toon(OUTFIT.bottoms, 0.16);
const tights = toon('#4a2f2a', 0.08);
const shoe = toon(OUTFIT.shoe);
const white = toon('#d9d4ca', 0.1);
const iris = toon('#2a4a8a', 0.25);
const pupil = toon('#120a08', 0.05);
const lipColor = toon('#9c3f48', 0.2);
const shine = light('#ffffff');
const cyan = light('#3fd8ea');
const metal = new THREE.MeshStandardMaterial({ color: '#c9ccd2', metalness: 0.85, roughness: 0.3 });
const pink = light('#e055b8');

const mesh = (geometry, material, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z);
  return m;
};
const ball = (r, material, x, y, z) => mesh(new THREE.SphereGeometry(r, 24, 18), material, x, y, z);
const tube = (top, bottom, length, material) => mesh(new THREE.CylinderGeometry(top, bottom, length, 18), material, 0, -length / 2, 0);
const lathe = (points, material, depth) => {
  const m = new THREE.Mesh(new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), 28), material);
  m.scale.z = depth;
  return m;
};
const ring = (radius, thickness, material, y) => mesh(new THREE.TorusGeometry(radius, thickness, 8, 28), material, 0, y, 0).rotateX(Math.PI / 2);
/** a lock of hair hanging from its root */
const lock = (width, length, material = hair) => {
  const m = new THREE.Mesh(new THREE.CapsuleGeometry(width, length, 4, 10), material);
  m.geometry.translate(0, -length / 2, 0);
  return m;
};

function makeHead() {
  const head = new THREE.Group();
  const skull = ball(0.113, skin, 0, 0, 0);
  skull.scale.set(0.95, 1.1, 1.0);
  const jaw = ball(0.074, skin, 0, -0.058, -0.022);
  jaw.scale.set(1, 0.85, 1);
  head.add(skull, jaw, ball(0.013, skin, 0, -0.018, -0.114));

  // eyes built like yours, with lashes
  const eyes = [-1, 1].map((s) => {
    const eye = new THREE.Group();
    eye.position.set(s * 0.041, 0.014, -0.099);
    const eyeball = ball(0.025, white, 0, 0, 0);
    eyeball.scale.set(1.05, 0.92, 0.55);
    const lash = mesh(new THREE.TorusGeometry(0.027, 0.0038, 8, 20, Math.PI * 0.9), hair, 0, 0, -0.012);
    lash.rotation.z = Math.PI * 0.05;
    eye.add(eyeball, ball(0.0125, iris, 0, -0.001, -0.014), ball(0.0065, pupil, 0, -0.001, -0.0245), ball(0.0038, shine, 0.005, 0.006, -0.03), lash);
    head.add(eye);
    return eye;
  });
  for (const s of [-1, 1]) {
    const brow = mesh(new THREE.CapsuleGeometry(0.0038, 0.032, 4, 8), hair, s * 0.043, 0.052, -0.106);
    brow.rotation.z = Math.PI / 2 - s * 0.13;
    const ear = ball(0.026, skin, s * 0.108, -0.006, 0.006);
    ear.scale.set(0.45, 1, 0.75);
    head.add(brow, ear);
  }

  // lips: a smile when quiet, opening and closing while she speaks
  const smile = mesh(new THREE.TorusGeometry(0.024, 0.0058, 8, 20, Math.PI), lipColor, 0, -0.049, -0.109);
  smile.rotation.z = Math.PI;
  const open = ball(0.017, toon('#4a1620', 0.1), 0, -0.058, -0.101);
  open.scale.set(1.1, 0.7, 0.55);
  open.visible = false;
  smile.userData.dynamic = open.userData.dynamic = true;
  head.add(smile, open);

  // long dark hair with one cyan streak, tied back
  const top = mesh(new THREE.SphereGeometry(0.123, 32, 20, 0, Math.PI * 2, 0, Math.PI * 0.4), hair, 0, 0.014, 0.01);
  top.scale.set(0.99, 1.1, 1.05);
  top.rotation.x = 0.3;
  const back = mesh(new THREE.SphereGeometry(0.122, 28, 18, -0.15, Math.PI + 0.3, Math.PI * 0.3, Math.PI * 0.42), hair, 0, 0.006, 0.01);
  back.scale.set(1.03, 1.12, 1.05);
  head.add(top, back);
  const sweep = lock(0.026, 0.14);
  sweep.position.set(0.01, 0.13, -0.074);
  sweep.rotation.z = 1.05;
  head.add(sweep);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const side = lock(0.018, 0.2 - i * 0.025, i === 1 && s < 0 ? streak : hair);
      side.position.set(s * (0.108 + i * 0.004), 0.05, -0.038 + i * 0.03);
      side.rotation.z = s * 0.07;
      head.add(side);
    }
  }
  const tail = new THREE.Group();
  tail.position.set(0, 0.062, 0.118);
  head.add(tail, mesh(new THREE.TorusGeometry(0.03, 0.008, 10, 24), cyan, 0, 0.062, 0.118));
  for (let i = -2; i <= 2; i++) {
    const strand = lock(0.025, 0.36 - Math.abs(i) * 0.045, i === 1 ? streak : hair);
    strand.position.set(i * 0.017, 0, 0.014);
    strand.rotation.set(-0.3, 0, i * 0.06);
    tail.add(strand);
  }

  // one ear piece with a slim boom microphone
  const cup = mesh(new THREE.CylinderGeometry(0.029, 0.029, 0.022, 24), shoe, 0.124, -0.004, 0.006);
  cup.rotation.z = Math.PI / 2;
  const glow = mesh(new THREE.TorusGeometry(0.02, 0.0035, 8, 24), cyan, 0.137, -0.004, 0.006);
  glow.rotation.y = Math.PI / 2;
  const boom = mesh(new THREE.CapsuleGeometry(0.0034, 0.1, 4, 6), shoe, 0.108, -0.037, -0.05);
  boom.rotation.set(Math.PI / 2 + 0.35, 0, 0.35);
  head.add(cup, glow, boom, ball(0.0085, cyan, 0.087, -0.058, -0.096));

  return {
    head,
    tail,
    face(blinking, talking, t) {
      for (const eye of eyes) eye.scale.y = blinking ? 0.12 : 1;
      const mouthOpen = talking && Math.sin(t * 15) > 0;
      open.visible = mouthOpen;
      smile.visible = !mouthOpen;
    },
  };
}

function makeArm(side) {
  const shoulder = new THREE.Group();
  shoulder.position.set(side * 0.178, 1.4, 0);
  shoulder.add(ball(0.056, jacket, 0, -0.008, 0), tube(0.049, 0.039, 0.28, jacket));
  const elbow = new THREE.Group();
  elbow.position.y = -0.28;
  elbow.add(ball(0.039, jacket, 0, 0, 0), tube(0.037, 0.027, 0.2, jacket));
  elbow.add(mesh(new THREE.CylinderGeometry(0.029, 0.027, 0.03, 18), ivory, 0, -0.21, 0));
  const palm = ball(0.031, skin, 0, -0.27, 0);
  palm.scale.set(0.62, 1.2, 0.95);
  elbow.add(palm);
  for (let i = 0; i < 4; i++) elbow.add(mesh(new THREE.CapsuleGeometry(0.0068, 0.027, 4, 8), skin, 0, -0.312, -0.019 + i * 0.013));
  const thumb = mesh(new THREE.CapsuleGeometry(0.008, 0.022, 4, 8), skin, -side * 0.01, -0.275, -0.03);
  thumb.rotation.x = 0.55;
  elbow.add(thumb);
  // a slim teal bracelet, her side of the matching accent
  if (side > 0) elbow.add(ring(0.029, 0.0045, accent, -0.232));
  shoulder.add(elbow);
  return { shoulder, elbow };
}

function makeLeg(side) {
  const hip = new THREE.Group();
  hip.position.set(side * 0.068, 0.92, 0);
  hip.add(ball(0.054, tights, 0, 0, 0), tube(0.056, 0.046, 0.43, tights));
  const knee = new THREE.Group();
  knee.position.y = -0.43;
  knee.add(ball(0.046, tights, 0, 0, 0), tube(0.045, 0.031, 0.34, tights));
  // heeled ankle boot
  knee.add(mesh(new THREE.CylinderGeometry(0.037, 0.036, 0.13, 18), shoe, 0, -0.375, 0));
  const foot = mesh(new THREE.CapsuleGeometry(0.036, 0.11, 6, 12), shoe, 0, -0.444, -0.045);
  foot.rotation.x = Math.PI / 2;
  foot.scale.set(1, 1, 0.7);
  knee.add(foot, mesh(new THREE.BoxGeometry(0.03, 0.055, 0.03), shoe, 0, -0.46, 0.022), ring(0.038, 0.004, accent, -0.31));
  hip.add(knee);
  return { hip, knee };
}

function outline(root) {
  const shapes = [];
  root.traverse((o) => {
    if (!o.isMesh || !o.material.isMeshToonMaterial) return;
    const p = o.geometry.parameters ?? {};
    const big = o.geometry.type === 'LatheGeometry' || (p.radius ?? 0) >= 0.055 || Math.max(p.radiusTop ?? 0, p.radiusBottom ?? 0) >= 0.04;
    if (big && o.geometry.type !== 'TorusGeometry' && (p.thetaLength === undefined || p.thetaLength >= Math.PI)) shapes.push(o);
  });
  for (const shape of shapes) {
    const edge = new THREE.Mesh(shape.geometry, ink);
    edge.scale.setScalar(1.055);
    shape.add(edge);
  }
}

export function createAnimeGuide() {
  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);
  group.scale.setScalar(0.97); // a touch shorter than you

  // tailored A-line dress to the knee with a cropped blazer, teal belt and lapel pin
  const torso = lathe([[0.001, 0.96], [0.108, 0.98], [0.1, 1.07], [0.122, 1.19], [0.158, 1.3], [0.16, 1.4], [0.092, 1.485], [0.001, 1.495]], jacket, 0.68);
  const skirtMaterial = dress.clone();
  skirtMaterial.side = THREE.DoubleSide;
  const skirt = lathe([[0.212, 0.56], [0.194, 0.68], [0.176, 0.82], [0.152, 0.93], [0.116, 1.0]], skirtMaterial, 0.8);
  const hem = ring(0.211, 0.006, accent, 0.563);
  hem.scale.y = 0.8;
  const belt = ring(0.117, 0.015, accent, 0.992);
  belt.scale.y = 0.72;
  const buckle = mesh(new THREE.BoxGeometry(0.036, 0.028, 0.012), metal, 0, 0.992, -0.099);
  const neck = mesh(new THREE.CylinderGeometry(0.036, 0.044, 0.12, 18), skin, 0, 1.535, -0.002);
  body.add(torso, skirt, hem, belt, buckle, neck);
  const top = mesh(new THREE.ConeGeometry(0.058, 0.19, 3), ivory, 0, 1.4, -0.105);
  top.rotation.x = Math.PI + 0.08;
  top.scale.z = 0.22;
  body.add(top);
  for (const s of [-1, 1]) {
    const fold = mesh(new THREE.BoxGeometry(0.032, 0.21, 0.013), lapel, s * 0.048, 1.375, -0.109);
    fold.rotation.set(-0.07, s * -0.25, s * -0.25);
    body.add(fold);
  }
  const pin = mesh(new THREE.OctahedronGeometry(0.017), cyan, -0.085, 1.37, -0.107);
  pin.scale.z = 0.5;
  body.add(pin);
  // necklace
  const chain = ring(0.048, 0.0026, metal, 1.492);
  chain.rotation.x = 1.15;
  body.add(chain, ball(0.008, accent, 0, 1.455, -0.104));

  const { head, tail, face } = makeHead();
  head.position.set(0, 1.675, -0.006);
  head.scale.setScalar(1.18); // the same head size as your character
  body.add(head);
  const arms = [makeArm(-1), makeArm(1)];
  const legs = [makeLeg(-1), makeLeg(1)];
  body.add(...arms.map((a) => a.shoulder), ...legs.map((l) => l.hip));

  // holo screen while she explains, and a pocket drone by her shoulder
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 166;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = 'rgba(40, 220, 255, 0.18)';
  ctx.fillRect(0, 0, 256, 166);
  ctx.strokeStyle = '#7ff6ff';
  ctx.lineWidth = 5;
  ctx.strokeRect(4, 4, 248, 158);
  ctx.fillStyle = '#bffcff';
  ctx.font = '700 24px "JetBrains Mono", monospace';
  ctx.fillText('NOVA // GUIDE', 18, 40);
  for (let i = 0; i < 5; i++) ctx.fillRect(18, 62 + i * 18, 60 + ((i * 71) % 150), 7);
  const screen = mesh(
    new THREE.PlaneGeometry(0.32, 0.21),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(canvas), transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }),
    -0.36, 1.22, -0.3,
  );
  screen.rotation.y = Math.PI + 0.35;
  screen.userData.dynamic = true;
  body.add(screen);
  const drone = new THREE.Group();
  const halo = mesh(new THREE.TorusGeometry(0.065, 0.005, 8, 28), cyan);
  halo.userData.dynamic = true;
  drone.add(ball(0.036, jacket, 0, 0, 0), ball(0.012, pink, 0, 0, -0.037), halo);
  group.add(drone);

  outline(group);
  group.traverse((o) => {
    if (o.isMesh && o.material.isMeshToonMaterial) o.castShadow = true;
  });
  compactAll(group);

  let phase = 0;
  let stride = 0;
  return {
    group,
    /** fall into step with the person she is walking beside */
    syncStep(other) {
      phase = other;
    },
    /** world position of the shoulder of the hand she gives (her right) */
    shoulderPoint(out) {
      return arms[1].shoulder.getWorldPosition(out);
    },
    /** put the right palm exactly on `target` */
    holdAt(target) {
      reach(arms[1], 0.28, 0.27, target);
    },
    animate(dt, speed, t, talking) {
      const moving = speed > 0.2;
      stride += ((moving ? Math.min(1, speed / 3.2) : 0) - stride) * Math.min(1, dt * 8);
      phase += dt * (moving ? 2.4 + speed * 1.35 : 0);
      legs.forEach((leg, i) => {
        const p = phase + i * Math.PI;
        leg.hip.rotation.x = Math.sin(p) * 0.46 * stride;
        leg.knee.rotation.x = -(Math.max(0, Math.cos(p)) * 0.92 + 0.05) * stride;
      });
      arms.forEach((arm, i) => {
        const p = phase + (1 - i) * Math.PI;
        arm.elbow.rotation.set(0, 0, 0);
        arm.shoulder.rotation.set(Math.sin(p) * 0.36 * stride, 0, (i ? 1 : -1) * 0.085);
        arm.elbow.rotation.x = 0.16 + 0.24 * stride;
      });
      const explaining = talking && !moving;
      if (explaining) {
        arms[0].shoulder.rotation.x = 0.55;
        arms[0].elbow.rotation.x = 1.15;
        arms[1].shoulder.rotation.x = 0.26 + Math.sin(t * 2.3) * 0.13;
        arms[1].elbow.rotation.x = 0.95 + Math.sin(t * 3) * 0.22;
      }
      screen.visible = explaining;
      body.position.y = (Math.abs(Math.cos(phase)) - 0.7) * 0.04 * stride + Math.sin(t * 1.7) * 0.003;
      body.rotation.y = Math.sin(phase) * 0.05 * stride;
      head.rotation.z = moving ? 0 : Math.sin(t * 0.55) * 0.05;
      head.rotation.y = moving ? -body.rotation.y : Math.sin(t * 0.4) * 0.14;
      tail.rotation.x = -0.04 - stride * 0.32 + Math.sin(t * 2.2) * 0.04;
      tail.rotation.z = Math.sin(moving ? phase : t * 1.3) * (0.04 + stride * 0.12);
      face(t % 3.9 < 0.13, talking, t);
      drone.position.set(0.38 + Math.sin(t * 1.3) * 0.05, 1.7 + Math.sin(t * 2.4) * 0.05, 0.08);
      halo.rotation.set(Math.PI / 2 + Math.sin(t * 2) * 0.3, t * 2.4, 0);
    },
  };
}
