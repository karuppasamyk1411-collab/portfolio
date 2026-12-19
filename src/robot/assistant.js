// NOVA: an original anime-style guide. She walks with you, comments on each place and answers a few questions. Scripted from the site's own data:
// she is not a live AI model.
import * as THREE from 'three';
import { profile, about, skills, projects, experience, education, certifications, ctf, contactMessage } from '../data.js';
import { createAnimeGuide } from './anime.js';
import { createVoice } from './voice.js';

function scanlines() {
  const canvas = document.createElement('canvas');
  canvas.width = 4;
  canvas.height = 16;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.fillRect(0, 0, 4, 16);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 4, 9);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(1, 14);
  return texture;
}

function hologram(opacity = 0.42) {
  const lines = scanlines();
  const light = (color, strength) =>
    new THREE.MeshBasicMaterial({ color, map: lines, transparent: true, opacity: opacity * strength, blending: THREE.AdditiveBlending, depthWrite: false });
  const skin = light('#7fe9ff', 0.95);
  const dress = light('#c25cff', 0.9);
  const hair = light('#ff5cc8', 1);
  const spark = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.85 });

  const group = new THREE.Group(); // faces -z
  const add = (geometry, material, x, y, z, parent = group) => {
    const m = new THREE.Mesh(geometry, material);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  };
  const lathe = (profileData, material, depth) => {
    const m = add(new THREE.LatheGeometry(profileData.map(([r, y]) => new THREE.Vector2(r, y)), 28), material, 0, 0, 0);
    m.scale.z = depth;
    return m;
  };
  // knee-length dress with sleeves, slim waist
  lathe([[0.23, 0.55], [0.19, 0.75], [0.15, 0.92], [0.105, 1.1], [0.12, 1.22], [0.15, 1.32], [0.145, 1.4], [0.07, 1.46], [0.001, 1.47]], dress, 0.72);
  const head = new THREE.Group();
  head.position.set(0, 1.62, 0);
  group.add(head);
  add(new THREE.CylinderGeometry(0.035, 0.045, 0.12, 14), skin, 0, 1.5, 0);
  add(new THREE.SphereGeometry(0.1, 24, 18), skin, 0, 0, 0, head).scale.set(0.92, 1.18, 0.98);
  for (const s of [-1, 1]) add(new THREE.SphereGeometry(0.012, 8, 6), spark, s * 0.032, 0.012, -0.095, head);
  const lips = add(new THREE.CapsuleGeometry(0.006, 0.028, 4, 8), hair, 0, -0.052, -0.093, head);
  lips.rotation.z = Math.PI / 2;
  // sleek bob with long strands down the back
  add(new THREE.SphereGeometry(0.118, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.46), hair, 0, 0.016, 0.01, head).scale.set(1, 1.12, 1.05);
  add(new THREE.SphereGeometry(0.122, 28, 18, -0.2, Math.PI + 0.4, Math.PI * 0.3, Math.PI * 0.42), hair, 0, 0.01, 0.01, head).scale.set(1.04, 1.2, 1.04);
  for (let i = 0; i < 9; i++) add(new THREE.CapsuleGeometry(0.014, 0.3, 4, 8), hair, -0.092 + i * 0.023, -0.2, 0.075 - Math.abs(i - 4) * 0.006, head);

  const arms = [-1, 1].map((s) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(s * 0.16, 1.37, 0);
    group.add(shoulder);
    add(new THREE.CylinderGeometry(0.038, 0.03, 0.27, 12), dress, 0, -0.135, 0, shoulder);
    const elbow = new THREE.Group();
    elbow.position.y = -0.27;
    shoulder.add(elbow);
    add(new THREE.CylinderGeometry(0.028, 0.02, 0.24, 12), skin, 0, -0.12, 0, elbow);
    add(new THREE.SphereGeometry(0.027, 10, 8), skin, 0, -0.27, 0, elbow).scale.set(0.7, 1.4, 0.9);
    shoulder.rotation.z = s * 0.12;
    return { shoulder, elbow };
  });
  for (const s of [-1, 1]) {
    add(new THREE.CylinderGeometry(0.056, 0.028, 0.56, 12), skin, s * 0.07, 0.31, 0);
    add(new THREE.BoxGeometry(0.06, 0.045, 0.15), dress, s * 0.07, 0.025, -0.03);
  }
  return {
    group,
    lines,
    animate(t, talking) {
      lines.offset.y = -t * 0.35;
      head.rotation.y = Math.sin(t * 0.6) * 0.18;
      head.rotation.x = talking ? Math.sin(t * 7) * 0.04 : 0;
      // a small explaining gesture while she talks
      arms[1].shoulder.rotation.x = talking ? 0.35 + Math.sin(t * 2.4) * 0.15 : 0.05;
      arms[1].elbow.rotation.x = talking ? 1.1 + Math.sin(t * 3.1) * 0.2 : 0.15;
      arms[0].elbow.rotation.x = 0.15;
    },
  };
}

