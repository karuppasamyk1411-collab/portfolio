// The stops in the house: where to stand, which way to look, and the props that mark them.
import * as THREE from 'three';
import { makeLabel } from '../utils.js';
import { experience, education, certifications, projects } from '../data.js';
import { RED, DARK_METAL, block, flat, basic, solid, glow, canvasTexture } from './art.js';
import { LIFT, ROOF } from './house.js';

// stand = where the person ends up, face = the point they turn to, button = shown in the bottom bar
export const STATIONS = [
  { id: 'welcome', label: 'Outside', stand: [0, 11], face: [0, 0], radius: 2.4, color: '#ffffff', button: true },
  { id: 'about', label: 'About', stand: [1.7, -2.4], face: [0, -5.4], radius: 1.4, color: RED, button: true },
  { id: 'skills', label: 'Skills', stand: [-11.4, 0], face: [-14, 0], radius: 1.4, color: '#39ff88', button: true },
  { id: 'projects', label: 'Projects', stand: [11.4, 0], face: [14.5, -5], radius: 1.3, color: '#ffb800', button: true },
  { id: 'experience', label: 'Experience', stand: [-9.7, -11.5], face: [-12, -11.5], radius: 1.4, color: '#6db3ff', button: true },
  { id: 'certs', label: 'Certs', stand: [9.5, -11.5], face: [12, -11.5], radius: 1.5, color: '#ff2bd6', button: true },
  { id: 'contact', label: 'Contact', stand: [5.6, 3.8], face: [8, 3.8], radius: 1.4, color: '#ffffff', button: true },
  { id: 'secret', label: 'Secret', stand: [6, -21.4], face: [6, -24], radius: 1.6, color: '#ffb800' },
  { id: 'bedroom', label: 'Bedroom', stand: [16.4, -9.6], face: [20, -9.6], radius: 1.4, color: '#b05cff', button: true, action: 'sleep' },
  { id: 'rooftop', label: 'Balcony', stand: [16, -21.4], face: [16, -27], radius: 1.4, color: '#00e5ff', button: true, action: 'sit' },
  { id: 'lift', label: 'Rooftop', stand: [LIFT.x, LIFT.z], face: [0, 2], radius: 0.95, color: '#2fd6e0', button: true, action: 'up' },
  { id: 'roof', label: 'Downstairs', stand: [LIFT.x, LIFT.z], face: [LIFT.x, -12], radius: 0.95, color: '#ff8a3d', action: 'down', level: 1, noTag: true },
  // one spot in front of each project's arcade cabinet
  ...projects.map((p, i) => {
    const x = projects.length === 1 ? 14 : 10 + (i * 8.6) / (projects.length - 1);
    return { id: `project-${i}`, label: p.title, stand: [x, -3.7], face: [x, -6], radius: 0.95, color: p.color, noTag: true };
  }),
];

function fit(ctx, text, max) {
  let out = String(text);
  while (out.length > 4 && ctx.measureText(out).width > max) out = `${out.slice(0, -2)}…`;
  return out;
}

/** whiteboard with the career timeline */
function timelineBoard() {
  return canvasTexture(768, 480, (ctx, w, h) => {
    ctx.fillStyle = '#f4f3ee';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#12356b';
    ctx.font = '700 44px "Space Grotesk", sans-serif';
    ctx.fillText('EXPERIENCE', 36, 66);
    ctx.fillRect(36, 82, w - 72, 4);
    [...experience, ...education].slice(0, 4).forEach((e, i) => {
      const y = 134 + i * 86;
      ctx.fillStyle = RED;
      ctx.beginPath();
      ctx.arc(52, y - 8, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#17181c';
      ctx.font = '700 28px "Space Grotesk", sans-serif';
      ctx.fillText(fit(ctx, e.role, w - 120), 80, y);
      ctx.fillStyle = '#55585f';
      ctx.font = '600 20px "JetBrains Mono", monospace';
      ctx.fillText(fit(ctx, `${e.company} · ${e.period}`, w - 120), 80, y + 30);
    });
  });
}

function certificate(name) {
  return canvasTexture(384, 256, (ctx, w, h) => {
    ctx.fillStyle = '#f3eedf';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#9c7a35';
    ctx.lineWidth = 10;
    ctx.strokeRect(12, 12, w - 24, h - 24);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#6b5527';
    ctx.font = '600 22px "JetBrains Mono", monospace';
    ctx.fillText('CERTIFICATE', w / 2, 58);
    ctx.fillStyle = '#1d1a12';
    ctx.font = '700 28px "Space Grotesk", sans-serif';
    const rows = [''];
    for (const word of String(name).split(' ')) {
      const next = `${rows.at(-1)} ${word}`.trim();
      if (ctx.measureText(next).width > w - 60 && rows.at(-1)) rows.push(word);
      else rows[rows.length - 1] = next;
    }
    rows.slice(0, 4).forEach((row, i) => ctx.fillText(row, w / 2, 106 + i * 34));
    ctx.fillStyle = RED;
    ctx.beginPath();
    ctx.arc(w - 52, h - 50, 18, 0, Math.PI * 2);
    ctx.fill();
  });
}

/** adds the boards, certificates, phone, floor rings and name tags; returns a per-frame update */
export function buildStations(scene) {
  const add = (...o) => scene.add(...o);

  // timeline on the office's west wall
  const board = flat(3.6, 2.25, basic(timelineBoard(), { color: '#9a9a9a' }), -11.78, 2.2, -11.5);
  board.rotation.y = Math.PI / 2;
  add(block(0.08, 2.4, 3.75, DARK_METAL, -11.84, 2.2, -11.5), board);

  // certificates on the trophy room's east wall
  certifications.slice(0, 6).forEach((c, i) => {
    const z = -12.7 + (i % 3) * 1.2;
    const y = 2.75 - Math.floor(i / 3) * 0.95;
    const paper = flat(1.0, 0.68, basic(certificate(c.name), { color: '#a8a8a8' }), 11.78, y, z);
    paper.rotation.y = -Math.PI / 2;
    add(block(0.06, 0.78, 1.1, solid('#4a3416', 0.25), 11.84, y, z), paper);
  });

  // wall phone for contact
  const red = solid('#a81f2b', 0.3);
  add(block(0.16, 0.8, 0.52, red, 7.76, 1.6, 3.8), block(0.1, 0.5, 0.12, DARK_METAL, 7.63, 1.65, 3.64));
  for (let i = 0; i < 9; i++) add(block(0.03, 0.07, 0.07, solid('#e8e4da', 0.3), 7.66, 1.72 - Math.floor(i / 3) * 0.1, 3.82 + (i % 3) * 0.1));

  const rings = STATIONS.slice(1).map((s) => {
    const size = s.noTag ? 0.75 : 1;
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.56 * size, 0.68 * size, 40), glow(s.color, 1.2));
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(s.stand[0], (s.level ? ROOF.y : 0) + 0.07, s.stand[1]);
    ring.userData.dynamic = true; // lights up on its own
    add(ring);
    let tag = null;
    if (!s.noTag && s.id !== 'secret') {
      tag = makeLabel(s.label.toUpperCase(), { height: 0.26, color: s.color });
      tag.position.set(s.stand[0], 2.9, s.stand[1]);
      add(tag);
    }
    return { id: s.id, ring, tag };
  });

  return (t, current) => {
    for (const r of rings) {
      const active = r.id === current;
      r.ring.material.emissiveIntensity = active ? 2 : 0.7 + Math.sin(t * 2.5) * 0.3;
      if (r.tag) r.tag.visible = !active; // the panel already says where you are
    }
  };
}
