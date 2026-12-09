// Artwork for the Mr. Robot fan world. Sign, mask, posters and screens are drawn here on canvases;
// nothing is copied from the show.
import * as THREE from 'three';

export const RED = '#ff2b3d';

export const block = (w, h, d, material, x, y, z) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  m.position.set(x, y, z);
  return m;
};
export const flat = (w, h, material, x, y, z) => {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
  m.position.set(x, y, z);
  return m;
};
export const basic = (map, extra) => new THREE.MeshBasicMaterial({ map, toneMapped: false, ...extra });
export const solid = (color, emissive = 0) =>
  new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: emissive, roughness: 0.75, flatShading: true });
export const glow = (color, strength = 2) =>
  new THREE.MeshStandardMaterial({ color: '#000', emissive: color, emissiveIntensity: strength });
const DARK_METAL = new THREE.MeshStandardMaterial({ color: '#171a22', roughness: 0.45, metalness: 0.6, flatShading: true });
export { DARK_METAL };

export function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function neonText(ctx, text, x, y, color, blur = 28) {
  ctx.shadowColor = color;
  ctx.shadowBlur = blur;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
  ctx.shadowBlur = 0;
}

/** brick wall, repeated to cover large surfaces */
export function brickTexture(repeatX, repeatY) {
  const tex = canvasTexture(512, 256, (ctx, w, h) => {
    ctx.fillStyle = '#160b0d';
    ctx.fillRect(0, 0, w, h);
    for (let row = 0, y = 0; y < h; y += 32, row++) {
      for (let x = row % 2 ? -32 : 0; x < w; x += 64) {
        const v = ((((x * 13 + y * 7) % 29) + 29) % 29) - 14;
        ctx.fillStyle = `rgb(${82 + v}, ${36 + v / 3}, ${34 + v / 3})`;
        ctx.fillRect(x + 2, y + 2, 60, 28);
      }
    }
  });
  speckle(tex.image.getContext('2d'), 512, 256, 3200);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  return tex;
}

/** grain and grime so flat colours look like a real surface (same pattern on every visit) */
function speckle(ctx, w, h, count) {
  for (let i = 0; i < count; i++) {
    const x = (i * 97.3) % w;
    const y = (i * 57.7 + (i % 13) * 11) % h;
    ctx.fillStyle = i % 3 ? 'rgba(0, 0, 0, 0.28)' : 'rgba(255, 235, 220, 0.1)';
    ctx.fillRect(x, y, 1 + (i % 3), 1 + (i % 2));
  }
}

export function shingleTexture() {
  return canvasTexture(512, 256, (ctx, w, h) => {
    ctx.fillStyle = '#141013';
    ctx.fillRect(0, 0, w, h);
    for (let row = 0, y = 0; y < h; y += 28, row++) {
      for (let x = row % 2 ? -24 : 0; x < w; x += 48) {
        const v = (((x + y * 3) % 23) + 23) % 23;
        ctx.fillStyle = `rgb(${48 + v}, ${38 + v / 2}, ${44 + v / 2})`;
        ctx.fillRect(x + 1, y + 1, 45, 25);
      }
    }
    speckle(ctx, w, h, 2400);
  });
}

/** night skyline seen through the window */
export function skylineTexture() {
  return canvasTexture(768, 384, (ctx, w, h) => {
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#02040c');
    sky.addColorStop(1, '#1a1f3a');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);
    let x = 0;
    for (let i = 0; x < w; i++) {
      const bw = 40 + ((i * 37) % 46);
      const bh = 110 + ((i * 73) % 210);
      ctx.fillStyle = '#07090f';
      ctx.fillRect(x, h - bh, bw, bh);
      for (let wy = h - bh + 10; wy < h - 8; wy += 16) {
        for (let wx = x + 6; wx < x + bw - 8; wx += 12) {
          if ((wx * 7 + wy * 3 + i) % 11 < 3) {
            ctx.fillStyle = (wx + wy) % 5 ? '#ffd68a' : '#9fd4ff';
            ctx.fillRect(wx, wy, 5, 8);
          }
        }
      }
      x += bw + 4;
    }
    ctx.strokeStyle = '#1b1d24'; // window frame
    ctx.lineWidth = 14;
    ctx.strokeRect(0, 0, w, h);
    ctx.fillStyle = '#1b1d24';
    ctx.fillRect(w / 2 - 5, 0, 10, h);
  });
}

/** the roof sign: typewriter wordmark with a red tab and a blinking cursor */
export function signTexture(cursor) {
  return canvasTexture(1024, 256, (ctx, w, h) => {
    ctx.fillStyle = '#050505';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#e8e8e8';
    ctx.lineWidth = 6;
    ctx.strokeRect(10, 10, w - 20, h - 20);
    ctx.fillStyle = RED;
    ctx.fillRect(52, 62, 220, 132);
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 120px "Courier New", monospace';
    ctx.fillText('mr.', 162, 126);
    ctx.textAlign = 'left';
    ctx.font = '700 156px "Courier New", monospace';
    // colour split for the glitch look
    ctx.fillStyle = 'rgba(0, 240, 255, 0.55)';
    ctx.fillText('ROBOT', 304, 130);
    ctx.fillStyle = 'rgba(255, 43, 61, 0.7)';
    ctx.fillText('ROBOT', 316, 134);
    ctx.fillStyle = '#ffffff';
    ctx.fillText('ROBOT', 310, 132);
    if (cursor) {
      ctx.fillStyle = RED;
      ctx.fillRect(800, 176, 150, 18);
    }
  });
}

