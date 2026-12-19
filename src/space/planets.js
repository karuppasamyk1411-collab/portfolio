// Builds the space scene: the Sun, every planet (dressed in neon grids and glowing atmospheres), the rings,
// an asteroid belt, a starfield and the ship. Planet textures are drawn on canvases, a few per frame, so loading stays quick.
import * as THREE from 'three';
import { PLANETS, SOLAR, SUN, NEON, BLACKHOLE } from './data.js';

/* ───────── noise (3D, so textures wrap around a sphere with no seam) ───────── */
const cell = (x, y, z) => {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
function noise3(x, y, z) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const zi = Math.floor(z);
  const u = x - xi;
  const v = y - yi;
  const w = z - zi;
  const su = u * u * (3 - 2 * u);
  const sv = v * v * (3 - 2 * v);
  const sw = w * w * (3 - 2 * w);
  const l = (a, b, t) => a + (b - a) * t;
  return l(
    l(l(cell(xi, yi, zi), cell(xi + 1, yi, zi), su), l(cell(xi, yi + 1, zi), cell(xi + 1, yi + 1, zi), su), sv),
    l(l(cell(xi, yi, zi + 1), cell(xi + 1, yi, zi + 1), su), l(cell(xi, yi + 1, zi + 1), cell(xi + 1, yi + 1, zi + 1), su), sv),
    sw,
  );
}
export function fbm3(x, y, z, octaves = 4) {
  let amp = 0.5;
  let freq = 1;
  let sum = 0;
  for (let i = 0; i < octaves; i++) {
    sum += amp * noise3(x * freq, y * freq, z * freq);
    freq *= 2;
    amp *= 0.5;
  }
  return sum / 0.97;
}

const rgb = (hex) => new THREE.Color(hex);
/** blend along a list of colours, t from 0 to 1 */
function ramp(colors, t, out = new THREE.Color()) {
  const x = Math.min(0.9999, Math.max(0, t)) * (colors.length - 1);
  const i = Math.floor(x);
  return out.copy(colors[i]).lerp(colors[i + 1], x - i);
}

/* ───────── planet textures ───────── */
let seedCounter = 1;

