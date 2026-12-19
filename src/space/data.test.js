// Checks on the planet data behind the space-flight world: plain data, so these run without a browser.
import test from 'node:test';
import assert from 'node:assert/strict';
import { PLANETS, SOLAR, SECTIONS, START, SUN } from './data.js';

// the sections the cyber planet's own navigation knows how to jump to (src/ui.js)
const WORLD_SECTIONS = ['about', 'projects', 'skills', 'experience', 'certs', 'thm', 'contact'];

test('every planet has a unique id and a finite position', () => {
  const ids = PLANETS.map((p) => p.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const p of PLANETS) assert.ok(p.pos.every(Number.isFinite), `${p.id} position`);
});

test('the solar system has all eight planets', () => {
  assert.deepEqual(
    SOLAR.map((p) => p.id),
    ['mercury', 'venus', 'earth', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune'],
  );
});

test('every planet you can land on has a surface and a gravity', () => {
  for (const p of SOLAR) {
    assert.ok(p.surface, `${p.id} surface`);
    assert.ok(p.surface.gravity > 0, `${p.id} gravity`);
    assert.equal(p.surface.sky.length, 2, `${p.id} sky`);
    assert.ok(p.surface.ground.length >= 2, `${p.id} ground`);
    assert.ok(p.fact && p.arrive, `${p.id} lines`);
  }
});

test('Earth is home: landing opens the portfolio planet, and the ship starts in orbit around it', () => {
  const earth = PLANETS.find((p) => p.id === 'earth');
  assert.ok(earth.portal.startsWith('world.html'));
  assert.ok(Math.hypot(...START.pos.map((v, i) => v - earth.pos[i])) < 150);
});

test('each portfolio planet opens a section the portfolio world can show', () => {
  assert.deepEqual(SECTIONS.map((s) => s.hash).sort(), [...WORLD_SECTIONS].sort());
});

test('planets do not overlap each other or the Sun, and the ship starts in clear space', () => {
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  for (let i = 0; i < PLANETS.length; i++) {
    const a = PLANETS[i];
    assert.ok(dist(a.pos, [0, 0, 0]) > a.radius + SUN.radius + 20, `${a.id} clear of the Sun`);
    assert.ok(dist(a.pos, START.pos) > a.radius + 20, `start clear of ${a.id}`);
    for (const b of PLANETS.slice(i + 1)) assert.ok(dist(a.pos, b.pos) > a.radius + b.radius + 12, `${a.id} and ${b.id} apart`);
  }
});

test('the black hole is far from every planet, and the multiverse has a way home plus the other worlds', async () => {
  const { BLACKHOLE, UNIVERSES } = await import('./data.js');
  for (const p of PLANETS) {
    const d = Math.hypot(...p.pos.map((v, i) => v - BLACKHOLE.pos[i]));
    assert.ok(d > BLACKHOLE.pull + p.radius + 100, `${p.id} clear of the black hole's pull`);
  }
  assert.equal(new Set(UNIVERSES.map((u) => u.id)).size, UNIVERSES.length);
  assert.ok(UNIVERSES.some((u) => u.url === null), 'a bubble that returns home');
  for (const file of ['world.html', 'robot.html']) assert.ok(UNIVERSES.some((u) => u.url?.startsWith(file)), `a bubble for ${file}`);
});
