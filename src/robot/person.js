// A cartoon version of you: curly black hair, thin round glasses, short beard, and a charcoal blazer with an ivory
// shirt and teal tie that matches NOVA's outfit. Cel shading with ink outlines; he blinks and waves.
// No photo is used. Faces -z, about 1.8 tall.
import * as THREE from 'three';
import { OUTFIT } from './outfit.js';
import { reach } from './reach.js';
import { compactAll } from './compact.js';

// three flat steps of light give the hand-drawn look
const steps = new THREE.DataTexture(new Uint8Array([90, 170, 255]), 3, 1, THREE.RedFormat);
steps.needsUpdate = true;
steps.minFilter = steps.magFilter = THREE.NearestFilter;
const toon = (color, glow = 0.12) => new THREE.MeshToonMaterial({ color, gradientMap: steps, emissive: color, emissiveIntensity: glow });

const cloth = (color) => toon(color);
const skin = toon('#8f5a3c', 0.16);
const hair = toon('#15100f', 0.1);
const stubble = toon('#3a251b', 0.1);
const jacket = toon(OUTFIT.jacket, 0.2);
const lapel = toon(OUTFIT.lapel, 0.14);
const ivory = toon(OUTFIT.ivory, 0.08);
const accent = toon(OUTFIT.accent, 0.4);
const trousers = toon(OUTFIT.bottoms, 0.14);
const metal = new THREE.MeshStandardMaterial({ color: '#aeb3bd', metalness: 0.8, roughness: 0.35 });
const gold = new THREE.MeshStandardMaterial({ color: '#d8a640', metalness: 1, roughness: 0.3, emissive: '#3a2800' });
const sole = toon('#d8d2c4', 0.1);
const shoeTop = toon(OUTFIT.shoe);
const ink = new THREE.MeshBasicMaterial({ color: '#050304', side: THREE.BackSide });
const white = toon('#d9d4ca', 0.1);
const pupil = toon('#24130a', 0.05);
const shine = new THREE.MeshBasicMaterial({ color: '#ffffff' });

const mesh = (geometry, material, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z);
  return m;
};
const ball = (r, material, x, y, z) => mesh(new THREE.SphereGeometry(r, 20, 14), material, x, y, z);
/** tapered tube hanging down from y = 0 */
const tube = (top, bottom, length, material) => mesh(new THREE.CylinderGeometry(top, bottom, length, 18, 1, true), material, 0, -length / 2, 0);
/** surface of revolution from [radius, height] pairs, flattened front to back */
const shape = (profile, material, depth) => {
  const m = new THREE.Mesh(new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 28), material);
  m.scale.z = depth;
  return m;
};

