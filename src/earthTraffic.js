// Traffic on My Earth: cars, vans and lorries drive up and down the planet's roads, keeping to the left
// as in the UK, turning round at the end of each road, and slowing down behind Samy's car.
import * as THREE from 'three';
import { R, placeOnSurface } from './utils.js';
import { createTraffic } from './drive/car.js';

const STEP = 0.5; // road points are this far apart (see roads.js)
const LANE = 0.6; // lane centre, metres-ish to the left of the road's centre line

export function createEarthTraffic(scene, paths) {
  const usable = paths.filter((p) => p.length > 12);
  const kinds = ['car', 'car', 'van', 'car', 'lorry', 'car', 'car', 'van', 'car', 'car', 'lorry', 'car', 'car', 'car'];
  const cars = kinds.map((kind, i) => {
    const t = createTraffic(kind, i + 2);
    t.group.scale.setScalar(kind === 'lorry' ? 0.42 : 0.55); // the planet is drawn smaller than life
    scene.add(t.group);
    const path = usable[i % usable.length];
    return {
      group: t.group,
      path,
      u: Math.random() * (path.length - 1) * STEP,
      dir: i % 2 ? 1 : -1,
      speed: kind === 'lorry' ? 5 : 6.5 + Math.random() * 4,
      cur: 0,
      pos: new THREE.Vector3(),
    };
  });

  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const tangent = new THREE.Vector3();
  const side = new THREE.Vector3();
  const ahead = new THREE.Vector3();

  function pointAt(path, u, out) {
    const f = THREE.MathUtils.clamp(u / STEP, 0, path.length - 1.001);
    const i = Math.floor(f);
    return out.copy(path[i]).lerp(path[i + 1], f - i).normalize();
  }

  return {
    /** move the traffic; returns true when a car hits Samy's car (state.pos is a unit direction) */
    update(dt, state) {
      let hit = false;
      for (const c of cars) {
        const end = (c.path.length - 1) * STEP;
        // slow down when Samy's car is just ahead in this lane
        let limit = c.speed;
        pointAt(c.path, c.u + c.dir * 2.5, ahead);
        if (ahead.distanceTo(state.pos) * R < 2.2) limit = Math.min(limit, Math.abs(state.speed) * 0.9);
        c.cur += (limit - c.cur) * Math.min(1, dt * 2);
        c.u += c.dir * c.cur * dt;
        if (c.u >= end || c.u <= 0) {
          c.u = THREE.MathUtils.clamp(c.u, 0, end);
          c.dir *= -1; // turn round at the end of the road
        }
        pointAt(c.path, c.u, a);
        pointAt(c.path, c.u + c.dir * STEP, b);
        tangent.subVectors(b, a).normalize();
        side.crossVectors(a, tangent).normalize(); // to the right of the direction of travel
        c.pos.copy(a).addScaledVector(side, -LANE / R).normalize(); // keep left
        placeOnSurface(c.group, c.pos, { face: b.clone().addScaledVector(side, -LANE / R), lift: 0.02 });
        if (c.pos.distanceTo(state.pos) * R < 1.9) hit = true;
      }
      return hit;
    },
  };
}
