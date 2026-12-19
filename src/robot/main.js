// The Mr. Robot world: its own page. You walk a person through the house; each station tells part of the portfolio.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import './style.css';
import { buildHouse, roomAt, ROOMS, ROOM_LIGHTS, WAYPOINTS, HEIGHT, ROOF, LIFT } from './house.js';
import { createAssistant } from './assistant.js';
import { createFootsteps } from './footsteps.js';
import { addRealism } from '../realism.js';
import { createPerson } from './person.js';
import { STATIONS, buildStations } from './stations.js';
import { contentFor } from './content.js';
import { createAtmosphere } from './atmosphere.js';
import { compact } from './compact.js';
import { BED, CHAIR } from './bedroom.js';

const $ = (s) => document.querySelector(s);
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
// the guided tour, in order
const TOUR = ['about', 'skills', 'projects', ...STATIONS.filter((s) => s.id.startsWith('project-')).map((s) => s.id), 'experience', 'certs', 'bedroom', 'rooftop', 'lift', 'contact'];

function showPanel(id) {
  const content = contentFor(id);
  $('#panel-kicker').textContent = content.kicker;
  $('#panel-title').textContent = content.title;
  $('#panel-body').innerHTML = content.html;
  $('#panel').hidden = false;
  $('#panel').scrollTop = 0;
}

/** small floor plan: rooms you have visited light up */
function floorMap(canvas, visited) {
  const ctx = canvas.getContext('2d');
  const [W, H] = [canvas.width, canvas.height];
  const sx = (x) => ((x + 21) / 42) * W;
  const sz = (z) => ((z + 28) / 43) * H;
  return (position, heading, here) => {
    ctx.clearRect(0, 0, W, H);
    for (const room of ROOMS) {
      if (room.id === 'secret' && !visited.has('secret')) continue;
      const x = sx(room.x[0]);
      const y = sz(room.z[0]);
      const w = sx(room.x[1]) - x;
      const h = sz(room.z[1]) - y;
      ctx.globalAlpha = here === room.id ? 0.55 : visited.has(room.id) ? 0.28 : 0.1;
      ctx.fillStyle = room.color;
      ctx.fillRect(x, y, w, h);
      ctx.globalAlpha = 0.9;
      ctx.strokeStyle = room.color;
      ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    }
    ctx.globalAlpha = 1;
    if (here === 'sky') {
      ctx.lineWidth = 3;
      ctx.strokeStyle = ROOF.color;
      ctx.strokeRect(sx(ROOF.x[0]), sz(ROOF.z[0]), sx(ROOF.x[1]) - sx(ROOF.x[0]), sz(ROOF.z[1]) - sz(ROOF.z[0]));
      ctx.lineWidth = 1;
    }
    ctx.save();
    ctx.translate(sx(position.x), sz(Math.min(position.z, 13.5)));
    ctx.rotate(-heading);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.lineTo(5, 6);
    ctx.lineTo(-5, 6);
    ctx.fill();
    ctx.restore();
  };
}

