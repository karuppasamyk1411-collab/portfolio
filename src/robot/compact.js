// Speed: pieces that never move and look the same are welded into one, so the graphics card draws far fewer things.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** materials without pictures count as the same if they look the same */
const looks = (m) =>
  m.map || m.emissiveMap
    ? m.uuid
    : [m.type, m.color?.getHexString(), m.emissive?.getHexString(), m.emissiveIntensity, m.roughness, m.metalness, m.opacity, m.transparent, m.side, m.flatShading, m.toneMapped, m.fog, m.blending, m.depthWrite].join('|');

/** a copy of the mesh's shape placed where the mesh is */
function placed(mesh, matrix) {
  const geometry = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
  for (const name of Object.keys(geometry.attributes)) if (!['position', 'normal', 'uv'].includes(name)) geometry.deleteAttribute(name);
  geometry.clearGroups();
  return geometry.applyMatrix4(matrix);
}

function weld(meshes, matrices) {
  const geometry = mergeGeometries(meshes.map((m, i) => placed(m, matrices[i])));
  if (!geometry) return null;
  const merged = new THREE.Mesh(geometry, meshes[0].material);
  merged.castShadow = meshes[0].castShadow;
  merged.receiveShadow = meshes[0].receiveShadow;
  return merged;
}

/** weld the direct children of `parent`. Anything that moves or hides on its own needs `userData.dynamic`. */
export function compact(parent) {
  const groups = new Map();
  for (const child of parent.children) {
    if (!child.isMesh || child.children.length || child.userData.dynamic || Array.isArray(child.material)) continue;
    const key = `${looks(child.material)}|${child.castShadow}|${child.receiveShadow}|${child.visible}|${child.renderOrder}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(child);
  }
  for (const meshes of groups.values()) {
    if (meshes.length < 2) continue;
    const merged = weld(meshes, meshes.map((m) => (m.updateMatrix(), m.matrix)));
    if (!merged) continue;
    parent.remove(...meshes);
    parent.add(merged);
  }
}

/** weld every moving group of a character (its joints keep working) */
export function compactAll(root) {
  const groups = [];
  root.traverse((o) => {
    if (!o.isMesh) groups.push(o);
  });
  for (const group of groups) compact(group);
}

/** hundreds of blinking lights become a few sets that blink together */
export function blinkSets(scene, lights, sets = 5) {
  scene.updateMatrixWorld(true);
  const groups = new Map();
  lights.forEach((light, i) => {
    const key = `${i % sets}|${light.material.uuid}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(light);
  });
  return [...groups.values()].map((meshes) => {
    const merged = weld(meshes, meshes.map((m) => m.matrixWorld.clone()));
    merged.userData.dynamic = true;
    for (const m of meshes) m.removeFromParent();
    scene.add(merged);
    return merged;
  });
}
