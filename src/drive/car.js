// Cars for the long drive, at real size (metres): a long-bonnet executive saloon for Samy (a 520d-style
// four-door in metallic grey, an original model), and simpler cars, vans and lorries for the traffic.
import * as THREE from 'three';

const glow = (color, k = 3) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), toneMapped: false });

/** a side profile (z forward, y up) extruded across the width */
function profile(points, width, material) {
  const shape = new THREE.Shape(points.map(([z, y]) => new THREE.Vector2(z, y)));
  const geo = new THREE.ExtrudeGeometry(shape, { depth: width, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 2 });
  geo.translate(0, 0, -width / 2);
  geo.rotateY(-Math.PI / 2);
  const m = new THREE.Mesh(geo, material);
  m.castShadow = true;
  return m;
}

function wheels(group, material, positions, radius = 0.34) {
  const geo = new THREE.CylinderGeometry(radius, radius, 0.25, 18);
  geo.rotateZ(Math.PI / 2);
  const rim = new THREE.MeshStandardMaterial({ color: '#c9ced6', metalness: 1, roughness: 0.25 });
  const hub = new THREE.CylinderGeometry(radius * 0.62, radius * 0.62, 0.26, 10);
  hub.rotateZ(Math.PI / 2);
  const list = [];
  for (const [x, z] of positions) {
    const w = new THREE.Group();
    w.position.set(x, radius, z);
    w.add(new THREE.Mesh(geo, material), new THREE.Mesh(hub, rim));
    group.add(w);
    list.push(w);
  }
  return list;
}

/** Samy's car. Length about 4.9 m. `badge` is written on the boot. */
export function createSaloon({ color = '#5d6a7c', badge = '520d' } = {}) {
  const group = new THREE.Group();
  const paint = new THREE.MeshStandardMaterial({ color, roughness: 0.22, metalness: 0.85 });
  const chrome = new THREE.MeshStandardMaterial({ color: '#e6ebf2', roughness: 0.15, metalness: 1 });
  const black = new THREE.MeshStandardMaterial({ color: '#07080c', roughness: 0.6 });
  const glass = new THREE.MeshStandardMaterial({ color: '#0a1424', roughness: 0.04, metalness: 0.6, transparent: true, opacity: 0.78 });
  const W = 1.86;
  group.add(profile([[2.42, 0.32], [2.5, 0.62], [2.38, 0.86], [2.25, 0.9], [1.0, 1.04], [1.0, 1.06], [-1.45, 1.06], [-2.0, 1.12], [-2.42, 1.12], [-2.5, 0.78], [-2.42, 0.32]], W, paint));
  group.add(profile([[1.0, 1.06], [0.25, 1.44], [-0.95, 1.44], [-1.5, 1.06]], W - 0.16, glass));
  group.add(profile([[0.3, 1.42], [0.3, 1.47], [-0.95, 1.47], [-1.0, 1.42]], W - 0.1, paint));
  for (const s of [-1, 1]) {
    const line = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.03, 2.5), chrome);
    line.position.set(s * (W / 2 + 0.02), 1.08, -0.25);
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.12, 0.16), paint);
    mirror.position.set(s * (W / 2 + 0.12), 1.08, 0.9);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.08, 0.05), glow('#eaf8ff', 4));
    head.position.set(s * 0.62, 0.8, 2.47);
    const tail1 = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.07, 0.05), glow('#ff1e3c', 3));
    tail1.position.set(s * 0.56, 0.98, -2.47);
    const tail2 = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.2, 0.05), glow('#ff1e3c', 3));
    tail2.position.set(s * 0.76, 0.9, -2.47);
    const kidney = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.24, 0.06), black);
    kidney.position.set(s * 0.19, 0.64, 2.52);
    const rimK = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.28, 0.04), chrome);
    rimK.position.set(s * 0.19, 0.64, 2.49);
    group.add(line, mirror, head, tail1, tail2, kidney, rimK);
  }
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 32;
  const ctx = c.getContext('2d');
  ctx.font = '700 26px "Space Grotesk", sans-serif';
  ctx.fillStyle = '#eef3f8';
  ctx.textBaseline = 'middle';
  ctx.fillText(badge, 6, 17);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.09), new THREE.MeshBasicMaterial({ map: tex, transparent: true }));
  plate.position.set(-0.5, 0.86, -2.53);
  plate.rotation.y = Math.PI;
  group.add(plate);
  const brake = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.04, 0.04), glow('#ff1e3c', 1));
  brake.position.set(0, 1.4, -1.48);
  group.add(brake);
  const tyres = black;
  const list = wheels(group, tyres, [[-0.82, 1.5], [0.82, 1.5], [-0.82, -1.45], [0.82, -1.45]]);
  return {
    group,
    wheels: list,
    /** brake lights bright while braking */
    setBraking(on) {
      brake.material.color.set('#ff1e3c').multiplyScalar(on ? 4 : 0.6);
    },
  };
}