function planetTexture(def) {
  const W = def.radius < 6 ? 256 : 512; // small worlds need fewer pixels
  const H = W / 2;
  const seed = (seedCounter += 7.31);
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  const image = ctx.createImageData(W, H);
  const colors = (def.palette ?? []).map(rgb);
  const c = new THREE.Color();
  const sea = [rgb('#041a4a'), rgb('#0b3f8f'), rgb('#2a7fd0')];
  const land = [rgb('#1b5a34'), rgb('#3f8a4a'), rgb('#9a8a52'), rgb('#e8e8e0')];
  for (let y = 0; y < H; y++) {
    const lat = (y / H - 0.5) * Math.PI;
    const ny = Math.sin(lat);
    const ring = Math.cos(lat);
    for (let x = 0; x < W; x++) {
      const lon = (x / W) * Math.PI * 2;
      const nx = ring * Math.cos(lon);
      const nz = ring * Math.sin(lon);
      let n;
      if (def.kind === 'rock') {
        n = fbm3(nx * 3 + seed, ny * 3, nz * 3, 5);
        ramp(colors, n * 1.25 - 0.1, c);
      } else if (def.kind === 'earth') {
        n = fbm3(nx * 2.4 + seed, ny * 2.4, nz * 2.4, 5);
        if (n < 0.5) ramp(sea, (n - 0.2) / 0.3, c);
        else ramp(land, (n - 0.5) / 0.3 + (Math.abs(ny) > 0.82 ? 1 : 0), c);
        const cloud = fbm3(nx * 4 + seed + 11, ny * 4, nz * 4, 4);
        if (cloud > 0.58) c.lerp(rgb('#ffffff'), Math.min(0.75, (cloud - 0.58) * 4));
      } else if (def.kind === 'gas') {
        const warp = fbm3(nx * 2 + seed, ny * 5, nz * 2, 4);
        const band = Math.sin((ny * 0.5 + 0.5) * Math.PI * 11 + warp * 5) * 0.5 + 0.5;
        ramp(colors, band * 0.7 + warp * 0.3, c);
      } else if (def.kind === 'ice') {
        n = fbm3(nx * 2 + seed, ny * 3.5, nz * 2, 4);
        ramp(colors, n * 1.2 + Math.sin(ny * 9) * 0.12, c);
      } else {
        // a neon world: dark glass with a faint glow
        n = fbm3(nx * 3 + seed, ny * 3, nz * 3, 4);
        c.set('#050a1c').lerp(rgb(def.neon), n * 0.22);
      }
      const i = (y * W + x) * 4;
      image.data[i] = c.r * 255;
      image.data[i + 1] = c.g * 255;
      image.data[i + 2] = c.b * 255;
      image.data[i + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);

  if (def.kind === 'rock') {
    for (let i = 0; i < 46; i++) {
      const cx = ((i * 97.3 + seed * 13) % W);
      const cy = 12 + ((i * 53.1 + seed * 7) % (H - 24));
      const r = 2 + ((i * 7) % 9);
      ctx.strokeStyle = 'rgba(0,0,0,0.35)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  if (def.storm) {
    const g = ctx.createRadialGradient(W * 0.62, H * 0.62, 0, W * 0.62, H * 0.62, 26);
    g.addColorStop(0, def.id === 'neptune' ? 'rgba(10,20,90,0.9)' : 'rgba(181,83,46,0.9)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(W * 0.62 - 30, H * 0.62 - 30, 60, 60);
  }

  // the cyber layer: a neon latitude and longitude grid, and a few glowing nodes, on every world
  const neon = def.neon;
  const strong = def.kind === 'neon';
  ctx.strokeStyle = neon;
  ctx.globalAlpha = strong ? 0.6 : 0.2;
  ctx.lineWidth = strong ? 1.6 : 1;
  for (let i = 1; i < 12; i++) {
    ctx.beginPath();
    ctx.moveTo(0, (H / 12) * i);
    ctx.lineTo(W, (H / 12) * i);
    ctx.stroke();
  }
  for (let i = 0; i < 16; i++) {
    ctx.beginPath();
    ctx.moveTo((W / 16) * i, 0);
    ctx.lineTo((W / 16) * i, H);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = neon;
  ctx.shadowColor = neon;
  ctx.shadowBlur = 6;
  for (let i = 0; i < (strong ? 70 : 22); i++) {
    ctx.fillRect(((i * 211.7 + seed * 31) % W), ((i * 89.3 + seed * 17) % H), 2, 2);
  }
  ctx.shadowBlur = 0;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/* ───────── pieces ───────── */
export function glowTexture(inner, outer) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  g.addColorStop(0, inner);
  g.addColorStop(0.25, outer);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function atmosphere(radius, color, strength = 1) {
  const material = new THREE.ShaderMaterial({
    uniforms: { c: { value: new THREE.Color(color) }, k: { value: strength } },
    vertexShader: `varying vec3 n; varying vec3 v;
      void main() { n = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position, 1.0); v = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform vec3 c; uniform float k; varying vec3 n; varying vec3 v;
      void main() { float f = pow(1.0 - abs(dot(n, v)), 3.0); gl_FragColor = vec4(c * f * k * 2.0, f * k); }`,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  return new THREE.Mesh(new THREE.SphereGeometry(radius * 1.13, 48, 32), material);
}

function ringMesh(def) {
  const { inner, outer, faint, neon } = def.rings;
  const size = 512;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  const mid = size / 2;
  const from = (inner / outer) * mid;
  for (let r = from; r < mid; r += 1) {
    const t = (r - from) / (mid - from);
    const n = fbm3(r * 0.09, 3.1, 7.7, 3);
    const a = (neon ? 0.22 : faint ? 0.18 : 0.55) * (0.25 + n) * Math.sin(Math.min(1, t * 1.15) * Math.PI) ** 0.5;
    ctx.strokeStyle = neon ? (n > 0.55 ? NEON.magenta : NEON.cyan) : def.palette[Math.floor(n * def.palette.length) % def.palette.length];
    ctx.globalAlpha = Math.min(0.9, a * 1.6);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(mid, mid, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(
    new THREE.RingGeometry(def.radius * inner, def.radius * outer, 128),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide, depthWrite: false, toneMapped: false }),
  );
  mesh.rotation.x = -Math.PI / 2 + (def.id === 'uranus' ? 1.2 : 0.42);
  return mesh;
}

export function labelSprite(text, color) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 96;
  const ctx = c.getContext('2d');
  ctx.font = '700 44px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = color;
  ctx.shadowBlur = 16;
  ctx.fillStyle = color;
  ctx.fillText(`[ ${text.toUpperCase()} ]`, 256, 48);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false }));
  sprite.scale.set(5.33, 1, 1);
  return sprite;
}

function starfield() {
  const count = 3600;
  const pos = new Float32Array(count * 3);
  const col = new Float32Array(count * 3);
  const tints = [rgb('#ffffff'), rgb(NEON.cyan), rgb(NEON.magenta), rgb('#cfd8ff')];
  const c = new THREE.Color();
  for (let i = 0; i < count; i++) {
    const u = Math.random() * 2 - 1;
    const a = Math.random() * Math.PI * 2;
    const s = Math.sqrt(1 - u * u);
    const r = 3200 + Math.random() * 400;
    pos.set([Math.cos(a) * s * r, u * r, Math.sin(a) * s * r], i * 3);
    c.copy(tints[Math.floor(Math.random() * tints.length)]).multiplyScalar(0.55 + Math.random() * 0.8);
    col.set([c.r, c.g, c.b], i * 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const dot = document.createElement('canvas');
  dot.width = dot.height = 32;
  const dctx = dot.getContext('2d');
  const dg = dctx.createRadialGradient(16, 16, 0, 16, 16, 16);
  dg.addColorStop(0, '#fff');
  dg.addColorStop(0.35, 'rgba(255,255,255,0.7)');
  dg.addColorStop(1, 'rgba(255,255,255,0)');
  dctx.fillStyle = dg;
  dctx.fillRect(0, 0, 32, 32);
  const stars = new THREE.Points(
    geo,
    new THREE.PointsMaterial({ size: 3.2, map: new THREE.CanvasTexture(dot), transparent: true, depthWrite: false, sizeAttenuation: false, vertexColors: true, fog: false, toneMapped: false }),
  );
  // soft neon nebulae far away, for depth
  const group = new THREE.Group();
  group.add(stars);
  const clouds = [
    [NEON.magenta, -2200, 600, -2300, 2400], [NEON.cyan, 2300, -300, -2000, 2600], [NEON.violet, 600, 900, 2600, 2200], [NEON.cyan, -2500, -500, 1500, 2000],
  ];
  const tex = glowTexture('rgba(255,255,255,0.35)', 'rgba(255,255,255,0.08)');
  for (const [color, x, y, z, size] of clouds) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    s.position.set(x, y, z);
    s.scale.setScalar(size);
    group.add(s);
  }
  return group;
}

/** the asteroid belt between Mars and Jupiter */
function asteroidBelt() {
  const count = 520;
  const mesh = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(1, 0),
    new THREE.MeshStandardMaterial({ color: '#3a4254', roughness: 1, emissive: NEON.cyan, emissiveIntensity: 0.08, flatShading: true }),
    count,
  );
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = 408 + Math.random() * 34;
    const s = 0.6 + Math.random() * 2.2;
    e.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
    q.setFromEuler(e);
    m.compose(new THREE.Vector3(Math.cos(a) * r, (Math.random() - 0.5) * 14, Math.sin(a) * r), q, new THREE.Vector3(s, s * (0.6 + Math.random() * 0.6), s));
    mesh.setMatrixAt(i, m);
  }
  return mesh;
}

function orbitLine(radius, color) {
  const pts = [];
  for (let i = 0; i <= 160; i++) {
    const a = (i / 160) * Math.PI * 2;
    pts.push(new THREE.Vector3(Math.cos(a) * radius, 0, Math.sin(a) * radius));
  }
  return new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.13, fog: false }));
}

