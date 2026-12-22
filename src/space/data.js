// The planets of the space-flight world. Plain data, so the voice recorder can read it without a browser.
// Sizes and distances are in game units, squeezed so that every planet is a short flight away.
export const NEON = { cyan: '#00e5ff', magenta: '#ff2bd6', green: '#39ff88', violet: '#8f7bff', amber: '#ffb800', red: '#ff2b3d' };

/** the eight planets, each dressed in the site's cyber look; `surface` describes what it is like to land there */
export const SOLAR = [
  {
    id: 'mercury', name: 'Mercury', radius: 3.2, dist: 150, angle: 0.5, kind: 'rock', palette: ['#3d4048', '#8a8f98', '#c9ccd3'], neon: NEON.amber,
    fact: 'Mercury. The smallest planet, and the closest to the Sun. No atmosphere, so nothing to hide behind, like an unmonitored host.',
    arrive: 'Mercury. Light gravity, long shadows. Jump and see how far you go.',
    surface: { sky: ['#05060c', '#1c1409'], ground: ['#26272c', '#585a62', '#a0a2aa'], amp: 14, crystals: 70, grid: NEON.amber, fog: '#0b0806', fogNear: 60, fogFar: 520, sun: '#fff1d6', sunSize: 1.9, gravity: 0.38 },
  },
  {
    id: 'venus', name: 'Venus', radius: 7, dist: 215, angle: 1.55, kind: 'rock', palette: ['#7a4a1e', '#d9a05b', '#f3d9a0'], neon: NEON.amber,
    fact: 'Venus. A thick toxic atmosphere and the hottest surface in the system. Even the sky here is hostile.',
    arrive: 'Venus. The air is thick and hot. Keep moving.',
    surface: { sky: ['#3a1c08', '#c8842c'], ground: ['#3d2210', '#8a5a2a', '#c28b44'], amp: 18, crystals: 50, grid: NEON.amber, fog: '#b8742a', fogNear: 18, fogFar: 240, sun: '#ffd9a0', sunSize: 0.6, gravity: 0.9 },
  },
  {
    id: 'earth', name: 'Earth', radius: 11, dist: 290, angle: 2.7, kind: 'earth', palette: ['#0b2f6b', '#2f7a4a', '#d8e8f0'], neon: NEON.cyan, home: true, portal: 'world.html?play',
    fact: "Earth. This is home: Newcastle upon Tyne is down there, with Samy's whole portfolio. Press E to go inside, or visit the little planets around it first.",
    arrive: 'Earth. Green hills and clear air.',
    surface: { sky: ['#061a3a', '#2a7fb8'], ground: ['#0f3a2a', '#2f7a4a', '#8bd17c'], amp: 20, crystals: 60, grid: NEON.green, fog: '#1c4a78', fogNear: 50, fogFar: 480, sun: '#ffffff', sunSize: 1, gravity: 1 },
  },
  {
    id: 'mars', name: 'Mars', radius: 4.6, dist: 365, angle: 3.9, kind: 'rock', palette: ['#5a2214', '#b5532e', '#e8a27a'], neon: NEON.red,
    fact: 'Mars. The red planet. Cold, dusty, and the easiest one to land on after Earth.',
    arrive: 'Mars. Red dust and low gravity. Perfect for a long jump.',
    surface: { sky: ['#2a0f0a', '#c97a50'], ground: ['#4a1c10', '#a8482a', '#e0956a'], amp: 22, crystals: 80, grid: NEON.red, fog: '#a45a3a', fogNear: 40, fogFar: 420, sun: '#ffe0c8', sunSize: 0.6, gravity: 0.38 },
  },
  {
    id: 'jupiter', name: 'Jupiter', radius: 22, dist: 560, angle: 4.8, kind: 'gas', palette: ['#a86a3a', '#e8c79a', '#f5ecd8', '#c47a4a', '#7a4a2a'], neon: NEON.amber, storm: true,
    fact: 'Jupiter. The giant. A planet made of storms, with no surface to stand on. You will float above the clouds.',
    arrive: 'Jupiter. No ground, only a sea of clouds. Watch the lightning.',
    surface: { cloud: true, sky: ['#2a1a0e', '#d9a76a'], ground: ['#a86a3a', '#e8c79a', '#f5ecd8'], amp: 5, crystals: 0, grid: NEON.amber, fog: '#c58a52', fogNear: 30, fogFar: 380, sun: '#fff0d8', sunSize: 0.35, gravity: 2.5 },
  },
  {
    id: 'saturn', name: 'Saturn', radius: 18, dist: 740, angle: 5.7, kind: 'gas', palette: ['#b8985a', '#e6d29a', '#f4ebc8', '#a8884a'], neon: NEON.violet, rings: { inner: 1.35, outer: 2.4 },
    fact: 'Saturn. The ringed planet. Those rings are billions of ice and rock fragments, all in a neat orbit.',
    arrive: 'Saturn. A golden cloud deck, with the rings across the sky.',
    surface: { cloud: true, ring: true, sky: ['#1a1608', '#d9c27a'], ground: ['#b8985a', '#e6d29a', '#f4ebc8'], amp: 4, crystals: 0, grid: NEON.violet, fog: '#cdb06a', fogNear: 40, fogFar: 420, sun: '#fff3d0', sunSize: 0.3, gravity: 1.06 },
  },
  {
    id: 'uranus', name: 'Uranus', radius: 12, dist: 910, angle: 0.9, kind: 'ice', palette: ['#5ab8c8', '#8fe6ee', '#d8fbff'], neon: NEON.cyan, rings: { inner: 1.5, outer: 1.9, faint: true },
    fact: 'Uranus. An ice giant that spins on its side. Everything about it is tilted.',
    arrive: 'Uranus. Pale ice and a quiet blue sky.',
    surface: { sky: ['#08243a', '#7ae0e8'], ground: ['#2a8a98', '#7fd6e0', '#d8fbff'], amp: 8, crystals: 90, grid: NEON.cyan, fog: '#6ac8d0', fogNear: 40, fogFar: 420, sun: '#e8ffff', sunSize: 0.25, gravity: 0.9 },
  },
  {
    id: 'neptune', name: 'Neptune', radius: 11.5, dist: 1080, angle: 2.2, kind: 'ice', palette: ['#14307a', '#3f6fff', '#8fb0ff'], neon: NEON.violet, storm: true,
    fact: 'Neptune. The farthest planet. Deep blue, with the fastest winds in the system.',
    arrive: 'Neptune. Deep blue and very far from home. Enjoy the quiet.',
    surface: { sky: ['#04082a', '#2a4fd0'], ground: ['#0a1a6a', '#2a4fd0', '#6a8fff'], amp: 10, crystals: 80, grid: NEON.violet, fog: '#2038a8', fogNear: 30, fogFar: 380, sun: '#dfe6ff', sunSize: 0.2, gravity: 1.1 },
  },
];

