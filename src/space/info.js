// What each planet tells you about Samy, read from the site's own content so it always matches the portfolio.
import { UNIVERSES } from './data.js';
import { profile, about, skills, projects, experience, education, certifications, ctf, tryhackme } from '../data.js';

const plain = (html = '') =>
  html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
const sentences = (text, n) => (plain(text).match(/[^.!?]+[.!?]+/g) ?? [plain(text)]).slice(0, n).map((s) => s.trim());

/** every planet shows one part of the portfolio; the small section planets share the same content */
const TOPIC = {
  mercury: 'about', about: 'about',
  venus: 'skills', skills: 'skills',
  mars: 'projects', projects: 'projects',
  jupiter: 'experience', experience: 'experience',
  saturn: 'certs', certs: 'certs',
  uranus: 'thm', thm: 'thm',
  neptune: 'contact', contact: 'contact',
  earth: 'home', sun: 'sun', blackhole: 'blackhole', multiverse: 'multiverse',
};

const build = {
  about: () => ({ title: 'About Samy', lines: [profile.name, profile.role, ...sentences(about, 2)] }),
  skills: () => ({ title: 'Skills', lines: skills.slice(0, 6).map((g) => `${g.category}: ${g.items.slice(0, 4).join(', ')}`) }),
  projects: () => ({ title: 'Projects', lines: projects.slice(0, 5).map((p) => `${plain(p.title)}${p.metric ? ` · ${plain(p.metric)}` : ''}`) }),
  experience: () => ({
    title: 'Experience and study',
    lines: [...experience.slice(0, 2), ...education.slice(0, 2)].map((e) => `${e.role} · ${e.company} · ${e.period}`),
  }),
  certs: () => ({ title: 'Certifications', lines: certifications.slice(0, 7).map((c) => c.name) }),
  thm: () => ({
    title: 'TryHackMe and CTF',
    lines: [tryhackme?.tagline, plain(ctf.title), plain(ctf.text), 'Trains on TryHackMe every week: SIEM, incident response and blue-team labs.'].filter(Boolean),
  }),
  contact: () => ({
    title: 'Get in touch',
    lines: [profile.openTo, profile.location, ...profile.links.slice(0, 3).map((l) => `${l.label}: ${l.text}`)].filter(Boolean),
  }),
  home: () => ({ title: 'Home: Newcastle upon Tyne', lines: ['Samy’s city on the Tyne, with his whole portfolio.', 'Press E to go down and drive around it.', 'The small planets around Earth open one section each.'] }),
  blackhole: () => ({ title: 'Black hole', lines: ['A place where gravity wins.', 'Cross the edge and you fall into another universe.', 'Beyond it: the multiverse, where every world on this site lives.'] }),
  multiverse: () => ({ title: 'The multiverse', lines: UNIVERSES.map((u) => u.name), }),
  sun: () => ({ title: 'Inside the Sun', lines: ['The core of the system, and a good place to think.', ...sentences(about, 1), 'Fly out again whenever you like.'] }),
};

/** { title, lines } for a planet id, or null */
export function infoFor(id) {
  const bubble = id.startsWith('bubble-') && UNIVERSES.find((u) => `bubble-${u.id}` === id);
  if (bubble) return { title: bubble.name, lines: [bubble.note] };
  const topic = TOPIC[id];
  return topic ? build[topic]() : null;
}
