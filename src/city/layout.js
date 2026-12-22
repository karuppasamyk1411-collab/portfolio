// The map of the Newcastle upon Tyne world: plain numbers, so it can be tested without a browser.
// x runs west (-) to east (+), z north (-) to south (+). The river runs west to east through the middle;
// the city centre is on the north bank and Gateshead on the south bank. Distances are in metres.

export const AVENUES = [-220, -110, 0, 110, 220]; // roads running north to south
export const STREETS = [-220, -130, -30, 30, 130, 220]; // roads running west to east (±30 are the quaysides)
export const BRIDGES = [-110, 0, 110]; // avenues that cross the river
export const RIVER = { z0: -18, z1: 18 };
export const ROAD_W = 12;
export const BOUND = 250;

/** squares in the city: each portfolio section has one, plus home, the space station and the start */
export const SQUARES = {
  home: { x: -165, z: 80 },
  about: { x: -55, z: -80 },
  skills: { x: 55, z: -80 },
  experience: { x: 165, z: -80 },
  certs: { x: -165, z: -80 },
  thm: { x: 55, z: 80 },
  contact: { x: 165, z: 80 },
  station: { x: -55, z: 175 },
  carpark: { x: -55, z: 80 },
};

/** the portfolio's places to drive to; projects stand along the north quayside */
export function zoneList(projectCount) {
  return [
    { id: 'welcome', x: -165, z: 55, r: 11 },
    { id: 'about', ...SQUARES.about, r: 15 },
    { id: 'skills', ...SQUARES.skills, r: 15 },
    { id: 'experience', ...SQUARES.experience, r: 15 },
    { id: 'certs', ...SQUARES.certs, r: 15 },
    { id: 'thm', ...SQUARES.thm, r: 15 },
    { id: 'contact', ...SQUARES.contact, r: 15 },
    ...Array.from({ length: projectCount }, (_, i) => ({ id: `project-${i}`, x: -80 + i * 40, z: -30, r: 8 })),
    { id: 'ctf', x: 236, z: -236, r: 8 },
  ];
}

/** city blocks between the roads; squares are open, the rest are filled with buildings */
export function blocks() {
  const list = [];
  const xs = AVENUES;
  const zs = [-220, -130, -30, 30, 130, 220];
  for (let i = 0; i < xs.length - 1; i++) {
    for (let j = 0; j < zs.length - 1; j++) {
      if (zs[j] === -30) continue; // the river and its quays
      const x = (xs[i] + xs[i + 1]) / 2;
      const z = (zs[j] + zs[j + 1]) / 2;
      const square = Object.entries(SQUARES).find(([, s]) => s.x === x && s.z === z)?.[0] ?? null;
      list.push({ x0: xs[i] + 10, x1: xs[i + 1] - 10, z0: zs[j] + 10, z1: zs[j + 1] - 10, x, z, square });
    }
  }
  return list;
}

/** is this spot water (off the bridges)? */
export function inRiver(x, z) {
  if (z <= RIVER.z0 || z >= RIVER.z1) return false;
  return !BRIDGES.some((b) => Math.abs(x - b) < ROAD_W / 2 - 0.5);
}

export const START = { x: -165, z: 52, yaw: Math.PI }; // in front of the house, facing north towards the river