/* ───────── the ship: a heavy stealth jet with swept wings, twin engines and a glass canopy (an original design) ───────── */
export function createShip() {
  const group = new THREE.Group();
  const hull = new THREE.MeshStandardMaterial({ color: '#4a5568', roughness: 0.45, metalness: 0.3, emissive: '#0b2a42', emissiveIntensity: 0.9, flatShading: true });
  const plate = new THREE.MeshStandardMaterial({ color: '#2a3342', roughness: 0.5, metalness: 0.3, emissive: '#071a2a', emissiveIntensity: 0.6, flatShading: true });
  const fill = new THREE.PointLight('#8fdcff', 2.2, 40, 2); // a soft cool light so the hull always reads against the dark
  fill.position.set(0, 6, 3);
  group.add(fill);
  const trim = new THREE.LineBasicMaterial({ color: new THREE.Color(NEON.cyan).multiplyScalar(1.7), toneMapped: false, transparent: true, opacity: 0.8 });
  const edged = (geo, material, x, y, z, rx = 0, ry = 0, rz = 0) => {
    const m = new THREE.Mesh(geo, material);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    m.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo, 25), trim));
    group.add(m);
    return m;
  };

  // the main body: a swept-wing planform, extruded into a thick, bevelled shape (nose points down -Z)
  const s = new THREE.Shape();
  s.moveTo(0, -6.2);
  s.lineTo(0.8, -4.2);
  s.lineTo(1.4, -1.6);
  s.lineTo(5.4, 1.6);
  s.lineTo(5.6, 3.0);
  s.lineTo(2.8, 2.7);
  s.lineTo(1.6, 3.9);
  s.lineTo(0, 3.4);
  s.lineTo(-1.6, 3.9);
  s.lineTo(-2.8, 2.7);
  s.lineTo(-5.6, 3.0);
  s.lineTo(-5.4, 1.6);
  s.lineTo(-1.4, -1.6);
  s.lineTo(-0.8, -4.2);
  s.closePath();
  const body = new THREE.ExtrudeGeometry(s, { depth: 0.55, bevelEnabled: true, bevelThickness: 0.22, bevelSize: 0.22, bevelSegments: 2 });
  body.rotateX(Math.PI / 2);
  body.translate(0, 0.3, 0);
  edged(body, hull, 0, 0, 0);

  // spine and cockpit
  edged(new THREE.BoxGeometry(1.2, 0.5, 5.2), plate, 0, 0.62, 0.9);
  const canopy = new THREE.Mesh(
    new THREE.SphereGeometry(0.62, 20, 12),
    new THREE.MeshStandardMaterial({ color: '#031722', roughness: 0.05, metalness: 0.9, emissive: NEON.cyan, emissiveIntensity: 0.55 }),
  );
  canopy.scale.set(0.9, 0.55, 2.0);
  canopy.position.set(0, 0.82, -2.7);
  group.add(canopy);

  // twin engines with glowing intakes, stabiliser fins and wing-mounted thruster pods
  for (const side of [-1, 1]) {
    edged(new THREE.CylinderGeometry(0.62, 0.74, 3.2, 16), plate, side * 1.7, 0.45, 2.4, Math.PI / 2);
    const core = new THREE.Mesh(new THREE.CircleGeometry(0.5, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color('#9fe9ff').multiplyScalar(2.4), toneMapped: false }));
    core.position.set(side * 1.7, 0.45, 4.02);
    group.add(core);
    edged(new THREE.BoxGeometry(0.12, 1.5, 1.7), hull, side * 2.0, 1.15, 3.0, 0, 0, side * 0.32);
    edged(new THREE.BoxGeometry(1.1, 0.4, 1.8), plate, side * 3.7, -0.12, 1.3);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), new THREE.MeshBasicMaterial({ color: side > 0 ? NEON.green : NEON.red, toneMapped: false }));
    tip.position.set(side * 5.55, 0.25, 2.9);
    group.add(tip);
    const pod = new THREE.Mesh(new THREE.CircleGeometry(0.34, 14), new THREE.MeshBasicMaterial({ color: new THREE.Color(NEON.magenta).multiplyScalar(1.8), side: THREE.DoubleSide, toneMapped: false }));
    pod.rotation.x = Math.PI / 2;
    pod.position.set(side * 3.7, -0.34, 1.3);
    group.add(pod);
  }

  const flareTex = glowTexture('rgba(255,255,255,1)', 'rgba(255,255,255,0.35)');
  const flares = [-1, 1].map((side) => {
    const f = new THREE.Sprite(new THREE.SpriteMaterial({ map: flareTex, color: '#7fe3ff', blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false }));
    f.position.set(side * 1.7, 0.45, 4.3);
    group.add(f);
    return f;
  });
  group.scale.setScalar(0.85);
  return {
    group,
    /** engine glow, 0 to 1 */
    setThrust(v) {
      const size = 1.1 + v * 4.0;
      for (const f of flares) {
        f.scale.set(size, size, 1);
        f.material.opacity = 0.3 + v * 0.7;
      }
    },
  };
}

