import test from 'node:test';
import assert from 'node:assert/strict';
import { route, nextTurn } from './nav.js';
import { RIVER, BRIDGES } from './layout.js';

test('a route across the river uses a bridge', () => {
  const r = route([-165, 52], [55, -80]);
  for (let i = 1; i < r.points.length; i++) {
    const [ax, az] = r.points[i - 1];
    const [bx, bz] = r.points[i];
    const crosses = (az - RIVER.z0) * (bz - RIVER.z0) < 0 || (az - RIVER.z1) * (bz - RIVER.z1) < 0;
    if (crosses) assert.ok(BRIDGES.includes(ax) && ax === bx, `crossing at x=${ax}`);
  }
  assert.ok(r.length > 100);
});

test('the next turn has a direction and a distance', () => {
  const t = nextTurn(route([-165, 30], [55, -80]));
  assert.ok(['left', 'right', 'arrive'].includes(t.dir));
  assert.ok(t.dist >= 0);
});
