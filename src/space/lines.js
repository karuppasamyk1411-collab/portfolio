// What NOVA says while you fly. Every line has a name, so recordings in public/voice can be made for them
// (run scripts/record-voice.mjs again after changing a line).
import { profile } from '../data.js';
import { PLANETS } from './data.js';

const first = profile.nickname;

export const SPACE_LINES = {
  'space-intro': `Hello, ${first}! I'm Nova, your AI assistant, and I'm riding with you. W and S fly forward and back, drag to steer, hold Shift to boost. This is Earth, home. Fly out to the other planets whenever you like, or press E to go inside.`,
  'space-warp': 'Setting a course. Hold on.',
  'space-land': 'Entering the atmosphere. Hold on tight.',
  'space-launch': 'Engines on. Back to orbit.',
  'space-portal': 'Opening the portfolio. See you down there.',
  'space-sun': "That's the Sun. The shields are strong enough to fly right inside it. Want to see?",
  'space-insun': "We're inside the Sun. The shields are holding. Take a look around, then fly back out when you're ready.",
  'space-blackhole': "Careful. That's a black hole. Its gravity will pull us in, and past the edge, who knows? Maybe another universe.",
  'space-multiverse': "Welcome to the multiverse. Every bubble is another universe, and every world on this site is in one of them. Fly into a bubble to step inside.",
  'space-return': "And we're back in our own universe. Let's keep exploring.",
  'space-sun-person': "Step out onto the platform, Samy. You're standing inside the Sun. Take a look around.",
  'space-bh-inside': "We've crossed the edge. Walk to the glowing gate to reach the multiverse, or press E to turn back.",
  'space-thanks': "You're welcome! Where to next?",
  'space-visited': "That's every planet in the solar system. Nice flying, Commander.",
  ...Object.fromEntries(PLANETS.map((p) => [`space-${p.id}`, p.cluster || p.portal ? p.fact : `${p.fact} Press E to land.`])),
  ...Object.fromEntries(PLANETS.filter((p) => p.arrive).map((p) => [`space-arrive-${p.id}`, p.arrive])),
};