/** the portfolio planets circle Earth, which is home: one small planet for each section */
const EARTH = SOLAR.find((p) => p.id === 'earth');
export const CLUSTER = [Math.cos(EARTH.angle) * EARTH.dist, 0, Math.sin(EARTH.angle) * EARTH.dist];

export const SECTIONS = [
  { id: 'about', name: 'About', radius: 5.2, offset: [-52, 14, 26], neon: NEON.cyan, hash: 'about', fact: "The About planet. Samy's story, in his own words. Land to read it." },
  { id: 'projects', name: 'Projects', radius: 6.4, offset: [-30, -12, 62], neon: NEON.magenta, hash: 'projects', fact: 'The Projects planet. Everything he has built, including the Wazuh detection lab. Land to see them.' },
  { id: 'skills', name: 'Skills', radius: 5.5, offset: [40, 20, 58], neon: NEON.green, hash: 'skills', fact: "The Skills planet. His toolkit: SIEM, detection engineering, Python and more. Land to browse it." },
  { id: 'experience', name: 'Experience', radius: 5.8, offset: [62, -8, 8], neon: NEON.amber, hash: 'experience', fact: 'The Experience planet. Work and study so far. Land to read the story.' },
  { id: 'certs', name: 'Certs', radius: 4.9, offset: [48, 6, -46], neon: NEON.violet, hash: 'certs', fact: 'The Certificates planet. Every badge he has earned. Land to see them.' },
  { id: 'thm', name: 'TryHackMe', radius: 5.2, offset: [-8, 22, -66], neon: NEON.green, hash: 'thm', fact: 'The TryHackMe planet. Where Samy trains every week and plays capture the flag. Land to visit.' },
  { id: 'contact', name: 'Contact', radius: 4.9, offset: [-56, -6, -34], neon: NEON.red, hash: 'contact', fact: 'The Contact planet. Say hello, or hire him. Land to see how.' },
];

const place = (p, [cx, cy, cz]) => ({ ...p, pos: [cx + p.offset[0], cy + p.offset[1], cz + p.offset[2]], cluster: true });

/** every planet you can fly to, with its position in space */
export const PLANETS = [
  ...SOLAR.map((p) => ({ ...p, pos: [Math.cos(p.angle) * p.dist, 0, Math.sin(p.angle) * p.dist] })),
  ...SECTIONS.map((s) => place({ ...s, kind: 'neon' }, CLUSTER)),
];

export const SUN = { radius: 46 };

/** a black hole, far out. Its gravity pulls ships in, and crossing the edge opens the multiverse */
export const BLACKHOLE = { id: 'blackhole', name: 'Black Hole', radius: 14, pos: [1155, 150, -790], pull: 380 };

/** the ship starts in orbit around Earth, looking at it */
export const START = { pos: [CLUSTER[0] + 6, CLUSTER[1] + 30, CLUSTER[2] + 88], look: CLUSTER };

export const planetById = (id) => PLANETS.find((p) => p.id === id);

/** the bubbles of the multiverse: each is another world on this site (a null url returns to our universe) */
export const UNIVERSES = [
  { id: 'home', name: 'Home universe', color: '#ffb347', color2: '#ff2bd6', url: null, note: 'Back to our own solar system.' },
  { id: 'earth', name: 'Newcastle upon Tyne', color: '#00e5ff', color2: '#39ff88', url: 'world.html?play', note: "Samy's own planet: a rover, the portfolio landmarks and a launch pad." },
  { id: 'robot', name: 'Mr. Robot apartment', color: '#ff2b3d', color2: '#8f7bff', url: 'robot.html', note: 'A walkable hacker apartment in a rainy night city, with NOVA as your guide.' },
  { id: 'rooftop', name: 'Mr. Robot rooftop', color: '#8f7bff', color2: '#00e5ff', url: 'robot.html?at=roof', note: 'The rooftop above the neon city.' },
  { id: 'projects', name: 'Projects universe', color: '#ff2bd6', color2: '#ffb800', url: 'world.html?play#projects', note: "The Projects landmarks on Samy's planet." },
  { id: 'portfolio', name: 'The portfolio', color: '#dff9ff', color2: '#00e5ff', url: './', note: 'The professional CV site.' },
];
