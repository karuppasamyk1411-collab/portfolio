// Home: Samy's private spot in Newcastle upon Tyne, right next to where the car starts.
// The house is the way into the Mr. Robot apartment: drive up to its door to go inside.
// A gated driveway, a modern house with lit windows, a sign with the city's coordinates,
// and a green steel arch bridge over a strip of river, as the Tyne has.
import * as THREE from 'three';
import { walk, placeOnSurface, makeLabel, NEON, glowMat, neonEdges, DARK_METAL } from './utils.js';
import { START, START_FWD } from './rover.js';

const at = (angle, dist) => walk(START, START_FWD.clone().applyAxisAngle(START, angle), dist);

export function createHome(scene, obstacles) {
  const wall = new THREE.MeshStandardMaterial({ color: '#d9dde4', roughness: 0.8, flatShading: true });
  const dark = new THREE.MeshStandardMaterial({ color: '#1b2030', roughness: 0.6, metalness: 0.3, flatShading: true });
  const warm = glowMat('#ffc27a', 1.6);
  const add = (parent, geo, mat, x, y, z) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  };

  /* the house, facing the car */
  const houseDir = at(0.95, 17);
  const house = new THREE.Group();
  add(house, new THREE.BoxGeometry(7, 3, 4.6), wall, 0, 1.5, 0);
  add(house, new THREE.BoxGeometry(4.6, 2.6, 4.2), wall, -1.0, 4.3, -0.2);
  add(house, new THREE.BoxGeometry(7.4, 0.25, 5), dark, 0, 3.1, 0);
  add(house, new THREE.BoxGeometry(5, 0.25, 4.6), dark, -1.0, 5.7, -0.2);
  for (const x of [-2.4, -0.9]) add(house, new THREE.BoxGeometry(1.0, 1.1, 0.06), warm, x, 1.6, 2.32);
  for (const x of [-2.4, -0.9, 0.6]) add(house, new THREE.BoxGeometry(1.0, 1.0, 0.06), warm, x - 0.4, 4.3, 1.92);
  const garage = add(house, new THREE.BoxGeometry(2.5, 2.2, 0.06), dark, 2.2, 1.1, 2.32);
  neonEdges(garage, NEON.cyan, 1.8);
  add(house, new THREE.BoxGeometry(0.9, 2, 0.06), dark, 0.4, 1, 2.32);
  placeOnSurface(house, houseDir, { face: START, lift: -0.1 });
  scene.add(house);
  obstacles.push({ dir: houseDir, radius: 4.2 });
  const doorSign = makeLabel('MY APARTMENT', { height: 0.5, color: NEON.magenta });
  doorSign.position.set(0.4, 3.6, 2.5);
  house.add(doorSign);

  /* a gate and low walls either side of the drive, with a PRIVATE sign */
  const gateDir = at(0.95, 10.5);
  const gate = new THREE.Group();
  for (const s of [-1, 1]) {
    add(gate, new THREE.BoxGeometry(0.5, 1.8, 0.5), dark, s * 2.2, 0.9, 0);
    add(gate, new THREE.BoxGeometry(3.2, 0.9, 0.3), wall, s * 4.0, 0.45, 0);
    add(gate, new THREE.SphereGeometry(0.16, 10, 8), glowMat(NEON.cyan, 3), s * 2.2, 1.95, 0);
  }
  const privateSign = makeLabel('PRIVATE', { height: 0.45, color: NEON.magenta });
  privateSign.position.set(0, 2.5, 0);
  gate.add(privateSign);
  placeOnSurface(gate, gateDir, { face: START });
  scene.add(gate);
  const side = START_FWD.clone().applyAxisAngle(START, 0.95 + Math.PI / 2);
  for (const s of [-1, 1]) obstacles.push({ dir: walk(gateDir, side, s * 3.6), radius: 1.6 });

  /* the city sign, by the start */
  const signDir = at(-0.25, 7.5);
  const sign = new THREE.Group();
  add(sign, new THREE.BoxGeometry(0.12, 2.4, 0.12), DARK_METAL, 0, 1.2, 0);
  const board = add(sign, new THREE.BoxGeometry(3.4, 1.0, 0.1), dark, 0, 2.5, 0);
  neonEdges(board, NEON.cyan, 2);
  const city = makeLabel('NEWCASTLE UPON TYNE', { height: 0.34, color: '#e8fbff' });
  city.position.set(0, 2.68, 0.1);
  const coords = makeLabel('UK · 54.97°N 1.61°W', { height: 0.24, color: NEON.cyan });
  coords.position.set(0, 2.3, 0.1);
  sign.add(city, coords);
  placeOnSurface(sign, signDir, { face: START });
  scene.add(sign);
  obstacles.push({ dir: signDir, radius: 0.5 });

  /* the river and its green arch bridge, a little way off */
  const bridgeDir = at(2.3, 30);
  const bridge = new THREE.Group();
  add(bridge, new THREE.BoxGeometry(5, 0.08, 22), new THREE.MeshStandardMaterial({ color: '#0d3a66', roughness: 0.1, metalness: 0.6, emissive: '#0a2a55', emissiveIntensity: 0.5 }), 0, 0.05, 0);
  const green = new THREE.MeshStandardMaterial({ color: '#2f7d5a', roughness: 0.5, metalness: 0.5, flatShading: true });
  add(bridge, new THREE.BoxGeometry(16, 0.35, 2.2), green, 0, 1.4, 0);
  for (const s of [-1, 1]) {
    const arch = new THREE.Mesh(new THREE.TorusGeometry(7.2, 0.18, 6, 40, Math.PI), green);
    arch.position.set(0, 0.2, s * 1.0);
    bridge.add(arch);
    for (let i = -3; i <= 3; i++) {
      const x = i * 1.9;
      const top = Math.sqrt(Math.max(0, 7.2 * 7.2 - x * x)) + 0.2;
      add(bridge, new THREE.BoxGeometry(0.06, top - 1.4, 0.06), green, x, (top + 1.4) / 2, s * 1.0);
    }
    add(bridge, new THREE.BoxGeometry(1.2, 2.8, 1.2), wall, s * 8.4, 1.4, 0);
  }
  placeOnSurface(bridge, bridgeDir, { face: START });
  scene.add(bridge);
  for (const s of [-1, 1]) obstacles.push({ dir: walk(bridgeDir, START_FWD.clone().applyAxisAngle(START, 2.3 + Math.PI / 2), s * 8.4), radius: 1.2 });
  return { doorDir: houseDir };
}