function makeHead() {
  const head = new THREE.Group();
  const skull = ball(0.115, skin, 0, 0, 0);
  skull.scale.set(0.97, 1.1, 1.02);
  head.add(skull);

  const beard = mesh(new THREE.SphereGeometry(0.108, 24, 14, 0, Math.PI * 2, Math.PI * 0.69, Math.PI * 0.31), stubble, 0, -0.006, -0.012);
  beard.scale.set(0.99, 1.1, 1.03);
  const moustache = mesh(new THREE.CapsuleGeometry(0.0065, 0.038, 4, 8), stubble, 0, -0.043, -0.117);
  moustache.rotation.z = Math.PI / 2;
  const smile = mesh(new THREE.TorusGeometry(0.028, 0.0055, 8, 20, Math.PI), toon('#7a2f2a', 0.2), 0, -0.052, -0.113);
  smile.rotation.z = Math.PI;
  head.add(beard, moustache, smile, ball(0.017, skin, 0, -0.019, -0.117));

  // big expressive eyes that can blink
  const eyes = [-1, 1].map((s) => {
    const eye = new THREE.Group();
    eye.position.set(s * 0.043, 0.014, -0.101);
    const ball1 = ball(0.027, white, 0, 0, 0);
    ball1.scale.set(1, 1.1, 0.55);
    eye.add(ball1, ball(0.013, pupil, 0, -0.001, -0.015), ball(0.0042, shine, 0.005, 0.006, -0.027));
    head.add(eye);
    return eye;
  });
  const brows = [-1, 1].map((s) => {
    const brow = mesh(new THREE.CapsuleGeometry(0.0065, 0.032, 4, 8), hair, s * 0.045, 0.055, -0.108);
    brow.rotation.z = Math.PI / 2 - s * 0.1;
    brow.userData.dynamic = true;
    head.add(brow);
    return brow;
  });

  for (const s of [-1, 1]) {
    const ear = ball(0.03, skin, s * 0.112, -0.004, 0.004);
    ear.scale.set(0.45, 1, 0.75);
    // thin round glasses
    const lens = mesh(new THREE.TorusGeometry(0.035, 0.0026, 8, 28), metal, s * 0.043, 0.012, -0.133);
    lens.scale.y = 0.85;
    const side = mesh(new THREE.BoxGeometry(0.0034, 0.0034, 0.13), metal, s * 0.11, 0.018, -0.068);
    side.rotation.y = s * 0.28;
    head.add(ear, lens, side);
  }
  head.add(mesh(new THREE.BoxGeometry(0.018, 0.0032, 0.0032), metal, 0, 0.022, -0.135));

  // a thick head of curls: fuller on top, shorter at the sides
  const base = mesh(new THREE.SphereGeometry(0.121, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.4), hair, 0, 0.014, 0.008);
  base.scale.set(1, 1.12, 1.08);
  base.rotation.x = 0.28;
  const nape = mesh(new THREE.SphereGeometry(0.119, 24, 16, -0.1, Math.PI + 0.2, Math.PI * 0.32, Math.PI * 0.36), hair, 0, 0.004, 0.008);
  nape.scale.set(1.02, 1.08, 1.07);
  head.add(base, nape);
  const curl = new THREE.TorusGeometry(0.018, 0.011, 8, 14);
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < 190; i++) {
    const up = 1 - (i / 190) * 1.25; // 1 = crown, negative = towards the nape
    const ring = Math.sqrt(Math.max(0, 1 - up * up));
    const a = i * golden;
    const x = Math.cos(a) * ring;
    const z = Math.sin(a) * ring;
    if (z < -0.35 && up < 0.62) continue; // keep the face clear
    if (up < 0.15 && z < 0.1) continue; // ears and sideburn line
    const fluff = up > 0.45 ? 1.22 : 1.04;
    const c = mesh(curl, hair, x * 0.108 * fluff, up * 0.128 * fluff + 0.014, z * 0.116 * fluff + 0.006);
    c.rotation.set(i * 1.7, i * 2.3, i * 0.9);
    head.add(c);
  }
  // curls falling over the forehead
  for (let i = 0; i < 14; i++) {
    const c = mesh(curl, hair, -0.075 + (i % 7) * 0.025, 0.11 + (i % 3) * 0.012, -0.078 - (i > 6 ? 0.016 : 0));
    c.rotation.set(i, i * 2, i * 3);
    head.add(c);
  }
  return { head, eyes, brows };
}

/** ink outline around the big shapes, like a drawn character */
function outline(root) {
  const shapes = [];
  root.traverse((o) => {
    if (!o.isMesh) return;
    const p = o.geometry.parameters ?? {};
    const big = o.geometry.type === 'LatheGeometry' || (p.radius ?? 0) >= 0.055 || Math.max(p.radiusTop ?? 0, p.radiusBottom ?? 0) >= 0.04;
    if (big && o.geometry.type !== 'TorusGeometry' && (p.thetaLength === undefined || p.thetaLength >= Math.PI)) shapes.push(o);
  });
  for (const shapeMesh of shapes) {
    const edge = new THREE.Mesh(shapeMesh.geometry, ink);
    edge.scale.setScalar(1.055);
    edge.userData.ink = true;
    shapeMesh.add(edge);
  }
}

function makeArm(side) {
  const shoulder = new THREE.Group();
  shoulder.position.set(side * 0.215, 1.43, 0);
  shoulder.add(ball(0.078, jacket, 0, -0.01, 0), tube(0.072, 0.058, 0.3, jacket));
  const elbow = new THREE.Group();
  elbow.position.y = -0.3;
  // full blazer sleeve with an ivory shirt cuff
  elbow.add(ball(0.058, jacket, 0, 0, 0), tube(0.056, 0.042, 0.22, jacket));
  elbow.add(mesh(new THREE.CylinderGeometry(0.037, 0.035, 0.036, 18), ivory, 0, -0.235, 0));
  if (side < 0) elbow.add(mesh(new THREE.CylinderGeometry(0.037, 0.037, 0.022, 18), metal, 0, -0.262, 0));
  const hand = new THREE.Group();
  hand.position.y = -0.27;
  const palm = ball(0.038, skin, 0, -0.035, 0);
  palm.scale.set(0.6, 1.15, 0.95);
  hand.add(palm);
  for (let i = 0; i < 4; i++) hand.add(mesh(new THREE.CapsuleGeometry(0.0085, 0.032, 4, 8), skin, 0, -0.088, -0.024 + i * 0.016));
  const thumb = mesh(new THREE.CapsuleGeometry(0.01, 0.028, 4, 8), skin, -side * 0.012, -0.045, -0.036);
  thumb.rotation.x = 0.55;
  hand.add(thumb);
  elbow.add(hand);
  shoulder.add(elbow);
  return { shoulder, elbow, hand };
}

