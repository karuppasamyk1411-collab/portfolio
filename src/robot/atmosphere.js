// Mood: shafts of light under the lamps, drifting dust, rain outside, and the lights that follow the person.
import * as THREE from 'three';
import { ROOMS, HEIGHT } from './house.js';

/** cone of light that is bright at the lamp and fades towards the floor */
function shaftMaterial(color) {
  const canvas = document.createElement('canvas');
  canvas.width = 2;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const fade = ctx.createLinearGradient(0, 0, 0, 128);
  fade.addColorStop(0, 'rgba(255,255,255,0.9)');
  fade.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, 2, 128);
  return new THREE.MeshBasicMaterial({
    map: new THREE.CanvasTexture(canvas), color, transparent: true, opacity: 0.075,
    blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
  });
}

function points(count, place, color, size, opacity) {
  const data = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) data.set(place(i), i * 3);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(data, 3));
  return new THREE.Points(geometry, new THREE.PointsMaterial({ color, size, transparent: true, opacity, depthWrite: false }));
}

// repeatable "random" numbers, so the house looks the same on every visit
const noise = (n) => {
  const x = Math.sin(n * 127.1) * 43758.5453;
  return x - Math.floor(x);
};

export function createAtmosphere(scene, { reducedMotion, shadows }) {
  for (const room of ROOMS.filter((r) => !r.open)) {
    const w = room.x[1] - room.x[0];
    const cx = (room.x[0] + room.x[1]) / 2;
    const cz = (room.z[0] + room.z[1]) / 2;
    const material = shaftMaterial(room.color);
    for (const dx of [-w / 4, w / 4]) {
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 1.7, HEIGHT - 0.1, 24, 1, true), material);
      shaft.position.set(cx + dx, (HEIGHT - 0.1) / 2, cz);
      scene.add(shaft);
    }
    scene.add(points(90, (i) => [
      room.x[0] + 0.4 + noise(i + cx) * (w - 0.8),
      0.3 + noise(i * 2 + cz) * (HEIGHT - 0.8),
      room.z[0] + 0.4 + noise(i * 3 + cx) * (room.z[1] - room.z[0] - 0.8),
    ], '#cfd6ff', 0.018, 0.5));
  }
  const dust = scene.children.filter((o) => o.isPoints && o.material.size === 0.018);

  // rain falls only in the street in front of the house
  const rain = points(900, (i) => [(noise(i) - 0.5) * 46, noise(i + 11) * 12, 7 + noise(i + 23) * 18], '#8fa4d8', 0.05, 0.55);
  const roofRain = points(350, (i) => [12 + noise(i + 41) * 8, noise(i + 53) * 12, -27 + noise(i + 67) * 10], '#8fa4d8', 0.04, 0.5);
  const skyRain = points(420, (i) => [(noise(i + 71) - 0.5) * 17, 4.8 + noise(i + 83) * 8, (noise(i + 97) - 0.5) * 13], '#8fa4d8', 0.04, 0.5);
  scene.add(rain, roofRain, skyRain);

  // a soft key light over the person casts their shadow; a faint red rim picks them out of the dark
  const key = new THREE.SpotLight('#ffe3c4', 22, 8, 0.75, 0.8, 1.3);
  key.castShadow = shadows;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.bias = -0.0006;
  key.shadow.normalBias = 0.02;
  const rim = new THREE.PointLight('#ff3b4d', 2.4, 4, 1.4);
  scene.add(key, key.target, rim);

  return {
    update(dt, t, position, heading, camYaw) {
      key.position.set(position.x + Math.sin(camYaw) * 1.4 + 0.5, position.y + 3.9, position.z + Math.cos(camYaw) * 1.4);
      key.target.position.set(position.x, position.y + 0.8, position.z);
      rim.position.set(position.x + Math.sin(heading) * 0.9, position.y + 1.9, position.z + Math.cos(heading) * 0.9);
      if (reducedMotion) return;
      dust.forEach((cloud, i) => (cloud.position.y = Math.sin(t * 0.22 + i) * 0.12));
      for (const [cloud, floor] of [[rain, 0], [roofRain, 0], [skyRain, 4.8]]) {
        const drops = cloud.geometry.attributes.position;
        for (let i = 0; i < drops.count; i++) {
          const y = drops.getY(i) - dt * 11;
          drops.setY(i, y < floor ? y + 12 - floor : y);
        }
        drops.needsUpdate = true;
      }
    },
  };
}