/** the old arcade sign with two dead letters: "F__ SOCIETY" */
export function arcadeSignTexture() {
  return canvasTexture(768, 200, (ctx, w, h) => {
    ctx.fillStyle = '#0b0710';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#ffb800';
    ctx.lineWidth = 8;
    ctx.strokeRect(8, 8, w - 16, h - 16);
    ctx.font = '700 104px "Space Grotesk", sans-serif';
    ctx.textBaseline = 'middle';
    let x = 46;
    [...'FUN SOCIETY'].forEach((ch, i) => {
      if (i === 1 || i === 2) {
        ctx.fillStyle = '#2b2433';
        ctx.fillText(ch, x, 104);
      } else neonText(ctx, ch, x, 104, RED, 22);
      x += ctx.measureText(ch).width + 4;
    });
  });
}

/** a simple grinning mask poster */
export function maskTexture() {
  return canvasTexture(256, 320, (ctx, w, h) => {
    ctx.fillStyle = '#0d0d0f';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#f1e7dc';
    ctx.beginPath();
    ctx.ellipse(128, 132, 82, 108, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(220, 90, 90, 0.5)';
    for (const x of [82, 174]) {
      ctx.beginPath();
      ctx.arc(x, 150, 17, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = '#111';
    ctx.lineCap = 'round';
    ctx.lineWidth = 7;
    for (const s of [-1, 1]) {
      ctx.beginPath(); // eyebrow
      ctx.moveTo(128 + s * 14, 88);
      ctx.quadraticCurveTo(128 + s * 40, 62, 128 + s * 62, 84);
      ctx.stroke();
      ctx.beginPath(); // smiling eye
      ctx.moveTo(128 + s * 20, 114);
      ctx.quadraticCurveTo(128 + s * 38, 98, 128 + s * 56, 114);
      ctx.stroke();
      ctx.beginPath(); // curled moustache
      ctx.moveTo(128, 166);
      ctx.quadraticCurveTo(128 + s * 36, 190, 128 + s * 64, 150);
      ctx.stroke();
    }
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(98, 186);
    ctx.quadraticCurveTo(128, 206, 158, 186);
    ctx.stroke();
    ctx.fillStyle = '#111';
    ctx.fillRect(124, 204, 8, 28);
    ctx.textAlign = 'center';
    ctx.font = '700 38px "Courier New", monospace';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('fsociety', 128, 292);
  });
}

export function posterTexture() {
  return canvasTexture(256, 320, (ctx, w, h) => {
    ctx.fillStyle = '#0d0d0f';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = RED;
    ctx.lineWidth = 6;
    ctx.strokeRect(10, 10, w - 20, h - 20);
    ctx.textAlign = 'center';
    ctx.font = '700 52px "Courier New", monospace';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('HELLO,', 128, 130);
    ctx.fillText('FRIEND.', 128, 190);
  });
}

/** a terminal whose lines keep scrolling */
export function terminal(lines, offset) {
  const tex = canvasTexture(384, 240, () => {});
  const ctx = tex.image.getContext('2d');
  let last = -1;
  const draw = (step) => {
    ctx.fillStyle = '#020503';
    ctx.fillRect(0, 0, 384, 240);
    ctx.font = '600 20px "JetBrains Mono", monospace';
    for (let i = 0; i < 8; i++) {
      const line = lines[(step + i) % lines.length];
      ctx.fillStyle = line.startsWith('[!]') ? RED : line.startsWith('#') ? '#ffffff' : '#39ff88';
      ctx.fillText(line, 14, 30 + i * 28);
    }
    tex.needsUpdate = true;
  };
  draw(offset);
  return {
    material: basic(tex),
    update(t) {
      const step = Math.floor(t * 1.4) + offset;
      if (step !== last) draw((last = step));
    },
  };
}

export function hacker() {
  const g = new THREE.Group();
  const hoodie = solid('#23242c', 0.2);
  const jeans = solid('#171a24', 0.1);
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.38, 0.82, 10), hoodie);
  torso.position.set(0, 1.02, 0);
  torso.rotation.x = -0.12; // leaning towards the screens
  const hood = new THREE.Mesh(new THREE.SphereGeometry(0.28, 14, 10), hoodie);
  hood.position.set(0, 1.6, -0.08);
  hood.scale.set(1, 1.08, 1.05);
  g.add(torso, hood);
  for (const s of [-1, 1]) {
    const arm = block(0.15, 0.15, 0.62, hoodie, s * 0.33, 1.02, -0.3);
    arm.rotation.y = s * 0.18;
    g.add(arm, block(0.18, 0.16, 0.5, jeans, s * 0.15, 0.6, -0.22));
  }
  // chair back
  g.add(block(0.72, 0.7, 0.08, DARK_METAL, 0, 0.92, 0.38), block(0.7, 0.08, 0.6, DARK_METAL, 0, 0.52, 0.1));
  g.add(block(0.1, 0.5, 0.1, DARK_METAL, 0, 0.25, 0.1));
  return g;
}
