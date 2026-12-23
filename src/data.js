// ─────────────────────────────────────────────────────────────
//  Content loader.  ALL text and lists come from the .env file
//  (keys starting with VITE_).  Edit .env, not this file.
//  Missing keys fall back to empty values so the site still loads.
// ─────────────────────────────────────────────────────────────

const ENV = import.meta.env;

/** plain text value from .env */
export const env = (key, fallback = '') => {
  const v = ENV[`VITE_${key}`];
  return typeof v === 'string' && v.trim() ? v.trim() : fallback;
};

/** JSON list/object from .env (logs a clear message if the JSON is broken) */
const envJSON = (key, fallback) => {
  const raw = env(key);
  if (!raw) return fallback;
  try {
    return JSON.parse(raw);
  } catch (err) {
    console.error(`[.env] VITE_${key} is not valid JSON: ${err.message}`);
    return fallback;
  }
};

const email = env('EMAIL');
const linkedin = env('LINKEDIN_URL');
const github = env('GITHUB_URL');
const thmUser = env('TRYHACKME_USER');
const urlTail = (u) => u.replace(/^https?:\/\/(www\.)?[^/]+\//, '').replace(/\/$/, '');

export const profile = {
  name: env('NAME', 'Your Name'),
  shortName: env('SHORT_NAME', env('NAME', 'YOU').split(' ')[0].toUpperCase()),
  nickname: env('NICKNAME', env('NAME', 'You').split(' ')[0]),
  fullName: env('FULL_NAME', env('NAME', 'Your Name')), // written out in full where there's room, such as the hero monitor
  role: env('ROLE'),
  tagline: env('TAGLINE'),
  location: env('LOCATION'),
  openTo: env('OPEN_TO'),
  photo: env('PHOTO'),
  status: env('STATUS'),
  links: [
    email && { label: 'Email', url: `mailto:${email}`, text: email },
    linkedin && { label: 'LinkedIn', url: linkedin, text: urlTail(linkedin) },
    github && { label: 'GitHub', url: github, text: urlTail(github) },
    thmUser && { label: 'TryHackMe', url: `https://tryhackme.com/p/${thmUser}`, text: `p/${thmUser}` },
  ].filter(Boolean),
};

export const soc = {
  host: env('SOC_HOSTNAME', 'soc-sensor-01'),
  domain: env('SOC_DOMAIN', 'CORP'),
};

export const about = env('ABOUT');
export const highlights = envJSON('HIGHLIGHTS', []);
export const skills = envJSON('SKILLS', []);
export const experience = envJSON('EXPERIENCE', []);
export const education = envJSON('EDUCATION', []);
export const certifications = envJSON('CERTIFICATIONS', []);
// "hidden": true keeps a project off the site (it is still inside the built files, so don't treat it as secret)
export const projects = envJSON('PROJECTS', []).filter((p) => !p.hidden);

export const ctf = {
  title: env('CTF_TITLE'),
  text: env('CTF_TEXT'),
  html: env('CTF_HTML'),
};

export const contactMessage = env('CONTACT_MESSAGE');

export const tryhackme = thmUser
  ? {
      username: thmUser,
      url: `https://tryhackme.com/p/${thmUser}`,
      tagline: env('TRYHACKME_TAGLINE'),
      menu: envJSON('TRYHACKME_MENU', []),
      stats: envJSON('TRYHACKME_STATS', []),
    }
  : null;

const escapeHtml = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

const icon = (paths) =>
  `<svg class="case-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;

const BOOK = '<path d="M2 4h6a4 4 0 0 1 4 4v12a3 3 0 0 0-3-3H2zM22 4h-6a4 4 0 0 0-4 4v12a3 3 0 0 1 3-3h7z"/>';
// section icon is picked from words in the heading
const SECTION_ICONS = [
  [/overview|learn|lesson/i, '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>'],
  [/\betw\b|tracing/i, '<path d="M2 12h4l3-8 4 16 3-8h6"/>'],
  [/clearing|erase/i, '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>'],
  [/attacks/i, '<circle cx="12" cy="12" r="8"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5"/>'],
  [/agent|collect/i, '<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6zM9 12l2 2 4-4"/>'],
  [/dashboard|operation/i, '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>'],
  [/lab|setup|environment/i, '<rect x="3" y="4" width="18" height="7" rx="1"/><rect x="3" y="13" width="18" height="7" rx="1"/><path d="M7 7.5h.01M7 16.5h.01"/>'],
  [/method|approach/i, '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>'],
  [/result|score|campaign/i, '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/>'],
  [/rule|engineering|code/i, '<path d="m8 6-6 6 6 6M16 6l6 6-6 6"/>'],
  [/noise|alert/i, '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M10 21h4"/>'],
  [/fail|gap|miss|limit/i, '<path d="M12 3 2 20h20zM12 10v4M12 17h.01"/>'],
  [/response|fix|automat/i, '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>'],
];
const sectionIcon = (heading) => icon(SECTION_ICONS.find(([words]) => words.test(heading))?.[1] ?? '<circle cx="12" cy="12" r="3"/>');

const figure = ({ src, caption }) =>
  `<figure><a href="${escapeHtml(src)}" target="_blank" rel="noopener"><img src="${escapeHtml(src)}" alt="${escapeHtml(caption)}" loading="lazy" /></a><figcaption>${escapeHtml(caption)}</figcaption></figure>`;

/** show/hide block for a project's optional case study: "details": [{ "heading": "…", "points": ["…"] }] */
export const caseStudyHtml = (details) => {
  if (!details?.length) return '';
  const sections = details
    .map(
      (s) => `<section>${s.heading ? `<h4>${sectionIcon(s.heading)}${escapeHtml(s.heading)}</h4>` : ''}<ul>${(s.points || [])
        .map((p) => `<li>${escapeHtml(p)}</li>`)
        .join('')}</ul>${s.images?.length ? `<div class="case-shots">${s.images.map(figure).join('')}</div>` : ''}</section>`,
    )
    .join('');
  return `<details class="case"><summary>${icon(BOOK)}<span class="when-closed">Show case study</span><span class="when-open">Hide case study</span></summary>${sections}</details>`;
};

/** page headings & blurbs (portfolio) */
export const text = (key, fallback = '') => env(`TEXT_${key}`, fallback);