/** the glowing, swirling accretion disk, for any inner and outer radius */
export function diskMaterial(inner, outer) {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uIn: { value: inner }, uOut: { value: outer } },
    vertexShader: 'varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uTime; uniform float uIn; uniform float uOut; varying vec2 vP;
      float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p) { vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + vec2(1.0, 1.0)), f.x), f.y); }
      void main() {
        float r = length(vP);
        float t = clamp((r - uIn) / (uOut - uIn), 0.0, 1.0);
        float a = atan(vP.y, vP.x);
        float swirl = n(vec2(a * 2.5 + uTime * 1.2 / (t + 0.25), t * 7.0)) * 0.6 + n(vec2(a * 6.0 - uTime * 0.8 / (t + 0.3), t * 14.0)) * 0.4;
        float doppler = 0.55 + 0.9 * smoothstep(-1.0, 1.0, cos(a));
        vec3 hot = mix(vec3(1.0, 0.95, 0.8), vec3(1.0, 0.45, 0.12), smoothstep(0.0, 0.45, t));
        hot = mix(hot, vec3(0.9, 0.1, 0.6), smoothstep(0.45, 1.0, t));
        float alpha = pow(1.0 - t, 1.3) * (0.35 + 0.9 * swirl) * doppler;
        gl_FragColor = vec4(hot * alpha * 2.6, alpha);
      }`,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
}

/* ───────── the black hole: an event horizon, a glowing accretion disk and a lensed photon ring ───────── */
function createBlackHole() {
  const R = BLACKHOLE.radius;
  const group = new THREE.Group();
  group.position.set(...BLACKHOLE.pos);
  group.add(new THREE.Mesh(new THREE.SphereGeometry(R, 48, 32), new THREE.MeshBasicMaterial({ color: '#000000' })));
  const material = diskMaterial(R * 1.7, R * 5);
  const disk = new THREE.Mesh(new THREE.RingGeometry(R * 1.7, R * 5, 128, 1), material);
  disk.rotation.x = -Math.PI / 2 + 0.32;
  group.add(disk);

  // light bent around the hole: a bright ring that always faces you, as gravitational lensing does
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(128, 128, 60, 128, 128, 128);
  g.addColorStop(0, 'rgba(255,230,190,0)');
  g.addColorStop(0.22, 'rgba(255,230,190,0.95)');
  g.addColorStop(0.3, 'rgba(255,140,60,0.5)');
  g.addColorStop(1, 'rgba(255,60,160,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const ring = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false, opacity: 0.9 }));
  ring.scale.setScalar(R * 7.4);
  group.add(ring);
  const label = labelSprite(BLACKHOLE.name, NEON.magenta);
  label.position.set(0, R * 3.6, 0);
  group.add(label);
  return {
    group,
    pos: group.position,
    radius: R,
    label,
    update(t) {
      material.uniforms.uTime.value = t;
    },
  };
}

/* ───────── the whole scene ───────── */
export function buildSpace(scene) {
  scene.add(new THREE.AmbientLight('#1c2b55', 0.55));
  const sunLight = new THREE.PointLight('#ffe2b8', 2.8, 0, 0);
  scene.add(sunLight);
  scene.add(starfield());

  // the Sun: a hot core with a neon-tinted corona
  const sunMaterial = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uBoost: { value: 1 } },
    vertexShader: 'varying vec3 vP; void main() { vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uTime; uniform float uBoost; varying vec3 vP;
      float h(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
      float n(vec3 p) { vec3 i = floor(p); vec3 f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(h(i), h(i + vec3(1,0,0)), f.x), mix(h(i + vec3(0,1,0)), h(i + vec3(1,1,0)), f.x), f.y),
                   mix(mix(h(i + vec3(0,0,1)), h(i + vec3(1,0,1)), f.x), mix(h(i + vec3(0,1,1)), h(i + vec3(1,1,1)), f.x), f.y), f.z); }
      void main() {
        vec3 p = vP * 3.2; float t = uTime * 0.12;
        float a = n(p + vec3(t, 0.0, 0.0)) * 0.55 + n(p * 2.1 - vec3(0.0, t * 1.3, 0.0)) * 0.3 + n(p * 4.3 + vec3(0.0, 0.0, t * 2.0)) * 0.15;
        vec3 col = mix(vec3(1.0, 0.16, 0.22), vec3(1.0, 0.82, 0.4), smoothstep(0.25, 0.75, a));
        gl_FragColor = vec4(col * (1.5 + a * 1.4) * uBoost, 1.0);
      }`,
    side: THREE.DoubleSide, // seen from the inside too, because you can fly into the Sun
  });
  const sun = new THREE.Mesh(new THREE.SphereGeometry(SUN.radius, 64, 48), sunMaterial);
  scene.add(sun);
  const corona = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: glowTexture('rgba(255,210,150,1)', 'rgba(255,90,60,0.4)'), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false }),
  );
  corona.scale.setScalar(SUN.radius * 7);
  scene.add(corona);

  scene.add(asteroidBelt());
  const blackHole = createBlackHole();
  scene.add(blackHole.group);
  for (const p of SOLAR) scene.add(orbitLine(p.dist, p.neon));

  const bodies = [];
  const textureQueue = [];
  for (const def of PLANETS) {
    const group = new THREE.Group();
    group.position.set(...def.pos);
    const neonKind = def.kind === 'neon';
    const material = new THREE.MeshStandardMaterial({ color: '#8a96ab', roughness: 0.95, emissive: def.neon, emissiveIntensity: neonKind ? 0.5 : 0.1 });
    const sphere = new THREE.Mesh(new THREE.SphereGeometry(def.radius, 64, 48), material);
    group.add(sphere);
    group.add(atmosphere(def.radius, def.neon, neonKind ? 1.4 : 0.9));
    if (def.rings) group.add(ringMesh(def));
    const label = labelSprite(def.name, def.neon);
    label.position.set(0, def.radius * 1.55 + 3, 0);
    group.add(label);
    scene.add(group);
    const body = { def, group, sphere, label, pos: group.position, radius: def.radius, spin: 0.05 / Math.pow(def.radius, 0.3), visited: false };
    bodies.push(body);
    textureQueue.push(() => {
      const map = planetTexture(def);
      material.map = map;
      material.emissiveMap = map;
      material.color.set('#ffffff');
      material.needsUpdate = true;
    });
  }

  return {
    bodies,
    sun: { pos: new THREE.Vector3(0, 0, 0), radius: SUN.radius },
    textureQueue,
    blackHole,
    /** inside the Sun the glare is dimmed so you can see the plasma, not just white */
    setInside(inside) {
      sunMaterial.uniforms.uBoost.value = inside ? 0.42 : 1;
      corona.visible = !inside;
    },
    update(dt, cameraPosition) {
      blackHole.update(performance.now() * 0.001);
      {
        const d = blackHole.pos.distanceTo(cameraPosition);
        const k = Math.min(Math.max(d * 0.03, 1), 60);
        blackHole.label.scale.set(5.33 * k * 0.6, k * 0.6, 1);
      }
      for (const b of bodies) {
        b.sphere.rotation.y += dt * b.spin;
        // labels stay readable at any range, and fade out in the far distance
        const d = b.pos.distanceTo(cameraPosition);
        const k = Math.min(Math.max(d * 0.03, 1), 40);
        b.label.scale.set(5.33 * k * 0.6, k * 0.6, 1);
        b.label.material.opacity = d > 2400 ? 0 : 1;
      }
      corona.material.opacity = 0.9 + Math.sin(performance.now() * 0.001) * 0.05;
      sunMaterial.uniforms.uTime.value = performance.now() * 0.001;
    },
  };
}
