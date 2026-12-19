// What each station says. Your details come from the same source as the rest of the site.
import { profile, projects, tryhackme, ctf } from '../data.js';
import { sectionContent } from '../ui.js';

const line = (text) => `<p class="muted">${text}</p>`;
const credit = line('Fan tribute to Mr. Robot. Not affiliated with the show or its makers.');

const SECTIONS = {
  welcome: () => ({
    kicker: '$ cat hello_friend.txt',
    title: `Hello, friend. I'm ${profile.name}`,
    html: `<p><strong>${profile.role}</strong></p><p>${profile.tagline}</p>${profile.location ? `<p>● ${profile.location}</p>` : ''}
      <p>This is my apartment, high above the city. Walk in through the door and explore the rooms, or pick a place below and watch me walk there.</p>
      <p>One room is hidden. Curious people find it.</p>${credit}`,
  }),
  about: () => ({ kicker: '$ cat ~/about.txt', title: 'About me', html: sectionContent('about').html }),
  skills: () => ({ kicker: '$ cat ~/skills.txt', title: 'Skills', html: sectionContent('skills').html }),
  projects: () => ({
    kicker: '$ ls ~/projects',
    title: 'The project arcade',
    html: `<p>Each cabinet along the back wall is one project. Step up to a cabinet to open it.</p>
      <ul class="certs">${projects.map((p) => `<li><span class="cg">${p.tagline}</span><span>${p.title}<em>${p.metric || ''}</em></span></li>`).join('')}</ul>`,
  }),
  experience: () => ({ kicker: '$ cat ~/experience.txt', title: 'Experience & Education', html: sectionContent('experience').html }),
  certs: () => ({
    kicker: '$ cat ~/certifications.txt',
    title: 'Certifications',
    html: `${sectionContent('certs').html}${ctf.title ? `<h4>Competition</h4><p><strong>${ctf.title}</strong></p>${line(ctf.text)}` : ''}${
      tryhackme ? `<h4>TryHackMe</h4>${sectionContent('thm').html}` : ''
    }`,
  }),
  contact: () => ({ kicker: '$ ./say_hello.sh', title: 'Contact', html: sectionContent('contact').html }),
  bedroom: () => ({
    kicker: '$ shutdown -h now',
    title: 'The bedroom',
    html: `<p>Even defenders have to sleep. The monitoring keeps watching.</p>
      <p>“The human factor is truly security's weakest link.”<br><span class="muted">Kevin Mitnick, The Art of Deception</span></p>
      <p>Press <strong>Sleep</strong> to lie down.</p>`,
  }),
  rooftop: () => ({
    kicker: '$ uptime',
    title: 'The balcony',
    html: `<p>A chair, the rain and the city. Press <strong>Sit down</strong>, then drag to look around.</p>
      <p>${profile.openTo || ''}</p>`,
  }),
  lift: () => ({ kicker: '$ elevator --up', title: 'The lift', html: '<p>Press <strong>Go to rooftop</strong>.</p>' }),
  roof: () => ({
    kicker: '$ cd /roof',
    title: 'The rooftop',
    html: `<p>${profile.tagline}</p><p>${profile.openTo || ''}</p><p>Walk to the edge and drag to look around. <strong>Go downstairs</strong> is by the lift.</p>`,
  }),
  secret: () => ({
    kicker: 'flag{you_found_it}',
    title: 'The hidden room',
    html: `<p>You captured the flag. Curiosity is how defenders learn.</p>${ctf.title ? `<p><strong>${ctf.title}</strong></p>${line(ctf.text)}` : ''}`,
  }),
};

export function contentFor(id) {
  if (!id.startsWith('project-')) return SECTIONS[id]();
  const p = projects[Number(id.split('-')[1])];
  const metric = p.metric ? `<p class="muted">${p.metric}</p>` : '';
  return { kicker: `$ ./play ${p.tagline}`, title: p.title, html: `${metric}${sectionContent(id).html}` };
}