function makeLeg(side) {
  const hip = new THREE.Group();
  hip.position.set(side * 0.095, 0.93, 0);
  hip.add(ball(0.088, trousers, 0, 0, 0), tube(0.088, 0.064, 0.43, trousers));
  const knee = new THREE.Group();
  knee.position.y = -0.43;
  knee.add(ball(0.064, trousers, 0, 0, 0), tube(0.064, 0.05, 0.4, trousers));
  const ankle = new THREE.Group();
  ankle.position.y = -0.42;
  const upper = mesh(new THREE.CapsuleGeometry(0.056, 0.13, 6, 14), shoeTop, 0, -0.012, -0.045);
  upper.rotation.x = Math.PI / 2;
  upper.scale.set(1, 1, 0.78);
  ankle.add(upper, mesh(new THREE.BoxGeometry(0.118, 0.032, 0.262), sole, 0, -0.056, -0.045));
  knee.add(ankle);
  hip.add(knee);
  return { hip, knee, ankle };
}

export function createPerson() {
  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);

  // tailored blazer over an ivory shirt, teal tie and pocket square
  const torso = shape([[0.001, 0.88], [0.168, 0.91], [0.165, 1.02], [0.153, 1.13], [0.18, 1.27], [0.208, 1.38], [0.192, 1.455], [0.11, 1.5], [0.001, 1.51]], jacket, 0.68);
  const hips = shape([[0.001, 0.84], [0.14, 0.87], [0.155, 0.93], [0.001, 0.93]], trousers, 0.7);
  const neck = mesh(new THREE.CylinderGeometry(0.052, 0.062, 0.12, 18), skin, 0, 1.54, -0.004);
  body.add(torso, hips, neck);
  const front = mesh(new THREE.ConeGeometry(0.075, 0.27, 3), ivory, 0, 1.37, -0.117);
  front.rotation.x = Math.PI + 0.08;
  front.scale.z = 0.22;
  const tie = mesh(new THREE.BoxGeometry(0.028, 0.21, 0.008), accent, 0, 1.365, -0.134);
  tie.rotation.x = -0.07;
  body.add(front, tie, ball(0.019, accent, 0, 1.462, -0.128));
  for (const s of [-1, 1]) {
    const collar = mesh(new THREE.BoxGeometry(0.058, 0.026, 0.014), ivory, s * 0.045, 1.487, -0.1);
    collar.rotation.set(0.45, s * -0.3, s * 0.7);
    const fold = mesh(new THREE.BoxGeometry(0.042, 0.25, 0.014), lapel, s * 0.062, 1.355, -0.121);
    fold.rotation.set(-0.07, s * -0.25, s * -0.24);
    body.add(collar, fold);
  }
  body.add(mesh(new THREE.BoxGeometry(0.05, 0.022, 0.012), accent, -0.11, 1.34, -0.118));
  for (let i = 0; i < 2; i++) body.add(ball(0.011, lapel, 0.012, 1.17 - i * 0.085, -0.114));

  const { head, eyes, brows } = makeHead();
  head.position.set(0, 1.69, -0.008);
  head.scale.setScalar(1.2); // a slightly bigger head reads as animation, not mannequin
  body.add(head);
  const arms = [makeArm(-1), makeArm(1)];
  const legs = [makeLeg(-1), makeLeg(1)];
  body.add(...arms.map((a) => a.shoulder), ...legs.map((l) => l.hip));

  outline(group);
  group.traverse((o) => {
    if (o.isMesh && !o.userData.ink) o.castShadow = o.receiveShadow = true;
  });
  compactAll(group);

  let phase = 0;
  let now = 0;
  let waveUntil = 0;
  let stride = 0;
  let pose = 'stand';
  return {
    group,
    /** step timing, so someone walking alongside can keep in step */
    get phase() {
      return phase;
    },
    /** world position of the shoulder of the hand he gives (his left) */
    shoulderPoint(out) {
      return arms[0].shoulder.getWorldPosition(out);
    },
    /** put the left palm exactly on `target` */
    holdAt(target) {
      reach(arms[0], 0.3, 0.305, target);
    },
    /** say hello for a few seconds (stops as soon as he walks) */
    wave(seconds = 2.6) {
      waveUntil = now + seconds;
    },
    get pose() {
      return pose;
    },
    /** 'stand', 'sit' (on a chair) or 'sleep' (lying on the back, head towards the person's +z) */
    setPose(next) {
      pose = next;
      body.rotation.set(0, 0, 0);
      body.position.set(0, 0, 0);
      head.rotation.set(0, 0, 0);
      stride = 0;
    },
    /** `speed` in units per second; 0 stands still, breathes and glances around */
    animate(dt, speed, t, holding = false) {
      now = t;
      const breath = Math.sin(t * 1.7);
      // blink every few seconds; eyes stay shut while asleep
      const blink = pose === 'sleep' ? 0.1 : t % 3.4 < 0.13 ? 0.12 : 1;
      for (const eye of eyes) eye.scale.y = blink;
      for (const arm of arms) arm.elbow.rotation.set(0, 0, 0);
      if (pose !== 'stand') {
        const sit = pose === 'sit';
        legs.forEach((leg, i) => {
          leg.hip.rotation.x = sit ? 1.55 : (i ? 0.02 : 0.06);
          leg.knee.rotation.x = sit ? -1.5 : -0.05;
          leg.ankle.rotation.x = sit ? 0 : 0.5;
        });
        arms.forEach((arm, i) => {
          arm.shoulder.rotation.set(sit ? 0.28 : 0.05, 0, (i ? 1 : -1) * (sit ? 0.16 : 0.12));
          arm.elbow.rotation.x = sit ? 0.95 : 0.12;
        });
        if (sit) {
          body.position.y = -0.34;
          body.rotation.x = 0.1;
          head.rotation.y = Math.sin(t * 0.35) * 0.3;
        } else {
          body.rotation.x = Math.PI / 2;
          head.rotation.z = 0.12;
        }
        torso.scale.x = 1 + breath * 0.012;
        torso.scale.z = 0.68 * (1 + Math.sin(t * 1.1) * (sit ? 0.01 : 0.035));
        return;
      }
      torso.scale.z = 0.68;
      const moving = speed > 0.15;
      stride += ((moving ? Math.min(1, speed / 3.2) : 0) - stride) * Math.min(1, dt * 8);
      phase += dt * (moving ? 2.4 + speed * 1.35 : 0);
      const run = THREE.MathUtils.clamp((speed - 3.5) / 2, 0, 1);
      legs.forEach((leg, i) => {
        const p = phase + i * Math.PI;
        leg.hip.rotation.x = Math.sin(p) * (0.48 + run * 0.28) * stride;
        // the knee folds while the leg swings forward, and stays nearly straight under load
        leg.knee.rotation.x = -(Math.max(0, Math.cos(p)) * (0.95 + run * 0.6) + 0.06) * stride;
        leg.ankle.rotation.x = Math.sin(p - 0.6) * 0.22 * stride;
      });
      arms.forEach((arm, i) => {
        const p = phase + (1 - i) * Math.PI; // opposite the leg on the same side
        arm.shoulder.rotation.set(Math.sin(p) * (0.38 + run * 0.35) * stride, 0, (i ? 1 : -1) * 0.085);
        arm.elbow.rotation.x = 0.16 + (0.22 + run * 0.9) * stride + Math.max(0, Math.sin(p)) * 0.3 * stride;
      });
      body.position.y = (Math.abs(Math.cos(phase)) - 0.7) * 0.045 * stride + breath * 0.003 * (1 - stride);
      body.rotation.x = -(0.04 + run * 0.12) * stride;
      body.rotation.y = Math.sin(phase) * 0.05 * stride;
      torso.scale.x = 1 + breath * 0.006;
      head.rotation.y = moving ? -body.rotation.y : Math.sin(t * 0.45) * 0.16;
      head.rotation.x = moving ? 0 : Math.sin(t * 0.7) * 0.025;
      head.rotation.z = 0;
      for (const brow of brows) brow.position.y = 0.055;
      if (moving) waveUntil = 0;
      if (holding) waveUntil = 0; // the left hand is busy; holdAt() places it
      if (t < waveUntil) {
        // raise the right hand and wave, tilt the head, lift the eyebrows
        arms[1].shoulder.rotation.set(0.15, 0, 1.75);
        arms[1].elbow.rotation.x = 0;
        arms[1].elbow.rotation.z = 1.25 + Math.sin(t * 10) * 0.4;
        head.rotation.z = -0.12;
        for (const brow of brows) brow.position.y = 0.064;
      }
    },
  };
}
