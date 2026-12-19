// The space-flight world: fly a ship around a neon solar system with NOVA as your copilot, land on any planet
// and drive across it. The cyber cluster's planets open the matching part of the portfolio.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import './style.css';
import { PLANETS, SOLAR, START, BLACKHOLE } from './data.js';
import { buildSpace, createShip } from './planets.js';
import { createSurface } from './surface.js';
import { createInterior } from './interior.js';
import { createMultiverse } from './multiverse.js';
import { SPACE_LINES } from './lines.js';
import { infoFor } from './info.js';
import { createVoice } from '../robot/voice.js';

const $ = (s) => document.querySelector(s);
const clamp = THREE.MathUtils.clamp;
const phone = matchMedia('(pointer: coarse)').matches;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const query = new URLSearchParams(location.search);

function main() {
  const canvas = $('#scene');
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  } catch {
    document.body.insertAdjacentHTML('beforeend', '<p style="position:fixed;inset:40% 10% auto;text-align:center">Your browser could not start 3D graphics. <a href="./">Open the portfolio</a>.</p>');
    return;
  }
  const pixelRatio = Math.min(devicePixelRatio, phone ? 1.25 : 1.75);
  renderer.setPixelRatio(pixelRatio);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#02030a');
  const camera = new THREE.PerspectiveCamera(62, 1, 0.3, 9000);
  const renderPass = new RenderPass(scene, camera);
  const composer = new EffectComposer(renderer);
  composer.setPixelRatio(pixelRatio);
  composer.addPass(renderPass);
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.75, 0.55, 0.82));
  composer.addPass(new OutputPass());
  const resize = () => {
    renderer.setSize(innerWidth, innerHeight);
    composer.setSize(innerWidth, innerHeight);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
  };
  addEventListener('resize', resize);
  resize();

  const space = buildSpace(scene);
  const shipRig = createShip();
  scene.add(shipRig.group);
  const multiverse = createMultiverse();
  const shipRig2 = createShip(); // the same ship, flying in the multiverse
  multiverse.scene.add(shipRig2.group);
  let realm = 'solar'; // solar | multiverse
  const rig = () => (realm === 'solar' ? shipRig : shipRig2);

  /* ───────── NOVA, the holo copilot ───────── */
  const voice = createVoice();
  const box = $('#nova');
  const lineEl = $('#nova-line');
  const voiceBtn = $('#nova-voice');
  let typing = null;
  let talkUntil = 0;
  const now = () => performance.now() / 1000;
  const nova = {
    say(name) {
      const text = SPACE_LINES[name];
      if (!text) return;
      clearInterval(typing);
      talkUntil = now() + Math.min(30, 1.2 + text.length * 0.045);
      voice.say(text, name);
      if (reducedMotion) return void (lineEl.textContent = text);
      let i = 0;
      lineEl.textContent = '';
      typing = setInterval(() => {
        lineEl.textContent = text.slice(0, (i += text.length > 160 ? 3 : 2));
        lineEl.scrollTop = lineEl.scrollHeight;
        if (i >= text.length) clearInterval(typing);
      }, 24);
    },
    get talking() {
      return voice.on ? voice.speaking : now() < talkUntil;
    },
  };
  if (!voice.supported) voiceBtn.hidden = true;
  voiceBtn.onclick = () => {
    voice.setOn(!voice.on);
    voiceBtn.textContent = voice.on ? '🔊 voice on' : '🔇 voice off';
    voiceBtn.setAttribute('aria-pressed', String(voice.on));
    if (voice.on && lastLine) voice.say(SPACE_LINES[lastLine], lastLine);
    voiceBtn.blur();
  };
  $('#nova-toggle').onclick = (e) => {
    const closed = box.classList.toggle('closed');
    e.currentTarget.textContent = closed ? '+' : '–';
    e.currentTarget.setAttribute('aria-expanded', String(!closed));
    e.currentTarget.blur();
  };
  if (matchMedia('(max-width: 720px)').matches) $('#nova-toggle').click();
  let lastLine = null;
  const say = (name) => {
    lastLine = name;
    nova.say(name);
  };

  // a small neon hologram of her, drawn on a canvas; her mouth moves while she talks
  const holo = $('#nova-holo');
  const hctx = holo.getContext('2d');
  let holoAt = 0;
  function drawHolo(t) {
    if (t - holoAt < 1 / 14) return;
    holoAt = t;
    const w = holo.width;
    const h = holo.height;
    hctx.clearRect(0, 0, w, h);
    const flicker = 0.8 + Math.random() * 0.2;
    hctx.globalAlpha = flicker;
    const glow = (color, blur) => {
      hctx.strokeStyle = color;
      hctx.fillStyle = color;
      hctx.shadowColor = color;
      hctx.shadowBlur = blur;
    };
    glow('#00e5ff', 10);
    hctx.lineWidth = 2;
    // hair, face, neck and shoulders
    hctx.beginPath();
    hctx.ellipse(60, 56, 30, 36, 0, 0, Math.PI * 2);
    hctx.stroke();
    hctx.beginPath();
    hctx.moveTo(26, 62);
    hctx.bezierCurveTo(14, 20, 52, 4, 78, 10);
    hctx.bezierCurveTo(100, 16, 104, 50, 96, 90);
    hctx.stroke();
    hctx.beginPath();
    hctx.moveTo(26, 62);
    hctx.bezierCurveTo(20, 96, 28, 112, 40, 116);
    hctx.stroke();
    hctx.beginPath();
    hctx.moveTo(50, 92);
    hctx.lineTo(50, 104);
    hctx.moveTo(70, 92);
    hctx.lineTo(70, 104);
    hctx.moveTo(8, 150);
    hctx.bezierCurveTo(10, 118, 36, 108, 50, 104);
    hctx.moveTo(112, 150);
    hctx.bezierCurveTo(110, 118, 84, 108, 70, 104);
    hctx.stroke();
    // eyes and mouth
    glow('#ff2bd6', 8);
    const blink = Math.sin(t * 0.9) > 0.985 ? 1 : 5;
    hctx.beginPath();
    hctx.ellipse(48, 56, 6, blink, 0, 0, Math.PI * 2);
    hctx.ellipse(72, 56, 6, blink, 0, 0, Math.PI * 2);
    hctx.fill();
    const open = nova.talking ? 1 + Math.abs(Math.sin(t * 14)) * 5 : 1;
    hctx.beginPath();
    hctx.ellipse(60, 78, 7, open, 0, 0, Math.PI * 2);
    hctx.fill();
    hctx.shadowBlur = 0;
    // scanlines, and a bright sweep
    hctx.globalAlpha = 0.28;
    hctx.fillStyle = '#021018';
    for (let y = 0; y < h; y += 4) hctx.fillRect(0, y, w, 2);
    hctx.globalAlpha = 0.22;
    hctx.fillStyle = '#9ff6ff';
    hctx.fillRect(0, (t * 40) % h, w, 3);
    hctx.globalAlpha = 1;
  }

  /* ───────── what the planet says about Samy ───────── */
  const infoBox = $('#info');
  let infoFor_ = null;
  let infoDismissed = null;
  function showInfo(id) {
    if (infoDismissed === id) return;
    if (infoFor_ === id && !infoBox.hidden) return;
    const info = infoFor(id);
    if (!info) return;
    infoFor_ = id;
    $('#info-title').textContent = info.title;
    $('#info-lines').innerHTML = info.lines.map((l) => `<li>${l.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c])}</li>`).join('');
    infoBox.hidden = false;
  }
  function hideInfo() {
    infoBox.hidden = true;
    infoFor_ = null;
  }
  $('#info-close').onclick = () => {
    infoDismissed = infoFor_;
    hideInfo();
  };

  /* ───────── input ───────── */
  const held = new Set();
  const KEYS = {
    KeyW: 'thrust', ArrowUp: 'up', KeyS: 'back', ArrowDown: 'down', KeyA: 'strafeL', KeyD: 'strafeR', ArrowLeft: 'left', ArrowRight: 'right',
    ShiftLeft: 'boost', ShiftRight: 'boost', Space: 'jump', KeyC: 'lower', ControlLeft: 'lower',
  };
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === 'KeyE' && !e.repeat) return void useAction();
    const k = KEYS[e.code];
    if (!k) return;
    if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
    held.add(k);
    hideKeys();
  });
  addEventListener('keyup', (e) => held.delete(KEYS[e.code]));
  addEventListener('blur', () => held.clear());
  document.querySelectorAll('[data-hold]').forEach((b) => {
    const k = b.dataset.hold;
    b.addEventListener('pointerdown', (e) => {
      b.setPointerCapture(e.pointerId);
      held.add(`pad-${k}`);
      hideKeys();
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(type, () => held.delete(`pad-${k}`));
  });
  let keysHidden = false;
  function hideKeys() {
    if (keysHidden) return;
    keysHidden = true;
    setTimeout(() => $('#keys').classList.add('fade'), 7000);
  }
  const has = (...names) => names.some((n) => held.has(n));

  let drag = null;
  const steer = { yaw: 0, pitch: 0 };
  canvas.addEventListener('pointerdown', (e) => {
    drag = { x: e.clientX, y: e.clientY };
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag) return;
    steer.yaw -= (e.clientX - drag.x) * 0.0036;
    steer.pitch -= (e.clientY - drag.y) * 0.0036;
    drag = { x: e.clientX, y: e.clientY };
  });
  const endDrag = () => (drag = null);
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  /* ───────── flight ───────── */
  const ship = {
    pos: new THREE.Vector3(...START.pos),
    vel: new THREE.Vector3(),
    yaw: 0,
    pitch: 0,
    bank: 0,
  };
  const point = (from, to) => {
    const d = new THREE.Vector3().subVectors(to, from);
    ship.yaw = Math.atan2(-d.x, -d.z);
    ship.pitch = Math.atan2(d.y, Math.hypot(d.x, d.z));
  };
  point(ship.pos, new THREE.Vector3(...START.look));
  const fwd = new THREE.Vector3();
  const right = new THREE.Vector3();
  const tmp = new THREE.Vector3();
  const camWant = new THREE.Vector3();
  const lookAt = new THREE.Vector3();

  const sunBody = { pos: space.sun.pos, radius: space.sun.radius, def: { id: 'sun', name: 'Sun', neon: '#ffb347' } };
  const bh = space.blackHole;
  const bhBody = { pos: bh.pos, radius: bh.radius, warpDist: 300, def: { id: 'blackhole', name: 'Black Hole', neon: '#ff2bd6' } };
  let inSun = false;
  let mode = 'space'; // space | surface | interior | transition
  let surface = null;
  let interior = null;
  let pending = null; // what the E key will do right now
  let landedOn = null;
  let landDir = new THREE.Vector3(0, 1, 0);
  let warp = null;
  let target = null; // the planet picked in the nav list, whose distance is shown
  let fov = 62;

  function flightInput() {
    return {
      thrust: (has('thrust', 'pad-thrust') ? 1 : 0) - (has('back', 'pad-back') ? 1 : 0),
      strafe: (has('strafeR') ? 1 : 0) - (has('strafeL') ? 1 : 0),
      lift: (has('jump', 'pad-jump') ? 1 : 0) - (has('lower') ? 1 : 0),
      yaw: (has('left', 'pad-left') ? 1 : 0) - (has('right', 'pad-right') ? 1 : 0),
      pitch: (has('up') ? 1 : 0) - (has('down') ? 1 : 0),
      boost: has('boost', 'pad-boost'),
    };
  }

  function flyShip(dt) {
    const input = flightInput();
    ship.yaw += input.yaw * 1.5 * dt + steer.yaw;
    ship.pitch = clamp(ship.pitch + input.pitch * 1.2 * dt + steer.pitch, -1.3, 1.3);
    const turning = input.yaw * 1.5 * dt + steer.yaw;
    steer.yaw = steer.pitch = 0;
    ship.bank += (clamp(turning * 22, -0.7, 0.7) - ship.bank) * Math.min(1, dt * 6);

    fwd.set(-Math.sin(ship.yaw) * Math.cos(ship.pitch), Math.sin(ship.pitch), -Math.cos(ship.yaw) * Math.cos(ship.pitch));
    right.set(Math.cos(ship.yaw), 0, -Math.sin(ship.yaw));
    const accel = input.boost ? 460 : 150;
    tmp.set(0, 0, 0).addScaledVector(fwd, input.thrust).addScaledVector(right, input.strafe * 0.6).addScaledVector(new THREE.Vector3(0, 1, 0), input.lift * 0.6);
    const pushing = tmp.lengthSq() > 0;
    if (pushing) ship.vel.addScaledVector(tmp.normalize(), accel * dt);
    ship.vel.multiplyScalar(Math.exp(-dt * (pushing ? 0.45 : 0.9)));
    const maxSpeed = input.boost ? 560 : 200;
    if (ship.vel.length() > maxSpeed) ship.vel.setLength(maxSpeed);
    ship.pos.addScaledVector(ship.vel, dt);
    rig().setThrust(pushing ? (input.boost ? 1 : 0.55) : 0.08);
    fov += ((62 + (input.boost && pushing ? 14 : 0)) - fov) * Math.min(1, dt * 3);
  }

  /** planets and the Sun are solid */
  function collide() {
    const bodies = space.bodies.map((b) => ({ pos: b.pos, r: b.radius }));
    for (const b of bodies) {
      const d = tmp.subVectors(ship.pos, b.pos);
      const len = d.length();
      const limit = b.r + 2.4;
      if (len < limit) {
        d.normalize();
        ship.pos.copy(b.pos).addScaledVector(d, limit);
        ship.vel.addScaledVector(d, -Math.min(0, ship.vel.dot(d)) * 1.4);
      }
    }
  }

  function startWarp(body) {
    if (mode !== 'space' || realm !== 'solar') return;
    target = body;
    const away = new THREE.Vector3().subVectors(ship.pos, body.pos);
    if (away.lengthSq() < 1) away.set(0, 0, 1);
    away.normalize();
    const to = body.pos.clone().addScaledVector(away, body.warpDist ?? body.radius * 2.8 + 34);
    const length = ship.pos.distanceTo(to);
    warp = { from: ship.pos.clone(), to, t: 0, dur: clamp(length / 520, 2.2, 7), body };
    ship.vel.set(0, 0, 0);
    say('space-warp');
  }
  function runWarp(dt) {
    warp.t += dt / warp.dur;
    const k = Math.min(1, warp.t);
    const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
    ship.pos.lerpVectors(warp.from, warp.to, e);
    const face = tmp.subVectors(warp.body.pos, ship.pos);
    const wantYaw = Math.atan2(-face.x, -face.z);
    const wantPitch = Math.atan2(face.y, Math.hypot(face.x, face.z));
    const turn = Math.min(1, dt * 4);
    ship.yaw += Math.atan2(Math.sin(wantYaw - ship.yaw), Math.cos(wantYaw - ship.yaw)) * turn;
    ship.pitch += (wantPitch - ship.pitch) * turn;
    ship.bank *= 0.9;
    rig().setThrust(1);
    fov = 62 + Math.sin(Math.PI * k) * 30;
    if (warp.t >= 1) warp = null;
  }

  /* ───────── nearest planet, the land prompt and what NOVA says ───────── */
  const landBtn = $('#land');
  let nearest = null;
  let nearestGap = Infinity;
  const announced = new Set();
  const visitedSolar = new Set();
  let announcedAll = false;
  let sunWarned = false;
  let holeWarned = false;

  /** in the multiverse: the bubble you are nearest, and whether you are close enough to step into it */
  function updateBubbles() {
    let best = null;
    let bestGap = Infinity;
    for (const b of multiverse.bubbles) {
      const gap = ship.pos.distanceTo(b.pos) - b.radius;
      if (gap < bestGap) {
        bestGap = gap;
        best = b;
      }
    }
    pending = best && bestGap < 26 && !warp ? { type: 'bubble', body: best } : null;
    showInfo(best && bestGap < 70 ? `bubble-${best.def.id}` : 'multiverse');
    landBtn.hidden = !pending;
    if (pending) landBtn.textContent = `${best.def.url === null ? '⬇ Return to the' : '⬇ Enter'} ${best.def.name}  [E]`;
    $('#hud-where').textContent = best && bestGap < 70 ? best.def.name : 'The multiverse';
    $('#hud-dist').textContent = best ? `${Math.max(0, Math.round(bestGap)).toLocaleString()} u` : '-';
  }

  function updateNearby() {
    if (mode === 'surface') {
      landBtn.hidden = false;
      landBtn.textContent = '🚀 Launch to orbit  [E]';
      return null;
    }
    if (mode === 'interior') return null;
    if (realm === 'multiverse') {
      updateBubbles();
      return null;
    }
    pending = null;
    nearest = null;
    nearestGap = Infinity;
    let infoWanted = null;
    for (const b of space.bodies) {
      const gap = ship.pos.distanceTo(b.pos) - b.radius;
      if (gap < nearestGap) {
        nearestGap = gap;
        nearest = b;
      }
      const id = b.def.id;
      if (gap < b.radius * 3.5 + 60 && gap === nearestGap) infoWanted = id;
      if (gap < b.radius * 3.5 + 60 && !announced.has(id) && !nova.talking) {
        announced.add(id);
        say(`space-${id}`);
        if (SOLAR.some((p) => p.id === id)) {
          visitedSolar.add(id);
        }
      } else if (gap > b.radius * 9 + 260) announced.delete(id);
    }
    if (!announcedAll && visitedSolar.size === SOLAR.length && !nova.talking) {
      announcedAll = true;
      say('space-visited');
    }
    const holeGap = ship.pos.distanceTo(bh.pos) - bh.radius;
    if (holeGap < 420) infoWanted = 'blackhole';
    if (holeGap < 420 && !holeWarned && !nova.talking) {
      holeWarned = true;
      say('space-blackhole');
    } else if (holeGap > 900) holeWarned = false;
    if (inSun) infoWanted = 'sun';
    if (infoWanted) showInfo(infoWanted);
    else {
      infoDismissed = null;
      if (mode === 'space') hideInfo();
    }
    const sunGap = ship.pos.length() - space.sun.radius;
    if (sunGap < 150 && sunGap > 0 && !sunWarned && !nova.talking) {
      sunWarned = true;
      say('space-sun');
    } else if (sunGap > 400) sunWarned = false;

    const canLand = mode === 'space' && !warp && nearest && nearestGap < Math.max(18, nearest.radius * 0.9);
    if (inSun && mode === 'space') {
      pending = { type: 'sun' };
      landBtn.hidden = false;
      landBtn.textContent = '☀ Step out as a person  [E]';
      return null;
    }
    if (canLand) pending = { type: 'planet', body: nearest };
    landBtn.hidden = !canLand;
    if (canLand) landBtn.textContent = `${nearest.def.cluster || nearest.def.portal ? '⬇ Enter' : '⬇ Land on'} ${nearest.def.name}  [E]`;
    return canLand ? nearest : null;
  }

  /* ───────── landing and launching ───────── */
  const fade = $('#fade');
  const wait = (ms) => new Promise((r) => setTimeout(r, reducedMotion ? 0 : ms));

  async function land(body) {
    if (mode !== 'space') return;
    mode = 'transition';
    landBtn.hidden = true;
    landDir.subVectors(ship.pos, body.pos).normalize();
    say(body.def.cluster || body.def.portal ? 'space-portal' : 'space-land');
    fade.classList.add('on');
    await wait(750);
    if (body.def.cluster || body.def.portal) {
      const d = body.def;
      location.href = d.portal ? d.portal : `world.html?play#${d.hash}`;
      return;
    }
    enterSurface(body);
    fade.classList.remove('on');
  }

  function enterSurface(body) {
    landedOn = body;
    surface = createSurface(body.def);
    renderPass.scene = surface.scene;
    surface.followWith(camera, 0, true);
    mode = 'surface';
    shipRig.group.visible = false;
    $('#hud-where-label').textContent = 'PLANET';
    $('#hud-where').textContent = body.def.name;
    $('#hud-gravity-row').hidden = false;
    $('#hud-gravity').textContent = `${body.def.surface.gravity.toFixed(2)} g`;
    $('#navcomputer').classList.add('disabled');
    infoDismissed = null;
    showInfo(body.def.id);
    setTimeout(() => {
      if (mode === 'surface') say(`space-arrive-${body.def.id}`);
    }, 900);
  }

  async function launch() {
    if (mode !== 'surface') return;
    mode = 'transition';
    landBtn.hidden = true;
    say('space-launch');
    fade.classList.add('on');
    await wait(750);
    surface.dispose();
    surface = null;
    renderPass.scene = scene;
    const body = landedOn;
    ship.pos.copy(body.pos).addScaledVector(landDir, body.radius + 16);
    ship.vel.set(0, 0, 0);
    ship.yaw = Math.atan2(-landDir.x, -landDir.z);
    ship.pitch = 0;
    shipRig.group.visible = true;
    hideInfo();
    mode = 'space';
    $('#hud-where-label').textContent = 'NEAREST';
    $('#hud-gravity-row').hidden = true;
    $('#navcomputer').classList.remove('disabled');
    camera.fov = 62;
    camera.updateProjectionMatrix();
    chaseShip(0, true);
    fade.classList.remove('on');
  }

  const hudIdle = () => {
    $('#hud-where-label').textContent = 'NEAREST';
    $('#hud-gravity-row').hidden = true;
    $('#navcomputer').classList.toggle('disabled', realm !== 'solar');
    camera.fov = 62;
    camera.updateProjectionMatrix();
  };

  /** step out of the ship and walk around inside the Sun or a black hole */
  async function enterInterior(kind) {
    if (mode !== 'space') return;
    mode = 'transition';
    landBtn.hidden = true;
    say(kind === 'sun' ? 'space-sun-person' : 'space-bh-inside');
    fade.classList.add('on');
    await wait(750);
    interior = createInterior(kind);
    renderPass.scene = interior.scene;
    interior.followWith(camera, 0, true);
    mode = 'interior';
    rig().group.visible = false;
    $('#hud-where-label').textContent = 'INSIDE';
    $('#hud-where').textContent = kind === 'sun' ? 'The Sun' : 'Black hole';
    $('#navcomputer').classList.add('disabled');
    infoDismissed = null;
    showInfo(kind === 'sun' ? 'sun' : 'blackhole');
    fade.classList.remove('on');
  }

  /** put the ship outside the black hole, facing the way home */
  function parkOutsideHole() {
    const away = new THREE.Vector3().subVectors(new THREE.Vector3(0, 0, 0), bh.pos).normalize();
    ship.pos.copy(bh.pos).addScaledVector(away, 330);
    ship.vel.set(0, 0, 0);
    point(ship.pos, new THREE.Vector3(0, 0, 0));
  }

  async function leaveInterior(toMultiverse = false) {
    if (mode !== 'interior') return;
    const kind = interior.kind;
    mode = 'transition';
    landBtn.hidden = true;
    fade.classList.add('on');
    await wait(750);
    interior.dispose();
    interior = null;
    hideInfo();
    if (toMultiverse) {
      realm = 'multiverse';
      renderPass.scene = multiverse.scene;
      ship.pos.set(0, 14, 250);
      ship.vel.set(0, 0, 0);
      point(ship.pos, new THREE.Vector3(0, 0, 0));
      inSun = false;
      say('space-multiverse');
    } else {
      renderPass.scene = realm === 'solar' ? scene : multiverse.scene;
      if (kind === 'blackhole') parkOutsideHole();
    }
    rig().group.visible = true;
    mode = 'space';
    hudIdle();
    chaseShip(0, true);
    fade.classList.remove('on');
  }

  async function enterBubble(b) {
    if (mode !== 'space') return;
    mode = 'transition';
    landBtn.hidden = true;
    fade.classList.add('on');
    if (b.def.url === null) {
      say('space-return');
      await wait(750);
      realm = 'solar';
      renderPass.scene = scene;
      hideInfo();
      parkOutsideHole();
      mode = 'space';
      hudIdle();
      chaseShip(0, true);
      fade.classList.remove('on');
      return;
    }
    say('space-portal');
    await wait(750);
    location.href = b.def.url;
  }

  function useAction() {
    if (mode === 'surface') return void launch();
    if (mode === 'interior') return void leaveInterior(interior.kind === 'blackhole' && interior.portalNear);
    if (mode !== 'space' || warp) return;
    updateNearby();
    if (!pending) return;
    if (pending.type === 'planet') land(pending.body);
    else if (pending.type === 'sun') enterInterior('sun');
    else if (pending.type === 'bubble') enterBubble(pending.body);
  }
  landBtn.onclick = useAction;

  /* ───────── cameras ───────── */
  function chaseShip(dt, snap = false) {
    fwd.set(-Math.sin(ship.yaw) * Math.cos(ship.pitch), Math.sin(ship.pitch), -Math.cos(ship.yaw) * Math.cos(ship.pitch));
    rig().group.position.copy(ship.pos);
    rig().group.rotation.set(ship.pitch, ship.yaw, ship.bank, 'YXZ');
    const back = 14 + ship.vel.length() * 0.012;
    camWant.copy(ship.pos).addScaledVector(fwd, -back);
    camWant.y += 4.2;
    if (snap) camera.position.copy(camWant);
    else camera.position.lerp(camWant, 1 - Math.exp(-dt * 7));
    camera.up.set(0, 1, 0);
    lookAt.copy(ship.pos).addScaledVector(fwd, 24);
    camera.lookAt(lookAt);
    if (Math.abs(camera.fov - fov) > 0.05) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
  }

  /* ───────── nav list ───────── */
  const navList = $('#nav-list');
  const group = (title, list) => {
    const h = document.createElement('h3');
    h.textContent = title;
    navList.appendChild(h);
    for (const p of list) {
      const b = document.createElement('button');
      b.type = 'button';
      b.innerHTML = `<i style="color:${p.neon}"></i>${p.name}`;
      b.dataset.id = p.id;
      b.onclick = () => {
        startWarp(p.id === 'sun' ? sunBody : p.id === 'blackhole' ? bhBody : space.bodies.find((x) => x.def.id === p.id));
        if (matchMedia('(max-width: 720px)').matches) $('#navcomputer').classList.add('closed');
        b.blur();
      };
      navList.appendChild(b);
    }
  };
  group('SOLAR SYSTEM', [{ id: 'sun', name: 'Sun', neon: '#ffb347' }, ...PLANETS.filter((p) => !p.cluster), { id: 'blackhole', name: 'Black Hole', neon: '#ff2bd6' }]);
  group('AROUND EARTH', PLANETS.filter((p) => p.cluster));
  $('#nav-toggle').onclick = (e) => {
    const closed = $('#navcomputer').classList.toggle('closed');
    e.currentTarget.textContent = closed ? 'NAV ▸' : 'NAV ▾';
    e.currentTarget.setAttribute('aria-expanded', String(!closed));
    e.currentTarget.blur();
  };
  if (matchMedia('(max-width: 720px)').matches) $('#nav-toggle').click();

  /* ───────── start-up options for sharing and testing: ?at=mars flies you there, ?land=mars lands you ───────── */
  const parkAt = (id) => {
    const body = space.bodies.find((b) => b.def.id === id);
    if (!body) return null;
    ship.pos.copy(body.pos).add(new THREE.Vector3(0, body.radius * 0.6 + 10, body.radius * 2.6 + 40));
    point(ship.pos, body.pos);
    return body;
  };
  if (query.get('at')) target = parkAt(query.get('at'));
  const landId = query.get('land');
  if (landId) {
    const body = parkAt(landId);
    if (body && !body.def.cluster && !body.def.portal) {
      landDir.subVectors(ship.pos, body.pos).normalize();
      enterSurface(body);
    }
  }

  if (mode === 'space') chaseShip(0, true);
  // ?debug exposes the flight state, for testing the landing flow without hours of flying
  if (query.has('debug')) window.__space = { ship, space, land, launch, startWarp, useAction, enterInterior, leaveInterior, enterBubble, multiverse, get realm() { return realm; }, get interior() { return interior; }, get mode() { return mode; }, get frames() { return frames; }, get surface() { return surface; } };

  /* ───────── loop ───────── */
  const clock = new THREE.Clock();
  let frames = 0;
  let t = 0;
  let nearbyTimer = 0;
  renderer.setAnimationLoop(() => {
    const dt = Math.min(clock.getDelta(), 0.05);
    t += dt;
    frames++;
    // textures are drawn a few per frame after the first picture, so the page opens fast
    if (frames > 2 && space.textureQueue.length) {
      try {
        space.textureQueue.shift()();
      } catch (error) {
        console.warn('planet texture skipped', error);
      }
    }
    if (frames === 4) {
      $('#boot').classList.add('gone');
      setTimeout(() => say('space-intro'), 1400);
    }

    if (mode === 'space' && realm === 'multiverse') {
      if (warp) runWarp(dt);
      else flyShip(dt);
      chaseShip(dt);
      multiverse.update(dt, t, camera.position);
      nearbyTimer -= dt;
      if (nearbyTimer <= 0) {
        nearbyTimer = 0.12;
        updateBubbles();
        $('#hud-speed').textContent = Math.round(ship.vel.length() * 10).toLocaleString();
      }
    } else if (mode === 'space') {
      if (warp) runWarp(dt);
      else flyShip(dt);
      collide();
      // the black hole pulls ships in from afar, and falling past its edge leads inside
      const toHole = tmp.subVectors(bh.pos, ship.pos);
      const holeDist = toHole.length();
      const holeGap = holeDist - bh.radius;
      if (!warp && holeGap < BLACKHOLE.pull) ship.vel.addScaledVector(toHole.normalize(), 420 * (1 - holeGap / BLACKHOLE.pull) ** 2 * dt);
      if (!warp && holeDist < bh.radius * 1.05) enterInterior('blackhole');
      const inside = ship.pos.length() < space.sun.radius;
      if (inside !== inSun) {
        inSun = inside;
        space.setInside(inside);
        if (inside) say('space-insun');
      }
      if (inside) ship.vel.multiplyScalar(Math.exp(-dt * 0.5)); // it is thick in here
      chaseShip(dt);
      space.update(dt, camera.position);
      nearbyTimer -= dt;
      if (nearbyTimer <= 0) {
        nearbyTimer = 0.12;
        updateNearby();
        const best = target ?? nearest;
        $('#hud-speed').textContent = Math.round(ship.vel.length() * 10).toLocaleString();
        $('#hud-where').textContent = inSun ? 'Inside the Sun' : nearest ? nearest.def.name : '-';
        const focus = target ?? nearest;
        $('#hud-dist').textContent = focus ? `${Math.max(0, Math.round(ship.pos.distanceTo(focus.pos) - focus.radius)).toLocaleString()} u` : '-';
        for (const b of navList.querySelectorAll('button')) b.classList.toggle('here', best && b.dataset.id === best.def.id);
      }
    } else if (mode === 'interior') {
      const input = flightInput();
      interior.update(dt, {
        thrust: clamp(input.thrust + (has('up') ? 1 : 0) - (has('down') ? 1 : 0), -1, 1),
        steer: (has('left', 'pad-left', 'strafeL') ? 1 : 0) - (has('right', 'pad-right', 'strafeR') ? 1 : 0),
        boost: input.boost,
      });
      interior.followWith(camera, dt);
      landBtn.hidden = false;
      landBtn.textContent = interior.kind === 'sun' ? '🚀 Back to the ship  [E]' : interior.portalNear ? '🌀 Step through the gate  [E]' : '🚀 Leave the black hole  [E]';
    } else if (mode === 'surface') {
      const input = flightInput();
      surface.update(dt, {
        thrust: clamp(input.thrust + (has('up') ? 1 : 0) - (has('down') ? 1 : 0), -1, 1),
        steer: (has('left', 'pad-left', 'strafeL') ? 1 : 0) - (has('right', 'pad-right', 'strafeR') ? 1 : 0),
        boost: input.boost,
        jump: has('jump', 'pad-jump'),
      });
      surface.followWith(camera, dt);
      if (camera.fov !== 62) {
        camera.fov = 62;
        camera.updateProjectionMatrix();
      }
      $('#hud-speed').textContent = Math.round(surface.speed * 10).toLocaleString();
      $('#hud-dist').textContent = surface.airborne ? 'airborne' : 'on the ground';
      updateNearby();
    }
    drawHolo(t);
    composer.render();
  });
}

main();
