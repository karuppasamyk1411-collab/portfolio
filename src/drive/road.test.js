import test from 'node:test';
import assert from 'node:assert/strict';
import { roadX, roadSlope, LANES, ONCOMING } from './road.js';

test('the road heading matches the shape of the road', () => {
  for (const s of [0, 120, 777, 3000, 12345]) {
    const numeric = (roadX(s + 0.01) - roadX(s - 0.01)) / 0.02;
    assert.ok(Math.abs(numeric - roadSlope(s)) < 1e-4, `slope at ${s}`);
  }
});

test('you drive on the left, lanes are 3.6 m or more apart and stay clear of the barrier', () => {
  assert.ok(LANES.every((l) => l < -1.4));
  assert.ok(ONCOMING.every((l) => l > 1.4));
  for (let i = 1; i < LANES.length; i++) assert.ok(LANES[i] - LANES[i - 1] >= 3.6 - 1e-9);
});
