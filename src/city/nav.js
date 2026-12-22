// Sat-nav for the Newcastle world: the road network as a graph, the shortest route along real roads
// (over the bridges, never through the river), road names, and the next turn.
import { AVENUES, STREETS, BRIDGES } from './layout.js';

/** road names, Newcastle-flavoured */
export const STREET_NAMES = { '-220': 'Barrack Road', '-130': 'Northumberland Road', '-30': 'Quayside', 30: 'Gateshead Quays', 130: 'High Street', 220: 'Askew Road' };
export const AVENUE_NAMES = { '-220': 'Gallowgate', '-110': 'Grainger Street', 0: 'Grey Street', 110: 'Pilgrim Street', 220: 'Shields Road' };
export const BRIDGE_NAMES = { '-110': 'the green arch bridge', 0: 'the swing bridge', 110: 'the white arch bridge' };

/** every stretch of road between two junctions: { a: [x, z], b: [x, z], name } */
export function roadEdges() {
  const edges = [];
  for (const z of STREETS) {
    for (let i = 0; i < AVENUES.length - 1; i++) edges.push({ a: [AVENUES[i], z], b: [AVENUES[i + 1], z], name: STREET_NAMES[z] });
  }
  for (const x of AVENUES) {
    for (let j = 0; j < STREETS.length - 1; j++) {
      const z0 = STREETS[j];
      const z1 = STREETS[j + 1];
      const crossesRiver = z0 < 0 && z1 > 0;
      if (crossesRiver && !BRIDGES.includes(x)) continue;
      edges.push({ a: [x, z0], b: [x, z1], name: crossesRiver ? BRIDGE_NAMES[x] : AVENUE_NAMES[x] });
    }
  }
  return edges;
}

const EDGES = roadEdges();
const key = ([x, z]) => `${x},${z}`;

/** the closest point on any road to (x, z) */
function snap(x, z) {
  let best = null;
  for (const e of EDGES) {
    const [ax, az] = e.a;
    const [bx, bz] = e.b;
    const dx = bx - ax;
    const dz = bz - az;
    const len2 = dx * dx + dz * dz;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / len2));
    const px = ax + dx * t;
    const pz = az + dz * t;
    const d = Math.hypot(x - px, z - pz);
    if (!best || d < best.d) best = { d, p: [px, pz], edge: e };
  }
  return best;
}

/** shortest route along the roads from one spot to another: a list of [x, z] points */
export function route(from, to) {
  const s = snap(...from);
  const t = snap(...to);
  // the junctions, plus where the start and the end join the road
  const adj = new Map();
  const link = (p, q, name) => {
    const d = Math.hypot(p[0] - q[0], p[1] - q[1]);
    for (const [u, v] of [[p, q], [q, p]]) {
      if (!adj.has(key(u))) adj.set(key(u), { p: u, out: [] });
      adj.get(key(u)).out.push({ to: v, d, name });
    }
  };
  for (const e of EDGES) {
    const splits = [s, t].filter((x) => x.edge === e).map((x) => x.p);
    const pts = [e.a, ...splits, e.b].sort((p, q) => Math.hypot(p[0] - e.a[0], p[1] - e.a[1]) - Math.hypot(q[0] - e.a[0], q[1] - e.a[1]));
    for (let i = 0; i < pts.length - 1; i++) link(pts[i], pts[i + 1], e.name);
  }
  // Dijkstra
  const dist = new Map([[key(s.p), 0]]);
  const prev = new Map();
  const open = new Set([key(s.p)]);
  while (open.size) {
    let u = null;
    for (const k of open) if (u === null || dist.get(k) < dist.get(u)) u = k;
    open.delete(u);
    if (u === key(t.p)) break;
    for (const { to: v, d, name } of adj.get(u)?.out ?? []) {
      const nd = dist.get(u) + d;
      if (nd < (dist.get(key(v)) ?? Infinity)) {
        dist.set(key(v), nd);
        prev.set(key(v), { from: u, name, p: v });
        open.add(key(v));
      }
    }
  }
  const path = [];
  const names = [];
  let k = key(t.p);
  path.unshift(t.p);
  while (prev.has(k)) {
    const step = prev.get(k);
    names.unshift(step.name);
    k = step.from;
    path.unshift(adj.get(k).p);
  }
  return { points: [from, ...path, to], names: ['', ...names, ''], length: (dist.get(key(t.p)) ?? 0) + s.d + t.d };
}

/** the next turn along a route, seen from the car: { dir: 'left' | 'right' | 'arrive', dist, onto } */
export function nextTurn(r) {
  const p = r.points;
  let travelled = 0;
  for (let i = 1; i < p.length - 1; i++) {
    travelled += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
    const ax = p[i][0] - p[i - 1][0];
    const az = p[i][1] - p[i - 1][1];
    const bx = p[i + 1][0] - p[i][0];
    const bz = p[i + 1][1] - p[i][1];
    const la = Math.hypot(ax, az);
    const lb = Math.hypot(bx, bz);
    if (la < 3 || lb < 3) continue;
    const cos = (ax * bx + az * bz) / (la * lb);
    if (cos < 0.7) {
      // x east, z south: a positive cross product is a right turn
      const cross = ax * bz - az * bx;
      return { dir: cross > 0 ? 'right' : 'left', dist: travelled, onto: r.names[i + 1] || '' };
    }
  }
  return { dir: 'arrive', dist: r.length, onto: '' };
}
