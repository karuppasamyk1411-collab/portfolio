// A walk-in glass pavilion in every portfolio square. Inside: Samy's photo on the back wall and boards about
// that part of the portfolio on the side walls, read from the site's own content. The door faces south;
// the walls are solid, so the car stays outside and you walk in.
import * as THREE from 'three';
import { profile, about } from '../data.js';
import { infoFor } from '../space/info.js';
import { makeLabel } from '../utils.js';

const W = 18; // width, east to west
const D = 14; // depth, north to south
const H = 5.6;
const DOOR = 3.4;

const plain = (html = '') => html.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();

function board(title, lines, accent) {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 640;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#0b1424';
  ctx.fillRect(0, 0, 1024, 640);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 10;
  ctx.strokeRect(10, 10, 1004, 620);
  ctx.fillStyle = accent;
  ctx.font = '700 54px "Space Grotesk", sans-serif';
  ctx.fillText(title.toUpperCase(), 44, 92);
  ctx.fillStyle = '#e8f6ff';
  ctx.font = '400 32px "Space Grotesk", sans-serif';
  let y = 160;
  for (const line of lines) {
    // wrap long lines to the board's width
    const words = `• ${line}`.split(' ');
    let row = '';
    for (const w of words) {
      if (ctx.measureText(`${row}${w} `).width > 930) {
        ctx.fillText(row, 44, y);
        y += 42;
        row = '   ';
      }
      row += `${w} `;
    }
    ctx.fillText(row, 44, y);
    y += 52;
    if (y > 600) break;
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(new THREE.PlaneGeometry(6.4, 4), new THREE.MeshBasicMaterial({ map: tex }));
}

const photoTex = profile.photo ? new THREE.TextureLoader().load(profile.photo, (t) => (t.colorSpace = THREE.SRGBColorSpace)) : null;

/** build one pavilion at (x, z) for a section id; returns the wall boxes the car and the walker bump into */
export function buildPavilion(scene, { id, x, z, color }) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  const wallMat = new THREE.MeshStandardMaterial({ color: '#e9ecef', roughness: 0.7 });
  const glass = new THREE.MeshPhysicalMaterial({ color: '#cfe6f5', roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.28, side: THREE.DoubleSide });
  const floorMat = new THREE.MeshStandardMaterial({ color: '#d9d4cc', roughness: 0.35, metalness: 0.05 });
  const add = (geo, mat, px, py, pz) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(px, py, pz);
    m.castShadow = m.receiveShadow = true;
    g.add(m);
    return m;
  };
  // oak floor boards
  const oak = (() => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    for (let i = 0; i < 16; i++) {
      ctx.fillStyle = `hsl(30, ${35 + (i % 3) * 5}%, ${42 + ((i * 7) % 10)}%)`;
      ctx.fillRect(0, i * 16, 256, 16);
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.fillRect(0, i * 16 + 15, 256, 1);
      ctx.fillRect(((i * 97) % 256), i * 16, 1, 16);
    }
    const tx = new THREE.CanvasTexture(c);
    tx.colorSpace = THREE.SRGBColorSpace;
    tx.wrapS = tx.wrapT = THREE.RepeatWrapping;
    tx.repeat.set(4, 3);
    return tx;
  })();
  floorMat.map = oak;
  floorMat.color.set('#ffffff');
  add(new THREE.BoxGeometry(W, 0.2, D), floorMat, 0, 0.1, 0);
  // a rug, two benches facing the photo, plants in the corners, a reception desk by the door
  add(new THREE.BoxGeometry(7, 0.03, 4.5), new THREE.MeshStandardMaterial({ color: '#2d3e5a', roughness: 1 }), 0, 0.22, -1.5);
  const wood = new THREE.MeshStandardMaterial({ color: '#6b4a30', roughness: 0.6 });
  const steel = new THREE.MeshStandardMaterial({ color: '#9aa0a8', metalness: 0.8, roughness: 0.3 });
  for (const bx of [-2.2, 2.2]) {
    add(new THREE.BoxGeometry(2.6, 0.12, 0.7), wood, bx, 0.62, 1.2);
    for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.08, 0.42, 0.6), steel, bx + s * 1.1, 0.4, 1.2);
  }
  for (const [px, pz] of [[-W / 2 + 1, -D / 2 + 1], [W / 2 - 1, -D / 2 + 1], [-W / 2 + 1, D / 2 - 1.2], [W / 2 - 1, D / 2 - 1.2]]) {
    add(new THREE.CylinderGeometry(0.35, 0.28, 0.7, 12), new THREE.MeshStandardMaterial({ color: '#e6e1d8', roughness: 0.8 }), px, 0.55, pz);
    add(new THREE.IcosahedronGeometry(0.6, 1), new THREE.MeshStandardMaterial({ color: '#3d6b3a', roughness: 0.9 }), px, 1.35, pz);
  }
  add(new THREE.BoxGeometry(2.6, 1.05, 0.7), new THREE.MeshStandardMaterial({ color: '#f4f2ee', roughness: 0.5 }), W / 2 - 3, 0.72, D / 2 - 2);
  // ceiling light panels and a picture light over the photo
  for (const lx of [-5, 0, 5]) {
    const panel = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.05, 1.2), new THREE.MeshBasicMaterial({ color: new THREE.Color('#fff6e8').multiplyScalar(1.4), toneMapped: false }));
    panel.position.set(lx, H - 0.18, -1);
    g.add(panel);
  }
  const spot = new THREE.SpotLight('#fff2d8', 30, 9, 0.5, 0.6, 1.4);
  spot.position.set(0, H - 0.4, -D / 2 + 2.4);
  spot.target.position.set(0, 2.9, -D / 2);
  g.add(spot, spot.target);
  add(new THREE.BoxGeometry(W, 0.3, D), wallMat, 0, H, 0); // roof
  add(new THREE.BoxGeometry(W, H, 0.3), wallMat, 0, H / 2, -D / 2); // back wall (north)
  for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.3, H, D), wallMat, s * (W / 2), H / 2, 0); // side walls
  const pane = (W - DOOR) / 2;
  for (const s of [-1, 1]) add(new THREE.BoxGeometry(pane, H, 0.1), glass, s * (DOOR / 2 + pane / 2), H / 2, D / 2); // glass front with a doorway
  const strip = add(new THREE.BoxGeometry(W, 0.12, 0.12), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(1.6), toneMapped: false }), 0, H - 0.2, D / 2);
  void strip;
  const light = new THREE.PointLight('#fff1dc', 18, 22, 1.6);
  light.position.set(0, H - 0.6, 0);
  g.add(light);

  // Samy's photo on the back wall, with his name under it
  if (photoTex) {
    const frame = add(new THREE.BoxGeometry(3.2, 4, 0.12), new THREE.MeshStandardMaterial({ color: '#1b1f27' }), 0, 2.9, -D / 2 + 0.22);
    void frame;
    const pic = new THREE.Mesh(new THREE.PlaneGeometry(2.9, 3.7), new THREE.MeshBasicMaterial({ map: photoTex }));
    pic.position.set(0, 2.9, -D / 2 + 0.3);
    g.add(pic);
  }
  const name = makeLabel(profile.name, { height: 0.42, color: '#1b2a3a', outline: 'rgba(255,255,255,0.0)' });
  name.position.set(0, 0.62, -D / 2 + 0.4);
  g.add(name);

  // boards about this part of the portfolio
  const info = id === 'about' ? { title: 'About me', lines: [profile.role, profile.tagline, ...(plain(about).match(/[^.!?]+[.!?]+/g) ?? []).slice(0, 3)] } : infoFor(id);
  const lines = info?.lines ?? [];
  const half = Math.ceil(lines.length / 2);
  const left = board(info?.title ?? id, lines.slice(0, half), color);
  left.position.set(-W / 2 + 0.2, 2.8, -1);
  left.rotation.y = Math.PI / 2;
  const right = board(lines.length > half ? `${info.title} (more)` : profile.location || 'Newcastle upon Tyne', lines.length > half ? lines.slice(half) : [profile.openTo, 'Drive or walk to the next square to keep exploring.'].filter(Boolean), color);
  right.position.set(W / 2 - 0.2, 2.8, -1);
  right.rotation.y = -Math.PI / 2;
  g.add(left, right);
  scene.add(g);

  // walls to bump into (the doorway in the front is left open)
  const t = 0.4;
  return [
    { x0: x - W / 2, x1: x + W / 2, z0: z - D / 2 - t, z1: z - D / 2 + t },
    { x0: x - W / 2 - t, x1: x - W / 2 + t, z0: z - D / 2, z1: z + D / 2 },
    { x0: x + W / 2 - t, x1: x + W / 2 + t, z0: z - D / 2, z1: z + D / 2 },
    { x0: x - W / 2, x1: x - DOOR / 2, z0: z + D / 2 - t, z1: z + D / 2 + t },
    { x0: x + DOOR / 2, x1: x + W / 2, z0: z + D / 2 - t, z1: z + D / 2 + t },
  ];
}