async function main() {
  try {
    await Promise.all([document.fonts.load('600 20px "JetBrains Mono"'), document.fonts.load('700 104px "Space Grotesk"')]);
  } catch {
    /* fonts are optional */
  }

  const canvas = $('#scene');
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  } catch {
    document.body.insertAdjacentHTML('beforeend', '<p class="fallback">Your browser could not start 3D graphics. <a href="./">Open the portfolio</a>.</p>');
    return;
  }
  const phone = matchMedia('(pointer: coarse)').matches;
  const pixelRatio = Math.min(devicePixelRatio, phone ? 1.25 : 1.5);
  renderer.setPixelRatio(pixelRatio);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = !phone;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#03040a');
  scene.fog = new THREE.Fog('#03040a', 30, 75);
  const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 220);

  const composer = new EffectComposer(renderer);
  composer.setPixelRatio(pixelRatio);
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.62, 0.55, 0.85));
  composer.addPass(new OutputPass());
  addRealism({ renderer, scene, camera, composer, phone, horizon: '#b3571f', reflections: 0.4 });

  const resize = () => {
    renderer.setSize(innerWidth, innerHeight);
    composer.setSize(innerWidth, innerHeight);
    camera.aspect = innerWidth / innerHeight;
    camera.fov = camera.aspect < 1 ? 76 : 60; // keep the sides of a room visible on phones
    camera.updateProjectionMatrix();
  };
  addEventListener('resize', resize);
  resize();

  const world = buildHouse(scene, { reducedMotion });
  const updateStations = buildStations(scene);
  const person = createPerson();
  scene.add(person.group);
  const atmosphere = createAtmosphere(scene, { reducedMotion, shadows: !phone });
  // furniture and walls catch and cast the person-light's shadows
  scene.traverse((o) => {
    if (!o.isMesh || !o.material.isMeshStandardMaterial) return;
    o.receiveShadow = true;
    if (!o.material.emissiveMap && o.geometry.type === 'BoxGeometry') o.castShadow = true;
  });
  compact(scene); // weld everything that never moves

  // soft light everywhere, plus three lamps that move to whichever room you are in
  const ambient = new THREE.HemisphereLight('#6a739c', '#140809', 0.42);
  scene.add(ambient);
  const lamps = [0, 1, 2].map(() => {
    const lamp = new THREE.PointLight('#ffffff', 0, 17, 1.5);
    scene.add(lamp);
    return lamp;
  });
  const lightRoom = (id) =>
    ROOM_LIGHTS[id].forEach(([color, power, x, y, z], i) => {
      lamps[i].color.set(color);
      lamps[i].intensity = power * 0.8;
      lamps[i].position.set(x, y, z);
    });

  /* ── state ── */
  const pos = person.group.position;
  pos.set(0, 0, 12.5);
  let heading = Math.PI; // which way the person faces; starts facing you, then turns to walk
  let camYaw = 0; // which way the camera looks
  let camLift = 0; // drag up / down
  let route = []; // points still to walk through when a place button was pressed
  let routeFace = null;
  let stuck = 0;
  let current = null; // station we are standing on
  let dismissed = null;
  let roomId = null;
  let level = 0; // 0 = the apartment, 1 = the rooftop
  let rideOnArrival = false;
  let tour = null; // { stop, waited } while NOVA is leading
  let stillFor = 0; // how long you have stood still
  let announced = null; // the place NOVA has already spoken about, so she says it once
  const visited = new Set();
  const drawMap = floorMap($('#map'), visited);

  const yawTo = (x, z) => Math.atan2(-(x - pos.x), -(z - pos.z));
  const turnTowards = (from, to, amount) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * amount;

  const free = (x, z) => {
    const inWorld = level
      ? x > ROOF.x[0] + 0.3 && x < ROOF.x[1] - 0.3 && z > ROOF.z[0] + 0.3 && z < ROOF.z[1] - 0.3
      : roomAt(x, z) || (z > 6 && z < 23 && Math.abs(x) < 21.5);
    const solids = level ? world.roofSolids : world.solids;
    return !!inWorld && !solids.some(([x1, x2, z1, z2]) => x > x1 - 0.3 && x < x2 + 0.3 && z > z1 - 0.3 && z < z2 + 0.3);
  };
  const floorY = () => (level ? ROOF.y : 0);
  const clear = ([ax, az], [bx, bz]) => {
    const steps = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.2) || 1;
    for (let i = 1; i <= steps; i++) if (!free(ax + ((bx - ax) * i) / steps, az + ((bz - az) * i) / steps)) return false;
    return true;
  };

  /** shortest walkable way to `target` through the doorways (Dijkstra over the waypoints) */
  function plan(target) {
    const points = [[pos.x, pos.z], ...(level ? [] : WAYPOINTS), target];
    const end = points.length - 1;
    const cost = points.map(() => Infinity);
    const from = points.map(() => -1);
    const open = new Set(points.keys());
    cost[0] = 0;
    while (open.size) {
      let a = -1;
      for (const i of open) if (a < 0 || cost[i] < cost[a]) a = i;
      if (a === end || cost[a] === Infinity) break;
      open.delete(a);
      for (const b of open) {
        const d = cost[a] + Math.hypot(points[b][0] - points[a][0], points[b][1] - points[a][1]);
        if (d < cost[b] && clear(points[a], points[b])) {
          cost[b] = d;
          from[b] = a;
        }
      }
    }
    if (from[end] < 0) return [target];
    const path = [];
    for (let i = end; i > 0; i = from[i]) path.unshift(points[i]);
    return path;
  }

  /* ── sleep and sit ── */
  const POSES = { sleep: { spot: BED, start: 'Sleep', stop: 'Wake up' }, sit: { spot: CHAIR, start: 'Sit down', stop: 'Stand up' }, up: { start: 'Go to rooftop' }, down: { start: 'Go downstairs' } };

  function ride(to) {
    level = to;
    rideOnArrival = false;
    route = [];
    routeFace = null;
    current = null;
    dismissed = null;
    camLift = 0;
    pos.set(LIFT.x, floorY(), LIFT.z);
    heading = camYaw = yawTo(...(level ? [LIFT.x, -12] : [0, 2]));
    document.body.classList.remove('riding');
    void document.body.offsetWidth; // restart the fade
    document.body.classList.add('riding');
    placeCamera(0, true);
  }
  const actionButton = $('#action');
  let posedAt = null; // the station we are sleeping or sitting at
  const actionStation = () => STATIONS.find((s) => s.id === current && s.action);
  const refreshAction = () => {
    const station = posedAt ?? actionStation();
    actionButton.hidden = !station;
    if (station) actionButton.textContent = posedAt ? POSES[station.action].stop : POSES[station.action].start;
  };
  function standUp() {
    if (!posedAt) return;
    const station = posedAt;
    posedAt = null;
    person.setPose('stand');
    world.setSleeping(false);
    document.body.classList.remove('asleep');
    pos.set(station.stand[0], floorY(), station.stand[1]);
    camLift = 0;
    heading = camYaw = yawTo(...station.face);
    refreshAction();
  }
  function takePose() {
    const station = actionStation();
    if (!station) return;
    if (station.action === 'up') return ride(1);
    if (station.action === 'down') return ride(0);
    const { spot } = POSES[station.action];
    posedAt = station;
    route = [];
    routeFace = null;
    person.setPose(station.action);
    pos.set(spot.x, spot.y, spot.z);
    heading = spot.heading;
    camYaw = spot.camera.yaw;
    camLift = spot.camera.lift;
    $('#panel').hidden = true;
    dismissed = current;
    if (station.action === 'sleep') {
      world.setSleeping(true);
      document.body.classList.add('asleep');
    }
    refreshAction();
  }
  const toggleAction = () => (posedAt ? standUp() : takePose());
  actionButton.onclick = () => {
    endTour();
    toggleAction();
    actionButton.blur();
  };

  const jumpTo = (station) => {
    level = station.level ?? 0;
    pos.set(station.stand[0], floorY(), station.stand[1]);
    heading = camYaw = yawTo(...station.face);
    route = [];
    routeFace = null;
  };
  const goTo = (station) => {
    standUp();
    dismissed = null;
    rideOnArrival = false;
    if (level && !station.level) ride(0); // come down first
    if (!level && (station.level || station.id === 'lift')) {
      if (reducedMotion) return ride(1);
      route = plan([LIFT.x, LIFT.z]);
      routeFace = null;
      rideOnArrival = true;
      stuck = 0;
      return;
    }
    if (reducedMotion) return jumpTo(station);
    route = plan(station.stand);
    routeFace = station.face;
    stuck = 0;
  };

  const buttons = {};
  for (const station of STATIONS.filter((s) => s.button)) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = station.label;
    b.onclick = () => {
      endTour();
      goTo(station);
      b.blur(); // so the walking keys are not swallowed by the button
    };
    $('#views').appendChild(b);
    buttons[station.id] = b;
  }
  $('#panel-close').onclick = () => {
    $('#panel').hidden = true;
    dismissed = current;
  };

  /* ── guided tour: she leads, you just watch ── */
  const tourButton = $('#tour');
  const nextButton = $('#next');
  function endTour() {
    if (!tour) return;
    tour = null;
    nextButton.hidden = true;
    tourButton.textContent = '🤝 Take the tour';
    tourButton.setAttribute('aria-pressed', 'false');
  }
  function nextStop() {
    tour.stop += 1;
    tour.waited = 0;
    if (tour.stop >= TOUR.length) {
      endTour();
      nova.say('tour-end');
      person.wave();
      return;
    }
    goTo(STATIONS.find((s) => s.id === TOUR[tour.stop]));
  }
  function startTour() {
    standUp();
    route = [];
    routeFace = null;
    tour = { stop: -1, waited: 0 };
    nextButton.hidden = false;
    tourButton.textContent = '✋ Stop the tour';
    tourButton.setAttribute('aria-pressed', 'true');
    nova.say('tour-start');
  }
  tourButton.onclick = () => {
    if (tour) endTour();
    else startTour();
    tourButton.blur();
  };
  /** mid-walk it takes you straight there; once there it moves on */
  function skip() {
    if (!tour) return;
    if (rideOnArrival) ride(1);
    else if (route.length && tour.stop >= 0) jumpTo(STATIONS.find((s) => s.id === TOUR[tour.stop]));
    else nextStop();
  }
  nextButton.onclick = () => {
    skip();
    nextButton.blur();
  };
  function runTour(dt) {
    if (!tour) return;
    if (route.length || rideOnArrival) return void (tour.waited = 0);
    tour.waited += dt;
    // stay until she has finished talking, and long enough to look around
    const pause = tour.stop < 0 ? 2.5 : 5.5;
    if ((tour.waited > pause && !nova.talking) || tour.waited > 120) nextStop();
  }

  /* ── input ── */
  let drag = null;
  canvas.addEventListener('pointerdown', (e) => {
    drag = { x: e.clientX, y: e.clientY };
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag) return;
    camYaw += (e.clientX - drag.x) * 0.0055;
    camLift = THREE.MathUtils.clamp(camLift + (e.clientY - drag.y) * 0.008, -0.9, 1.4);
    drag = { x: e.clientX, y: e.clientY };
  });
  const endDrag = () => (drag = null);
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  const held = new Set();
  const KEYS = {
    KeyW: 'forward', ArrowUp: 'forward', KeyS: 'back', ArrowDown: 'back', KeyA: 'left', KeyD: 'right',
    ArrowLeft: 'turnLeft', ArrowRight: 'turnRight', ShiftLeft: 'run', ShiftRight: 'run',
  };
  addEventListener('keydown', (e) => {
    if (e.code === 'Escape') $('#panel-close').click();
    if (e.code === 'KeyE' && !e.repeat) toggleAction();
    if (e.code === 'KeyN' && !e.repeat) skip();
    if (e.code === 'KeyF' && !e.repeat) person.wave();
    if (!KEYS[e.code] || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code.startsWith('Arrow')) e.preventDefault();
    held.add(KEYS[e.code]);
  });
  addEventListener('keyup', (e) => held.delete(KEYS[e.code]));
  addEventListener('blur', () => held.clear());
  document.querySelectorAll('[data-walk]').forEach((b) => {
    const dir = b.dataset.walk;
    b.addEventListener('pointerdown', (e) => {
      b.setPointerCapture(e.pointerId);
      held.add(dir);
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(type, () => held.delete(dir));
  });

  /** move one step; returns the distance actually covered */
  function step(dx, dz) {
    const x = pos.x;
    const z = pos.z;
    if (free(pos.x + dx, pos.z)) pos.x += dx;
    if (free(pos.x, pos.z + dz)) pos.z += dz;
    return Math.hypot(pos.x - x, pos.z - z);
  }

  /** on the tour NOVA leads: walking or running keys are ignored, so tell the visitor how to take over */
  let nagAt = -99;
  function nagTour() {
    const now = performance.now() / 1000;
    if (now - nagAt < 12) return;
    nagAt = now;
    tourButton.classList.add('nudge');
    tourButton.textContent = '✋ Stop the tour to walk yourself';
    setTimeout(() => {
      tourButton.classList.remove('nudge');
      if (tour) tourButton.textContent = '✋ Stop the tour';
    }, 2600);
    if (!nova.talking) nova.say('tour-stay');
  }

  function walk(dt) {
    camYaw += ((held.has('turnLeft') ? 1 : 0) - (held.has('turnRight') ? 1 : 0)) * dt * 2.2;
    const speed = held.has('run') ? 5.6 : 3.2;
    let ahead = (held.has('forward') ? 1 : 0) - (held.has('back') ? 1 : 0);
    let side = (held.has('right') ? 1 : 0) - (held.has('left') ? 1 : 0);
    if (tour && (ahead || side || held.has('run'))) {
      nagTour();
      ahead = 0;
      side = 0;
    }

    if (posedAt) {
      if (!ahead && !side) return 0;
      standUp();
    }

    if (ahead || side) {
      endTour();
      route = [];
      routeFace = null;
      const length = Math.hypot(ahead, side);
      const dx = ((-Math.sin(camYaw) * ahead + Math.cos(camYaw) * side) / length) * speed * dt;
      const dz = ((-Math.cos(camYaw) * ahead - Math.sin(camYaw) * side) / length) * speed * dt;
      heading = turnTowards(heading, Math.atan2(-dx, -dz), Math.min(1, dt * 12));
      return step(dx, dz) / dt;
    }

    if (route.length) {
      const [tx, tz] = route[0];
      const left = Math.hypot(tx - pos.x, tz - pos.z);
      if (left < 0.12) {
        route.shift();
        if (!route.length && rideOnArrival) ride(1);
        return 3;
      }
      const length = Math.min(left, (tour ? 2.5 : 4.6) * dt); // a stroll on the tour
      const moved = step(((tx - pos.x) / left) * length, ((tz - pos.z) / left) * length);
      heading = turnTowards(heading, yawTo(tx, tz), Math.min(1, dt * 10));
      camYaw = turnTowards(camYaw, yawTo(tx, tz), Math.min(1, dt * 3));
      stuck = moved < length * 0.3 ? stuck + dt : 0;
      if (stuck > 0.6) {
        // never leave the visitor wedged behind furniture: finish the trip
        pos.set(route.at(-1)[0], floorY(), route.at(-1)[1]);
        route = [];
        if (rideOnArrival) ride(1);
      }
      return moved / dt;
    }

    if (routeFace) {
      const target = yawTo(...routeFace);
      heading = turnTowards(heading, target, Math.min(1, dt * 6));
      camYaw = turnTowards(camYaw, target, Math.min(1, dt * 4));
      if (Math.abs(Math.sin((target - camYaw) / 2)) < 0.01 || drag) routeFace = null;
    }
    return 0;
  }

  function placeCamera(dt, snap = false) {
    const room = level ? null : roomAt(pos.x, pos.z);
    const distance = posedAt?.action === 'sit' ? 2.6 : (room ? 3.4 : 5.4) + (tour ? 0.5 : 0);
    const open = !room || room.open;
    const base = floorY();
    const want = new THREE.Vector3(pos.x + Math.sin(camYaw) * distance, base + (open ? 2.0 : 2.7) + camLift, pos.z + Math.cos(camYaw) * distance);
    if (room) {
      // stay inside this room's walls; rise a little when squeezed so the person is still visible
      const x = THREE.MathUtils.clamp(want.x, room.x[0] + 0.4, room.x[1] - 0.4);
      const z = THREE.MathUtils.clamp(want.z, room.z[0] + 0.4, room.z[1] - 0.4);
      want.y = Math.min(HEIGHT - 0.35, want.y + Math.hypot(want.x - x, want.z - z) * 0.45);
      want.x = x;
      want.z = z;
    } else if (!level && want.z < 6.5 && Math.abs(want.x) > 1.3) {
      want.z = 6.5;
    }
    camera.position.lerp(want, snap ? 1 : 1 - Math.exp(-dt * 8));
    if (posedAt?.action === 'sleep') camera.lookAt(pos.x + 0.9, 0.9, pos.z);
    else camera.lookAt(pos.x - Math.sin(camYaw) * 1.1, base + (level ? 1.7 : open ? 2.5 : posedAt ? 1.15 : 1.45) - camLift * 0.3, pos.z - Math.cos(camYaw) * 1.1);
  }

  let toast = null;
  function checkPlace() {
    const room = level ? 'sky' : roomAt(pos.x, pos.z)?.id ?? 'street';
    if (room !== roomId) {
      roomId = room;
      visited.add(room);
      lightRoom(room);
      // thicker haze indoors, a clear night outside
      // thin haze indoors so the city stays visible through the windows
      const outdoors = ['street', 'roof', 'sky'].includes(room);
      scene.fog.near = outdoors ? 30 : 12;
      scene.fog.far = outdoors ? 135 : 105;
      scene.fog.color.set(outdoors ? '#22160f' : '#070a10');
      ambient.intensity = room === 'sky' ? 1.15 : outdoors ? 0.65 : 0.42;
      const name = room === 'sky' ? ROOF.name : ROOMS.find((r) => r.id === room)?.name;
      const tag = $('#room-name');
      tag.textContent = room === 'secret' ? 'You found the hidden room' : name ?? 'Landing deck';
      tag.classList.add('show');
      clearTimeout(toast);
      toast = setTimeout(() => tag.classList.remove('show'), 2200);
    }

    if (posedAt) return; // lying or sitting: we have not moved to another station

    // while auto-walking, ignore the stations passed on the way to the destination
    const destination = route.length ? route.at(-1) : null;
    const here = STATIONS.find(
      (s) => (s.level ?? 0) === level && Math.hypot(pos.x - s.stand[0], pos.z - s.stand[1]) < s.radius && (!destination || destination === s.stand),
    )?.id ?? null;
    if (here === current) return;
    current = here;
    const group = here?.startsWith('project-') ? 'projects' : here;
    for (const [id, b] of Object.entries(buttons)) b.setAttribute('aria-pressed', String(id === (group === 'roof' ? 'lift' : group)));
    nova.stop(); // walking away ends what she was saying
    announced = null;
    if (here && here !== dismissed) showPanel(here);
    else if (!here) {
      $('#panel').hidden = true;
      dismissed = null;
    }
    refreshAction();
  }

  const nova = createAssistant(scene, {
    reducedMotion,
    onTour: () => {
      if (!tour) startTour();
    },
    onGo: (id) => {
      endTour();
      goTo(STATIONS.find((s) => s.id === id));
    },
  });

  // ?at=projects drops you straight at a station (handy for sharing a link)
  const wanted = STATIONS.find((s) => s.id === new URLSearchParams(location.search).get('at'));
  if (wanted) jumpTo(wanted);
  placeCamera(0, true);
  checkPlace();
  setTimeout(() => $('#hint').classList.add('fade'), 9000);

  const steps = createFootsteps();
  let lastStride = 0;
  const stepsButton = $('#nova-steps');
  const showSteps = () => {
    stepsButton.textContent = steps.on ? '👣 steps on' : '👣 steps off';
    stepsButton.setAttribute('aria-pressed', String(steps.on));
  };
  stepsButton.onclick = () => {
    steps.setOn(!steps.on);
    showSteps();
    stepsButton.blur(); // so the walking keys are not swallowed by the button
  };
  showSteps();

  const clock = new THREE.Clock();
  let t = 0;
  renderer.setAnimationLoop(() => {
    const dt = Math.min(clock.getDelta(), 0.05);
    t += dt;
    const speed = dt > 0 ? walk(dt) : 0;
    stillFor = speed < 0.2 ? stillFor + dt : 0;
    person.group.rotation.y = heading;
    person.animate(dt, speed, t, !!tour);
    // a footstep each time a foot comes down, in time with the legs
    const strideNo = Math.floor(person.phase / Math.PI);
    if (strideNo !== lastStride) {
      lastStride = strideNo;
      if (speed > 0.6 && !posedAt) steps.step({ run: Math.min(1, Math.max(0, (speed - 3.5) / 2)), hard: level === 1 || !roomAt(pos.x, pos.z) });
    }
    checkPlace();
    // she speaks once you are in the place and standing still, not while you walk through it
    if (current && current !== announced && stillFor > 0.5 && !posedAt) {
      announced = current;
      nova.arrive(current);
      if (current === 'welcome' || current === 'projects') person.wave();
    }
    placeCamera(dt);
    updateStations(t, current);
    drawMap(pos, heading, roomId);
    world.update(t);
    atmosphere.update(dt, t, pos, heading, camYaw);
    nova.update(dt, t, pos, camYaw, clear, !!posedAt, tour ? { heading, speed, person } : null);
    runTour(dt);
    composer.render();
  });
}

main();