const PAINTS = ['#b8202a', '#1d3f8a', '#e8e8ea', '#1a1c22', '#6b7480', '#0f5a3a', '#c8a020', '#3a2a5a', '#9aa4b0'];

/** a traffic vehicle: kind is 'car', 'van' or 'lorry'. Returns the group and its length. */
export function createTraffic(kind, i) {
  const group = new THREE.Group();
  const paint = new THREE.MeshStandardMaterial({ color: PAINTS[i % PAINTS.length], roughness: 0.3, metalness: 0.6 });
  const glass = new THREE.MeshStandardMaterial({ color: '#0a1424', roughness: 0.05, metalness: 0.5 });
  const black = new THREE.MeshStandardMaterial({ color: '#07080c', roughness: 0.7 });
  let length;
  if (kind === 'lorry') {
    length = 12;
    const cab = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.8, 2.2), paint);
    cab.position.set(0, 1.9, 4.8);
    const box = new THREE.Mesh(new THREE.BoxGeometry(2.5, 3.2, 9.2), new THREE.MeshStandardMaterial({ color: '#d8dce2', roughness: 0.7 }));
    box.position.set(0, 2.2, -1.2);
    group.add(cab, box);
    wheels(group, black, [[-1.05, 4.6], [1.05, 4.6], [-1.05, -3.5], [1.05, -3.5], [-1.05, -4.8], [1.05, -4.8]], 0.5);
  } else if (kind === 'van') {
    length = 5.4;
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.0, 2.1, 4.4), paint);
    body.position.set(0, 1.35, -0.3);
    const nose = profile([[2.7, 0.35], [2.7, 1.0], [1.9, 1.9], [1.9, 0.35]], 2.0, paint);
    group.add(body, nose);
    wheels(group, black, [[-0.88, 1.8], [0.88, 1.8], [-0.88, -1.8], [0.88, -1.8]]);
  } else {
    length = 4.5;
    group.add(profile([[2.2, 0.32], [2.26, 0.75], [1.0, 0.95], [-1.6, 0.98], [-2.22, 0.92], [-2.26, 0.32]], 1.8, paint));
    group.add(profile([[1.0, 0.95], [0.2, 1.38], [-0.9, 1.38], [-1.5, 0.98]], 1.64, glass));
    wheels(group, black, [[-0.8, 1.35], [0.8, 1.35], [-0.8, -1.35], [0.8, -1.35]]);
  }
  const half = length / 2;
  for (const s of [-1, 1]) {
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.14, 0.05), glow('#ff1e3c', 2.6));
    tail.position.set(s * 0.72, kind === 'lorry' ? 0.9 : 0.85, -half - 0.03);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.12, 0.05), glow('#f4fbff', 3));
    head.position.set(s * 0.7, kind === 'lorry' ? 1.0 : 0.72, half + 0.03);
    group.add(tail, head);
  }
  return { group, length };
}
