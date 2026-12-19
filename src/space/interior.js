// Standing inside the Sun or a black hole: a glowing platform floating in the middle of it, with a person
// (the same character as in the Mr. Robot world) you can walk around and look out from.
// The black hole has a glowing gate at the edge of the platform that leads to the multiverse.
import * as THREE from 'three';
import { createPerson } from '../robot/person.js';
import { diskMaterial, glowTexture } from './planets.js';
import { NEON } from './data.js';

const LIMIT = 14.5; // how far from the middle of the platform you can walk

function plasmaMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    vertexShader: 'varying vec3 vP; void main() { vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uTime; varying vec3 vP;
      float h(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
      float n(vec3 p) { vec3 i = floor(p); vec3 f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(h(i), h(i + vec3(1,0,0)), f.x), mix(h(i + vec3(0,1,0)), h(i + vec3(1,1,0)), f.x), f.y),
                   mix(mix(h(i + vec3(0,0,1)), h(i + vec3(1,0,1)), f.x), mix(h(i + vec3(0,1,1)), h(i + vec3(1,1,1)), f.x), f.y), f.z); }
      void main() {
        vec3 p = vP * 4.0; float t = uTime * 0.18;
        float a = n(p + vec3(t, 0.0, 0.0)) * 0.55 + n(p * 2.1 - vec3(0.0, t * 1.3, 0.0)) * 0.3 + n(p * 4.3 + vec3(0.0, 0.0, t * 2.0)) * 0.15;
        vec3 col = mix(vec3(0.9, 0.1, 0.18), vec3(1.0, 0.75, 0.32), smoothstep(0.25, 0.8, a));
        gl_FragColor = vec4(col * (0.26 + a * 0.5), 1.0);
      }`,
    side: THREE.BackSide,
  });
}

export function createInterior(kind) {
  const sun = kind === 'sun';
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#000000');
  const accent = sun ? NEON.amber : NEON.magenta;
  const animate = [];
  const seed = (i, k) => {
    const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
    return s - Math.floor(s);
  };

  if (sun) {
    const dome = new THREE.Mesh(new THREE.SphereGeometry(320, 48, 32), plasmaMaterial());
    scene.add(dome);
    animate.push((dt, t) => (dome.material.uniforms.uTime.value = t));
    // loops of fire rising out of the plasma
    for (let i = 0; i < 7; i++) {
      const arc = new THREE.Mesh(
        new THREE.TorusGeometry(26 + seed(i, 1) * 30, 0.9, 8, 64, Math.PI * (0.7 + seed(i, 2) * 0.4)),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(1.9, 0.8, 0.28), toneMapped: false }),
      );
      const a = (i / 7) * Math.PI * 2;
      arc.position.set(Math.cos(a) * (70 + seed(i, 3) * 50), -8, Math.sin(a) * (70 + seed(i, 3) * 50));
      arc.rotation.set(0, a + Math.PI / 2, 0);
      scene.add(arc);
      animate.push((dt, t) => (arc.rotation.z = Math.sin(t * 0.4 + i) * 0.12));
    }
    // sparks drifting upward
    const count = 420;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) pos.set([(seed(i, 4) - 0.5) * 180, seed(i, 5) * 70 - 10, (seed(i, 6) - 0.5) * 180], i * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const sparks = new THREE.Points(geo, new THREE.PointsMaterial({ color: new THREE.Color(2, 1.1, 0.4), size: 2.4, sizeAttenuation: false, toneMapped: false }));
    scene.add(sparks);
    animate.push((dt) => {
      const p = geo.attributes.position;
      for (let i = 0; i < count; i++) {
        let y = p.getY(i) + dt * (3 + (i % 5));
        if (y > 60) y = -10;
        p.setY(i, y);
      }
      p.needsUpdate = true;
    });
    scene.add(new THREE.PointLight('#ffb070', 3.2, 0, 0).translateY(30));
  } else {
    // a black hole seen from inside: stars, the accretion disk all around, and the dark core ahead
    const count = 1600;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const u = seed(i, 7) * 2 - 1;
      const a = seed(i, 8) * Math.PI * 2;
      const s = Math.sqrt(1 - u * u);
      pos.set([Math.cos(a) * s * 270, u * 270, Math.sin(a) * s * 270], i * 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    scene.add(new THREE.Points(geo, new THREE.PointsMaterial({ color: '#cfe0ff', size: 2, sizeAttenuation: false, toneMapped: false })));
    const material = diskMaterial(48, 200);
    const disk = new THREE.Mesh(new THREE.RingGeometry(48, 200, 160, 1), material);
    disk.rotation.x = -Math.PI / 2 + 0.1;
    disk.position.y = -5;
    scene.add(disk);
    animate.push((dt, t) => (material.uniforms.uTime.value = t));
    const core = new THREE.Group();
    core.position.set(0, 44, -170);
    core.add(new THREE.Mesh(new THREE.SphereGeometry(14, 32, 24), new THREE.MeshBasicMaterial({ color: '#000' })));
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture('rgba(255,255,255,0)', 'rgba(255,170,90,0.85)'), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false }));
    halo.scale.setScalar(120);
    halo.position.z = -1;
    core.add(halo);
    scene.add(core);
    scene.add(new THREE.PointLight('#ff6fd0', 1.8, 80, 1.6).translateY(8));
  }

  // the platform: dark glass with a neon polar grid and rim
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(16, 17.2, 0.6, 64),
    new THREE.MeshStandardMaterial({ color: '#0a1120', roughness: 0.35, metalness: 0.6, emissive: '#06142a', emissiveIntensity: 0.8 }),
  );
  base.position.y = -0.3;
  scene.add(base);
  const grid = new THREE.PolarGridHelper(15.6, 12, 8, 64, new THREE.Color(accent), new THREE.Color('#12304a'));
  grid.position.y = 0.03;
  scene.add(grid);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(16.2, 0.14, 8, 96), new THREE.MeshBasicMaterial({ color: new THREE.Color(accent).multiplyScalar(2), toneMapped: false }));
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.05;
  scene.add(rim);
  scene.add(new THREE.HemisphereLight('#6fb0ff', '#201020', 0.55));

  // the gate out of the black hole
  let gate = null;
  if (!sun) {
    gate = new THREE.Group();
    gate.position.set(0, 0, -11);
    const frame = new THREE.Mesh(new THREE.TorusGeometry(3.4, 0.24, 12, 48), new THREE.MeshBasicMaterial({ color: new THREE.Color(NEON.cyan).multiplyScalar(2.2), toneMapped: false }));
    frame.position.y = 3.6;
    const veil = new THREE.Mesh(
      new THREE.CircleGeometry(3.2, 40),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(NEON.magenta).multiplyScalar(1.4), transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false }),
    );
    veil.position.y = 3.6;
    gate.add(frame, veil);
    scene.add(gate);
    animate.push((dt, t) => {
      veil.scale.setScalar(0.92 + Math.sin(t * 3) * 0.08);
      frame.rotation.z = t * 0.4;
    });
  }

  const person = createPerson();
  scene.add(person.group);
  const v = { x: 0, z: 7, heading: 0, speed: 0 };
  let portalNear = false;
  const fwd = new THREE.Vector3();
  const desired = new THREE.Vector3();
  const look = new THREE.Vector3();
  let clock = 0;

  return {
    scene,
    kind,
    get portalNear() {
      return portalNear;
    },
    update(dt, input) {
      clock += dt;
      v.heading += input.steer * dt * 2.2;
      const target = input.thrust * (input.boost ? 5.6 : 3.2);
      v.speed += (target - v.speed) * Math.min(1, dt * 8);
      v.x += -Math.sin(v.heading) * v.speed * dt;
      v.z += -Math.cos(v.heading) * v.speed * dt;
      const r = Math.hypot(v.x, v.z);
      if (r > LIMIT) {
        v.x *= LIMIT / r;
        v.z *= LIMIT / r;
      }
      person.group.position.set(v.x, 0, v.z);
      person.group.rotation.y = v.heading;
      person.animate(dt, Math.abs(v.speed), clock, false);
      for (const fn of animate) fn(dt, clock);
      portalNear = !!gate && Math.hypot(v.x - gate.position.x, v.z - gate.position.z) < 4.8;
    },
    followWith(camera, dt, snap = false) {
      fwd.set(-Math.sin(v.heading), 0, -Math.cos(v.heading));
      desired.set(v.x, 3.4, v.z).addScaledVector(fwd, -7.5);
      if (snap) camera.position.copy(desired);
      else camera.position.lerp(desired, 1 - Math.exp(-dt * 5));
      camera.up.set(0, 1, 0);
      look.set(v.x, 1.6, v.z).addScaledVector(fwd, 4);
      camera.lookAt(look);
    },
    dispose() {
      scene.traverse((o) => {
        o.geometry?.dispose();
        const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
        for (const m of mats) {
          m.map?.dispose();
          m.dispose();
        }
      });
    },
  };
}
