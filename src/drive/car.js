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

/** Samy's car: a long-bonnet executive saloon (a 520d-style four-door, an original model). Length about 4.9 m.
 *  Built from a lower body, a narrower glasshouse that leans in like a real car's, a sloping boot,
 *  five-spoke wheels, LED lights, a twin grille and twin exhausts. `badge` is written on the boot. */
export function createSaloon({ color = '#4f5d70', badge = '520d' } = {}) {
  const group = new THREE.Group();
  const paint = new THREE.MeshPhysicalMaterial({ color, roughness: 0.28, metalness: 0.75, clearcoat: 1, clearcoatRoughness: 0.08 });
  const chrome = new THREE.MeshStandardMaterial({ color: '#eef2f6', roughness: 0.12, metalness: 1 });
  const black = new THREE.MeshStandardMaterial({ color: '#0a0b0e', roughness: 0.55 });
  const trim = new THREE.MeshStandardMaterial({ color: '#15171c', roughness: 0.35, metalness: 0.4 });
  const glass = new THREE.MeshPhysicalMaterial({ color: '#0b1522', roughness: 0.03, metalness: 0.2, transmission: 0, transparent: true, opacity: 0.82, clearcoat: 1 });
  const W = 1.88;
  const add = (mesh, x = 0, y = 0, z = 0) => {
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    group.add(mesh);
    return mesh;
  };
  const rounded = (points, width, material, bevel = 0.1) => {
    const shape = new THREE.Shape(points.map(([z, y]) => new THREE.Vector2(z, y)));
    const geo = new THREE.ExtrudeGeometry(shape, { depth: width - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 4, curveSegments: 12 });
    geo.translate(0, 0, -(width - bevel * 2) / 2);
    geo.rotateY(-Math.PI / 2);
    return new THREE.Mesh(geo, material);
  };

  // lower body: low nose, long bonnet rising to the windscreen, flat sides, short boot
  add(rounded([[2.38, 0.36], [2.46, 0.56], [2.4, 0.74], [2.1, 0.84], [1.05, 0.98], [-1.55, 1.0], [-2.12, 1.04], [-2.4, 0.98], [-2.46, 0.66], [-2.38, 0.36]], W, paint, 0.12));
  // glasshouse, narrower than the body so the sides lean in
  // the side windows end in a forward kink at the back, the signature line of this kind of saloon
  add(rounded([[1.05, 0.98], [0.2, 1.4], [-0.85, 1.43], [-1.35, 1.16], [-1.26, 1.0]], W - 0.34, glass, 0.08));
  // the C-pillar behind the kink, in body colour, running down onto the boot
  add(rounded([[-1.26, 1.0], [-1.35, 1.16], [-0.85, 1.43], [-0.95, 1.43], [-1.62, 1.04]], W - 0.3, paint, 0.06));
  // roof panel over the glass
  add(rounded([[0.2, 1.38], [0.18, 1.44], [-0.88, 1.46], [-0.95, 1.4]], W - 0.42, paint, 0.05));
  // black lower sills and bumpers, so the car sits low and long
  add(new THREE.Mesh(new THREE.BoxGeometry(W + 0.02, 0.14, 2.9), trim), 0, 0.36, -0.1);
  add(new THREE.Mesh(new THREE.BoxGeometry(W - 0.1, 0.16, 0.2), trim), 0, 0.42, 2.38);
  add(new THREE.Mesh(new THREE.BoxGeometry(W - 0.1, 0.18, 0.2), trim), 0, 0.44, -2.4);
  // B-pillars and door handles
  for (const s of [-1, 1]) {
    add(new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.4, 0.12), black), s * (W / 2 - 0.16), 1.2, -0.35);
    for (const z of [0.25, -0.85]) add(new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.04, 0.22), chrome), s * (W / 2 + 0.01), 0.93, z);
    add(new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.03, 2.55), chrome), s * (W / 2 - 0.14), 1.0, -0.28); // window line
    add(new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.12, 0.17), paint), s * (W / 2 + 0.08), 1.06, 0.92); // mirrors
  }
  // front: slim angled headlights, a twin grille with chrome surrounds, fog lights
  for (const s of [-1, 1]) {
    const head = add(new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.09, 0.08), glow('#eaf8ff', 4)), s * 0.6, 0.74, 2.52);
    head.rotation.y = -s * 0.18;
    add(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.025, 0.06), glow('#bfe8ff', 3)), s * 0.6, 0.69, 2.54);
    add(new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.26, 0.06), black), s * 0.2, 0.6, 2.60);
    add(new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.3, 0.04), chrome), s * 0.2, 0.6, 2.57);
    add(new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.06, 0.05), glow('#fff4d8', 1.5)), s * 0.68, 0.45, 2.62);
  }
  // twin ring headlights ("angel eyes") in each light unit
  for (const s of [-1, 1]) {
    for (const off of [0.48, 0.72]) {
      const ring = add(new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.012, 8, 24), glow('#dff4ff', 4)), s * off, 0.75, 2.55);
      ring.rotation.y = -s * 0.18;
    }
  }
  // a crisp shoulder line along each side
  for (const s of [-1, 1]) add(new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.015, 3.9), new THREE.MeshStandardMaterial({ color: '#2b3442', roughness: 0.4 })), s * (W / 2 + 0.005), 0.9, -0.05);
  // rear: LED tail lights that wrap round the corners, a light bar, twin exhausts
  for (const s of [-1, 1]) {
    add(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.1, 0.06), glow('#ff1e3c', 3)), s * 0.58, 0.9, -2.58);
    add(new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.1, 0.3), glow('#ff1e3c', 3)), s * (W / 2 + 0.02), 0.9, -2.3);
    const pipe = add(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.16, 12), chrome), s * 0.55, 0.36, -2.64);
    pipe.rotation.x = Math.PI / 2;
  }
  add(new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.02, 0.05), glow('#ff1e3c', 1.4)), 0, 0.93, -2.59);
  add(new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.12, 6), black), 0, 1.5, -0.8); // aerial fin

  // the model badge on the boot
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
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.08), new THREE.MeshBasicMaterial({ map: tex, transparent: true }));
  plate.position.set(-0.55, 0.8, -2.61);
  plate.rotation.y = Math.PI;
  group.add(plate);
  const brake = add(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.03, 0.03), glow('#ff1e3c', 1)), 0, 1.4, -1.6);

  // UK number plates: white at the front, yellow at the back
  const plateTex = (bg) => {
    const pc = document.createElement('canvas');
    pc.width = 256;
    pc.height = 56;
    const pctx = pc.getContext('2d');
    pctx.fillStyle = bg;
    pctx.fillRect(0, 0, 256, 56);
    pctx.fillStyle = '#1f3f8f';
    pctx.fillRect(0, 0, 22, 56);
    pctx.fillStyle = '#111';
    pctx.font = '700 40px "Arial Narrow", Arial, sans-serif';
    pctx.textBaseline = 'middle';
    pctx.fillText('NE70 SAM', 34, 30);
    const tx = new THREE.CanvasTexture(pc);
    tx.colorSpace = THREE.SRGBColorSpace;
    return tx;
  };
  const front = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.12), new THREE.MeshStandardMaterial({ map: plateTex('#f4f4f2'), roughness: 0.4 }));
  front.position.set(0, 0.42, 2.66);
  const rear = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.12), new THREE.MeshStandardMaterial({ map: plateTex('#f6c400'), roughness: 0.4 }));
  rear.position.set(0, 0.62, -2.65);
  rear.rotation.y = Math.PI;
  group.add(front, rear);
  // headlight lenses: a clear cover with a bright projector behind
  for (const s of [-1, 1]) {
    const lens = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 8), glow('#ffffff', 5));
    lens.position.set(s * 0.68, 0.74, 2.53);
    group.add(lens);
  }
  // a cabin you can see through the glass: seats and a dashboard
  const cabinMat = new THREE.MeshStandardMaterial({ color: '#1a1410', roughness: 0.8 });
  for (const [x, z] of [[-0.42, 0.05], [0.42, 0.05], [-0.42, -0.95], [0.42, -0.95]]) {
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.6, 0.15), cabinMat);
    seat.position.set(x, 1.05, z - 0.25);
    seat.rotation.x = -0.15;
    group.add(seat);
  }
  const dash = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.2, 0.4), cabinMat);
  dash.position.set(0, 1.02, 0.85);
  group.add(dash);
  // a soft dark patch under the car, so it sits on the road
  const sc = document.createElement('canvas');
  sc.width = sc.height = 64;
  const sctx = sc.getContext('2d');
  const sg = sctx.createRadialGradient(32, 32, 4, 32, 32, 32);
  sg.addColorStop(0, 'rgba(0,0,0,0.65)');
  sg.addColorStop(1, 'rgba(0,0,0,0)');
  sctx.fillStyle = sg;
  sctx.fillRect(0, 0, 64, 64);
  const blob = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 5.6), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sc), transparent: true, depthWrite: false }));
  blob.rotation.x = -Math.PI / 2;
  blob.position.y = 0.03;
  group.add(blob);

  // five-spoke alloy wheels with tyres
  const tyre = new THREE.CylinderGeometry(0.36, 0.36, 0.26, 24);
  tyre.rotateZ(Math.PI / 2);
  const rimMat = new THREE.MeshStandardMaterial({ color: '#c3c8cf', roughness: 0.2, metalness: 1 });
  const wheels = [];
  for (const [x, z] of [[-0.82, 1.5], [0.82, 1.5], [-0.82, -1.45], [0.82, -1.45]]) {
    const w = new THREE.Group();
    w.position.set(x, 0.36, z);
    w.add(new THREE.Mesh(tyre, black));
    const face = new THREE.Group();
    face.position.x = Math.sign(x) * 0.135;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.03, 8, 24), rimMat);
    rim.rotation.y = Math.PI / 2;
    face.add(rim);
    for (let i = 0; i < 5; i++) {
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.42, 0.06), rimMat);
      spoke.rotation.x = (i / 5) * Math.PI;
      face.add(spoke);
    }
    // brake disc and a red calliper behind the spokes
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.04, 20), new THREE.MeshStandardMaterial({ color: '#77797e', metalness: 0.9, roughness: 0.35 }));
    disc.rotation.z = Math.PI / 2;
    disc.position.x = Math.sign(x) * 0.09;
    const caliper = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.12, 0.16), new THREE.MeshStandardMaterial({ color: '#b01a24', roughness: 0.4 }));
    caliper.position.set(Math.sign(x) * 0.11, 0.12, 0);
    w.add(disc);
    caliper.position.set(x + Math.sign(x) * 0.11 * -0.2, 0.48, z); // stays still while the wheel turns
    group.add(caliper);
    w.add(face);
    w.traverse((o) => (o.castShadow = true));
    group.add(w);
    wheels.push(w);
  }
  return {
    group,
    wheels,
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
