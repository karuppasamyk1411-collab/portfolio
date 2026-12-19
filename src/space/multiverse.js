// The multiverse: a dark void full of floating bubbles, each another universe. Fly into one to step inside:
// they open the other worlds on this site, and one of them leads back to our own solar system.
import * as THREE from 'three';
import { UNIVERSES, NEON } from './data.js';
import { glowTexture, labelSprite } from './planets.js';

export const BUBBLE_RADIUS = 18;
const RING = 105;

function swirlMaterial(c1, c2) {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, c1: { value: new THREE.Color(c1) }, c2: { value: new THREE.Color(c2) } },
    vertexShader: 'varying vec3 vP; varying vec3 nrm; varying vec3 view; void main() { vP = normalize(position); nrm = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position, 1.0); view = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
    fragmentShader: `uniform float uTime; uniform vec3 c1; uniform vec3 c2; varying vec3 vP; varying vec3 nrm; varying vec3 view;
      float h(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
      float n(vec3 p) { vec3 i = floor(p); vec3 f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(h(i), h(i + vec3(1,0,0)), f.x), mix(h(i + vec3(0,1,0)), h(i + vec3(1,1,0)), f.x), f.y),
                   mix(mix(h(i + vec3(0,0,1)), h(i + vec3(1,0,1)), f.x), mix(h(i + vec3(0,1,1)), h(i + vec3(1,1,1)), f.x), f.y), f.z); }
      void main() {
        float t = uTime * 0.25;
        float a = n(vP * 3.0 + vec3(t, t * 0.6, 0.0)) * 0.6 + n(vP * 7.0 - vec3(0.0, t, t)) * 0.4;
        float rim = pow(1.0 - abs(dot(nrm, view)), 2.4);
        vec3 col = mix(c1, c2, a) * (0.55 + a * 0.9) + c2 * rim * 1.6;
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
}

export function createMultiverse() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#03010c');

  // stars in many colours, and distant nebulae
  const count = 2600;
  const pos = new Float32Array(count * 3);
  const col = new Float32Array(count * 3);
  const tints = ['#ffffff', NEON.cyan, NEON.magenta, NEON.violet, NEON.amber, NEON.green].map((c) => new THREE.Color(c));
  const c = new THREE.Color();
  for (let i = 0; i < count; i++) {
    const u = Math.random() * 2 - 1;
    const a = Math.random() * Math.PI * 2;
    const s = Math.sqrt(1 - u * u);
    const r = 700 + Math.random() * 200;
    pos.set([Math.cos(a) * s * r, u * r, Math.sin(a) * s * r], i * 3);
    c.copy(tints[i % tints.length]).multiplyScalar(0.5 + Math.random() * 0.9);
    col.set([c.r, c.g, c.b], i * 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  scene.add(new THREE.Points(geo, new THREE.PointsMaterial({ size: 2.6, sizeAttenuation: false, vertexColors: true, toneMapped: false })));
  const haze = glowTexture('rgba(255,255,255,0.4)', 'rgba(255,255,255,0.08)');
  for (const [color, x, y, z, size] of [[NEON.magenta, -500, 160, -480, 700], [NEON.cyan, 520, -120, -420, 760], [NEON.violet, 60, 300, 560, 700], [NEON.amber, -560, -200, 380, 520]]) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: haze, color, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false }));
    s.position.set(x, y, z);
    s.scale.setScalar(size);
    scene.add(s);
  }
  scene.add(new THREE.AmbientLight('#403060', 0.8));

  const bubbles = UNIVERSES.map((def, i) => {
    const a = (i / UNIVERSES.length) * Math.PI * 2;
    const group = new THREE.Group();
    const home = new THREE.Vector3(Math.cos(a) * RING, Math.sin(i * 1.7) * 22, Math.sin(a) * RING);
    group.position.copy(home);
    const swirl = swirlMaterial(def.color, def.color2);
    group.add(new THREE.Mesh(new THREE.SphereGeometry(BUBBLE_RADIUS, 48, 32), swirl));
    // a clear glass shell and a ring orbiting it
    group.add(
      new THREE.Mesh(
        new THREE.SphereGeometry(BUBBLE_RADIUS * 1.12, 40, 28),
        new THREE.MeshBasicMaterial({ color: def.color, transparent: true, opacity: 0.1, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.BackSide }),
      ),
    );
    const ring = new THREE.Mesh(new THREE.TorusGeometry(BUBBLE_RADIUS * 1.5, 0.16, 8, 96), new THREE.MeshBasicMaterial({ color: new THREE.Color(def.color2).multiplyScalar(2), toneMapped: false }));
    ring.rotation.x = Math.PI / 2.3;
    group.add(ring);
    const label = labelSprite(def.name, def.color);
    label.position.set(0, BUBBLE_RADIUS * 1.9, 0);
    group.add(label);
    group.add(new THREE.PointLight(def.color, 1.4, 90, 1.5));
    scene.add(group);
    return { def, group, pos: group.position, home, radius: BUBBLE_RADIUS, swirl, ring, label };
  });

  return {
    scene,
    bubbles,
    update(dt, t, cameraPosition) {
      for (const [i, b] of bubbles.entries()) {
        b.swirl.uniforms.uTime.value = t + i * 3;
        b.ring.rotation.z += dt * (0.3 + i * 0.05);
        b.pos.y = b.home.y + Math.sin(t * 0.6 + i) * 2.2;
        const d = b.pos.distanceTo(cameraPosition);
        const k = Math.min(Math.max(d * 0.028, 1), 12);
        b.label.scale.set(5.33 * k * 0.6, k * 0.6, 1);
      }
    },
  };
}