const first = profile.nickname;

/** your site's text without its HTML, ready to be read aloud */
const plain = (html) =>
  String(html || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .replace(/ ([.,!?])/g, '$1')
    .trim();
const sentence = (text) => (/[.!?]$/.test(text) ? text : `${text}.`);

const role = (e) => `${e.role} at ${e.company}, ${e.period}. ${(e.points || []).join(' ')}`.trim();

// the in-depth explanations are built from your own content, so they stay in step with the site
const LINES = {
  welcome: `Hello! I'm Nova, ${first}'s AI assistant. This is his place. Want me to show you around?`,
  intro: `Hello! I'm Nova, ${first}'s AI assistant. I can tell you about his projects, skills and experience, or take you on a tour. Just ask me out loud.`,
  thanks: "You're welcome! Is there anything else you'd like to see?",
  unknown: "Sorry, I didn't catch that. Try asking about his projects, his skills, his experience, or how to contact him.",
  about: `So, this is where ${first} works. Here's the story, in his own words. ${plain(about)}`,
  skills: `This is the server room. Let me walk you through his toolkit. ${skills.map((g) => `${g.category}: ${g.items.join(', ')}.`).join(' ')}`,
  projects: `Welcome to the arcade! There are ${projects.length} projects here, one in each cabinet. ${projects.map((p) => sentence(p.title)).join(' ')}`,
  experience: `This wall is the story so far, in his own words. First, work. ${experience.map(role).join(' ')} Then, study. ${education.map(role).join(' ')}`,
  certs: `These are his certificates. ${certifications.map((c) => sentence(c.note ? `${c.name}, ${c.note}` : c.name)).join(' ')}${
    ctf.title ? ` And that trophy is from a capture the flag. ${sentence(ctf.title)} ${sentence(ctf.text)}` : ''
  }`,
  contact: `That red phone goes straight to him. ${plain(contactMessage)} ${profile.openTo ? sentence(profile.openTo) : ''} His email and profiles are on the panel.`,
  bedroom: "Go on, get some rest. I'll keep an eye on the alerts.",
  rooftop: "I love it out here. Sit down for a minute, the city looks better from that chair.",
  lift: "This lift takes us up to the roof.",
  roof: "Here we are. The rain, the traffic, the whole city. Pretty nice, isn't it?",
  secret: "Wait, you actually found it? Okay, I'm impressed.",
  'tour-start': `Okay ${first}, take my hand. I'll show you around.`,
  'tour-end': "And that's the tour. Thank you for visiting. Stay as long as you like.",
  'tour-stay': `Stay with me, ${first}. I'll lead the way. Tap Stop the tour whenever you want to explore on your own.`,
};

const QUESTIONS = [
  { id: 'ask-who', ask: 'Who lives here?', go: 'about', answer: () => `That's ${profile.name}. You can call him ${first}. ${profile.tagline}` },
  { id: 'ask-project', ask: 'Best project?', go: 'project-0', answer: () => `I'd start with ${projects[0]?.title}. ${projects[0]?.metric ?? ''}.` },
  { id: 'ask-skills', ask: 'What skills?', go: 'skills', answer: () => `Quite a few, actually. ${skills.map((s) => s.category).join(', ')}.` },
  {
    id: 'ask-experience',
    ask: 'Experience?',
    go: 'experience',
    answer: () => `Let me see. ${[experience[0], education[0]].filter(Boolean).map((e) => `${e.role} at ${e.company}`).join('. And ')}.`,
  },
  { id: 'ask-contact', ask: 'Hire / contact?', go: 'contact', answer: () => `Good news. ${profile.openTo || 'Open to opportunities'}. The links are right on the panel.` },
  { id: 'ask-roof', ask: 'Rooftop', go: 'roof', answer: () => "Sure, follow me. The lift's this way." },
];

/** words that tell which question a visitor is asking out loud */
const TOPICS = {
  'ask-who': /\b(who|lives?|owner|himself|about (him|samy|karuppasamy))\b/,
  'ask-project': /\b(projects?|built|best|portfolio|lab|wazuh)\b/,
  'ask-skills': /\b(skills?|tools?|tech|stack|know|good at)\b/,
  'ask-experience': /\b(experience|jobs?|career|worked|work history|study|studied|education|degree|university)\b/,
  'ask-contact': /\b(contact|hire|hiring|email|reach|available|recruit|get in touch)\b/,
  'ask-roof': /\b(roof|rooftop|terrace|view)\b/,
};

function lineFor(id) {
  if (!id?.startsWith('project-')) return LINES[id];
  const p = projects[Number(id.split('-')[1])];
  return [`This one's ${sentence(p.title)}`, sentence(p.tagline), p.metric ? sentence(p.metric) : '', `In his words. ${plain(p.description)}`, p.tags.length ? `The tools: ${p.tags.join(', ')}.` : '']
    .filter(Boolean)
    .join(' ');
}

/** every line she can say, by name: what to record if you give her a voice */
export const scriptLines = () => ({
  ...LINES,
  ...Object.fromEntries(projects.map((_, i) => [`project-${i}`, lineFor(`project-${i}`)])),
  ...Object.fromEntries(QUESTIONS.map((q) => [q.id, q.answer()])),
});

export function createAssistant(scene, { reducedMotion, onGo, onTour = () => {} }) {
  const guide = createAnimeGuide();
  scene.add(guide.group);
  const trail = []; // where you have walked, so she takes the same way through the doors

  // the giant advert out in the city
  const giant = hologram(0.2);
  giant.group.scale.setScalar(17);
  giant.group.position.set(-34, -9, -52);
  giant.group.rotation.y = Math.PI + 0.55;
  scene.add(giant.group);

  /* ── speech box ── */
  const box = document.querySelector('#nova');
  const line = box.querySelector('#nova-line');
  const voiceButton = box.querySelector('#nova-voice');
  const voice = createVoice();
  let typing = null;
  let talkUntil = 0;
  let clockNow = 0;

  /** show a line (and speak it); `name` picks a recording if there is one */
  function say(text, name) {
    clearInterval(typing);
    talkUntil = clockNow + Math.min(32, 1.2 + text.length * 0.045);
    spoken = [text, name];
    voice.say(text, name);
    if (reducedMotion) return void (line.textContent = text);
    let i = 0;
    line.textContent = '';
    typing = setInterval(() => {
      line.textContent = text.slice(0, (i += text.length > 200 ? 3 : 2));
      line.scrollTop = line.scrollHeight;
      if (i >= text.length) clearInterval(typing);
    }, 24);
  }
  let spoken = ['', undefined];

  for (const question of QUESTIONS) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = question.ask;
    b.onclick = () => {
      say(question.answer(), question.id);
      onGo(question.go);
      b.blur();
    };
    box.querySelector('#nova-asks').appendChild(b);
  }
  if (!voice.supported) voiceButton.hidden = true;
  voiceButton.onclick = () => {
    voice.setOn(!voice.on);
    voiceButton.textContent = voice.on ? '🔊 voice on' : '🔇 voice off';
    voiceButton.setAttribute('aria-pressed', String(voice.on));
    if (voice.on) voice.say(...spoken);
    voiceButton.blur();
  };
  /* ── talk to her: the browser's own speech recognition turns your voice into words, she answers aloud ── */
  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  const micButton = box.querySelector('#nova-mic');
  if (!Recognition) micButton.hidden = true;
  const reply = (id) => say(LINES[id], id);
  function understand(heard) {
    const words = heard.toLowerCase();
    if (/\b(thank|thanks|cheers)\b/.test(words)) return reply('thanks');
    if (/\b(tour|show me around|walk me|take me around)\b/.test(words)) return onTour();
    const question = QUESTIONS.find((q) => TOPICS[q.id].test(words));
    if (question) {
      say(question.answer(), question.id);
      return onGo(question.go);
    }
    if (/\b(hello|hi|hey|good (morning|afternoon|evening))\b/.test(words)) return reply('intro');
    reply('unknown');
  }
  /** wait until she has finished speaking, so the microphone does not hear her */
  function afterSpeech(fn) {
    const t0 = performance.now();
    const timer = setInterval(() => {
      const waited = performance.now() - t0;
      if (waited > 1200 && !voice.speaking) {
        clearInterval(timer);
        fn();
      } else if (waited > 25000) clearInterval(timer);
    }, 150);
  }
  let listening = null;
  let introduced = false;
  function listen() {
    const recognition = new Recognition();
    recognition.lang = 'en-GB';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    const done = () => {
      listening = null;
      micButton.textContent = '🎤 talk';
      micButton.setAttribute('aria-pressed', 'false');
    };
    recognition.onresult = (e) => understand(e.results[0][0].transcript);
    recognition.onerror = (e) => {
      done();
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') say("I can't hear you. Allow the microphone for this page in your browser, then try again.");
    };
    recognition.onend = done;
    listening = recognition;
    micButton.textContent = '🎤 listening…';
    micButton.setAttribute('aria-pressed', 'true');
    try {
      recognition.start();
    } catch {
      done();
    }
  }
  micButton.onclick = () => {
    micButton.blur();
    if (listening) return void listening.stop();
    if (!voice.on) {
      // she answers aloud, so switch her voice on
      voice.setOn(true);
      voiceButton.textContent = '🔊 voice on';
      voiceButton.setAttribute('aria-pressed', 'true');
    }
    if (!introduced) {
      introduced = true;
      reply('intro');
      afterSpeech(listen);
    } else {
      voice.stop();
      listen();
    }
  };

  box.querySelector('#nova-toggle').onclick = (e) => {
    const closed = box.classList.toggle('closed');
    e.currentTarget.textContent = closed ? '+' : '–';
    e.currentTarget.setAttribute('aria-expanded', String(!closed));
    e.currentTarget.blur();
  };
  // on small screens she starts folded away, so the room stays visible
  if (matchMedia('(max-width: 720px)').matches) box.querySelector('#nova-toggle').click();

  let placed = false;
  const mine = new THREE.Vector3();
  const yours = new THREE.Vector3();
  const meet = new THREE.Vector3();
  function clasp(person, floor) {
    person.group.updateMatrixWorld(true);
    guide.group.updateMatrixWorld(true);
    person.shoulderPoint(yours);
    guide.shoulderPoint(mine);
    meet.lerpVectors(yours, mine, 0.5);
    meet.y = floor + 0.9;
    person.holdAt(meet);
    guide.holdAt(meet);
  }
  return {
    /** true while she is still speaking (or, with the voice off, while the line is being read) */
    get talking() {
      return voice.on ? voice.speaking : clockNow < talkUntil;
    },
    say(id) {
      say(LINES[id], id);
    },
    /** you walked away: stop talking, leave the words on screen */
    stop() {
      voice.stop();
      talkUntil = clockNow;
    },
    arrive(id) {
      const text = lineFor(id);
      if (text) say(text, id);
    },
    /** she walks beside you: along your own path when you move, to your side when you stop */
    update(dt, t, position, camYaw, clear, resting, holding) {
      clockNow = t;
      const here = guide.group.position;
      if (holding) {
        // hand in hand: at your left side, facing the way you face
        const spot = (left, back) => [
          position.x - Math.cos(holding.heading) * left + Math.sin(holding.heading) * back,
          position.z + Math.sin(holding.heading) * left + Math.cos(holding.heading) * back,
        ];
        // beside you if there is room; otherwise tuck in behind, as people do in a doorway
        const [tx, tz] = [[0.76, 0], [0.6, 0.3], [0.46, 0.46], [0.3, 0.55]].map(([l, b]) => spot(l, b)).find((p) => clear([position.x, position.z], p)) ?? spot(0.12, 0.55);
        const target = new THREE.Vector3(tx, position.y, tz);
        const away = here.distanceTo(target);
        here.lerp(target, away > 6 || !placed || reducedMotion ? 1 : 1 - Math.exp(-dt * (away > 0.9 ? 5 : 20)));
        if (away < 0.9 && !clear([position.x, position.z], [here.x, here.z])) here.set(tx, position.y, tz); // do not glide through a corner
        placed = true;
        trail.length = 0;
        // personal space: never closer than half a metre, even while swapping sides
        const dx = here.x - position.x;
        const dz = here.z - position.z;
        const apart = Math.hypot(dx, dz);
        if (apart < 0.5) {
          const nx = apart > 0.01 ? dx / apart : -Math.cos(holding.heading);
          const nz = apart > 0.01 ? dz / apart : Math.sin(holding.heading);
          here.x = position.x + nx * 0.5;
          here.z = position.z + nz * 0.5;
        }
        const turn = Math.atan2(Math.sin(holding.heading - guide.group.rotation.y), Math.cos(holding.heading - guide.group.rotation.y));
        guide.group.rotation.y += turn * Math.min(1, dt * 10);
        if (holding.speed > 0.2) guide.syncStep(holding.person.phase);
        guide.animate(dt, holding.speed, t, voice.on ? voice.speaking : t < talkUntil);
        // once she is at your side, both arms reach to exactly the same point
        if (here.distanceTo(target) < 0.25) clasp(holding.person, position.y);
        giant.animate(t * 0.4, true);
        return;
      }
      const side = [position.x - Math.cos(camYaw) * 1.25 - Math.sin(camYaw) * 0.7, position.z + Math.sin(camYaw) * 1.25 - Math.cos(camYaw) * 0.7];
      let canStand = !resting && clear([position.x, position.z], side);
      // no room on that side: look all the way round for a free spot next to you, never on top of you
      if (!canStand && !resting) {
        for (const turn of [Math.PI, 0.8, -0.8, 2.3, -2.3, 1.57, -1.57, 0]) {
          const a = camYaw + Math.PI / 2 + turn;
          const spot = [position.x + Math.sin(a) * 1.1, position.z + Math.cos(a) * 1.1];
          if (clear([position.x, position.z], spot)) {
            side[0] = spot[0];
            side[1] = spot[1];
            canStand = true;
            break;
          }
        }
      }

      // lift rides and long jumps: simply appear next to you
      if (!placed || Math.abs(here.y - position.y) > 1.5 && !resting || Math.hypot(here.x - position.x, here.z - position.z) > 9) {
        const spot = canStand ? side : [position.x + 0.8, position.z + 0.4];
        here.set(spot[0], resting ? 0 : position.y, spot[1]);
        trail.length = 0;
        placed = true;
      }

      const last = trail.at(-1);
      const youMoved = !last || Math.hypot(position.x - last[0], position.z - last[1]) > 0.3;
      if (youMoved && !resting) trail.push([position.x, position.z]);
      if (trail.length > 120) trail.shift();

      const gap = Math.hypot(position.x - here.x, position.z - here.z);
      let target = null;
      if (gap > 2.1) {
        // follow the breadcrumbs
        while (trail.length > 1 && Math.hypot(trail[0][0] - here.x, trail[0][1] - here.z) < 0.35) trail.shift();
        target = trail[0] ?? null;
      } else if (canStand && (gap < 0.8 || clear([here.x, here.z], side)) && Math.hypot(side[0] - here.x, side[1] - here.z) > 0.35) {
        target = side; // including stepping out of your way if you walk into her
      }

      let speed = 0;
      if (target && !resting) {
        const dx = target[0] - here.x;
        const dz = target[1] - here.z;
        const left = Math.hypot(dx, dz);
        if (left > 0.04) {
          const step = Math.min(left, THREE.MathUtils.clamp(gap * 1.9, 1.6, 6) * dt);
          here.x += (dx / left) * step;
          here.z += (dz / left) * step;
          speed = dt > 0 ? step / dt : 0;
        }
      }
      if (!resting) here.y = position.y;

      // look where she is going; when she stands, turn towards you
      const facing = speed > 0.3 ? Math.atan2(-(target[0] - here.x), -(target[1] - here.z)) : camYaw + Math.PI + 0.35;
      const turn = Math.atan2(Math.sin(facing - guide.group.rotation.y), Math.cos(facing - guide.group.rotation.y));
      guide.group.rotation.y += turn * (reducedMotion ? 1 : Math.min(1, dt * 8));
      // her mouth follows the voice when it is on, and the typed line when it is off
      guide.animate(dt, speed, t, voice.on ? voice.speaking : t < talkUntil);
      giant.animate(t * 0.4, true);
    },
  };
}
