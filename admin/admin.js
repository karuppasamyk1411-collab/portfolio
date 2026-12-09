const token = document.querySelector('meta[name="admin-token"]').content;
const $ = (s) => document.querySelector(s);

let saved = {};     // values as they are in .env
let projects = [];  // editable copy of VITE_PROJECTS
let listKeys = [];
const edits = {};   // other keys the user has typed into

const el = (tag, attrs = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), attrs);
  node.append(...children);
  return node;
};

const status = (message, kind = '') => {
  $('#status').textContent = message;
  $('#status').className = kind;
};

async function api(options = {}) {
  const res = await fetch('/admin/api/content', {
    ...options,
    headers: { 'Content-Type': 'application/json', 'X-Admin-Token': token },
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401) location.href = '/admin'; // session ended: back to the sign-in page
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

const parseList = (raw) => {
  try { return JSON.parse(raw || '[]'); } catch { return null; }
};

function changes() {
  const out = {};
  for (const [key, value] of Object.entries(edits)) if (value !== saved[key]) out[key] = value;
  const original = parseList(saved.VITE_PROJECTS);
  if (Array.isArray(original) &&JSON.stringify(projects) !== JSON.stringify(original)) out.VITE_PROJECTS = JSON.stringify(projects, null, 2);
  return out;
}

const refresh = () => { $('#save').disabled = !Object.keys(changes()).length; };
const touched = () => { status(''); refresh(); };

function field(label, value, onInput, { rows, type = 'text', hint } = {}) {
  const input = rows ? el('textarea', { rows }) : el('input', { type });
  input.value = value;
  input.addEventListener('input', () => { onInput(input.value); touched(); });
  return el('label', {}, el('span', {}, label), input, ...(hint ? [el('small', {}, hint)] : []));
}

const linksToText = (links) => (links || []).map((l) => `${l.label} | ${l.url}`).join('\n');
const textToLinks = (text) => text.split('\n').filter((line) => line.trim()).map((line) => {
  const [label, ...url] = line.split('|');
  return { label: label.trim(), url: url.join('|').trim() };
});

// case study as plain text: "## Heading" starts a section, every other line is a bullet point
const detailsToText = (details) => (details || [])
  .map((s) => [`## ${s.heading}`, ...s.points.map((p) => `- ${p}`), ...(s.images || []).map((i) => `![${i.caption}](${i.src})`)].join('\n'))
  .join('\n\n');
const textToDetails = (text) => {
  const sections = [];
  for (const line of text.split('\n').map((l) => l.trim()).filter(Boolean)) {
    if (line.startsWith('##')) sections.push({ heading: line.replace(/^#+\s*/, ''), points: [] });
    else {
      if (!sections.length) sections.push({ heading: '', points: [] });
      const section = sections.at(-1);
      const image = /^!\[(.*)\]\(([^)]+)\)$/.exec(line);
      if (image) (section.images ??= []).push({ src: image[2].trim(), caption: image[1].trim() });
      else section.points.push(line.replace(/^-\s+/, ''));
    }
  }
  return sections;
};

const eye = (off) => `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>${off ? '<path d="M3 3l18 18"/>' : ''}</svg>`;

function visibilityToggle(project) {
  const toggle = el('button', { type: 'button', className: 'visibility' });
  const paint = () => {
    toggle.innerHTML = `${eye(project.hidden)}<span>${project.hidden ? 'Hidden' : 'Shown'}</span>`;
    toggle.title = project.hidden ? 'Hidden from the site. Click to show it.' : 'Shown on the site. Click to hide it.';
  };
  toggle.onclick = () => {
    if (project.hidden) delete project.hidden; else project.hidden = true;
    paint(); touched();
  };
  paint();
  return toggle;
}

function renderProjects() {
  const list = $('#project-list');
  list.replaceChildren(...projects.map((p, i) => {
    const move = (to) => {
      projects.splice(to, 0, ...projects.splice(i, 1));
      renderProjects(); touched();
    };
    const button = (label, onclick, disabled = false) => el('button', { type: 'button', onclick, disabled }, label);
    const heading = el('h2', {}, p.title || 'New project');
    return el('article', {},
      el('div', { className: 'card-head' }, heading,
        el('div', { className: 'actions' },
          visibilityToggle(p),
          button('↑', () => move(i - 1), i === 0),
          button('↓', () => move(i + 1), i === projects.length - 1),
          button('Delete', () => {
            if (!confirm(`Delete "${p.title || 'this project'}"?`)) return;
            projects.splice(i, 1);
            renderProjects(); touched();
          }))),
      field('Title', p.title || '', (v) => { p.title = v; heading.textContent = v || 'New project'; }),
      field('Tagline', p.tagline || '', (v) => { p.tagline = v; }),
      field('Headline number', p.metric || '', (v) => { p.metric = v; }),
      field('Description', p.description || '', (v) => { p.description = v; }, { rows: 6 }),
      field('Case study (optional)', detailsToText(p.details), (v) => {
        const details = textToDetails(v);
        if (details.length) p.details = details; else delete p.details;
      }, { rows: p.details ? 16 : 3, hint: '"## Heading" starts a section, "![caption](folder/picture.jpg)" adds a picture from public/, other lines are bullet points' }),
      field('Tags', (p.tags || []).join(', '), (v) => { p.tags = v.split(',').map((t) => t.trim()).filter(Boolean); }, { hint: 'Separate with commas' }),
      field('Accent colour', p.color || '#00f0ff', (v) => { p.color = v; }, { type: 'color' }),
      field('Links', linksToText(p.links), (v) => { p.links = textToLinks(v); }, { rows: 2, hint: 'One per line:  GitHub | https://github.com/…' }));
  }));
}

function renderContent() {
  $('#content').replaceChildren(...Object.keys(saved)
    .filter((key) => key !== 'VITE_PROJECTS')
    .map((key) => {
      const value = saved[key];
      const long = listKeys.includes(key) || value.includes('\n') || value.length > 90;
      return field(key.replace(/^VITE_/, ''), value, (v) => { edits[key] = v; }, {
        rows: long ? Math.min(14, value.split('\n').length + 2) : 0,
        hint: listKeys.includes(key) ? 'JSON list' : undefined,
      });
    }));
}

async function load() {
  const data = await api();
  saved = data.values;
  listKeys = data.listKeys;
  for (const key of Object.keys(edits)) delete edits[key];
  const parsed = parseList(saved.VITE_PROJECTS);
  const usable = Array.isArray(parsed);
  projects = usable ? structuredClone(parsed) : [];
  $('#add').disabled = !usable;
  renderProjects();
  renderContent();
  if (!usable) {
    // hand-edited JSON is broken: let it be repaired as plain text
    status('VITE_PROJECTS in .env is not a valid list. Fix it under "All other content".', 'error');
    $('#content').prepend(field('PROJECTS', saved.VITE_PROJECTS, (v) => { edits.VITE_PROJECTS = v; }, { rows: 14, hint: 'JSON list' }));
  }
  refresh();
}

$('#add').onclick = () => {
  projects.push({ title: '', tagline: '', metric: '', description: '', tags: [], color: '#00f0ff', links: [] });
  renderProjects(); touched();
  $('#project-list').lastElementChild.querySelector('input').focus();
};

$('#logout').onclick = async () => {
  if (!$('#save').disabled && !confirm('You have unsaved changes. Sign out anyway?')) return;
  await fetch('/admin/api/logout', { method: 'POST', headers: { 'X-Admin-Token': token } }).catch(() => {});
  location.href = '/admin';
};

$('#save').onclick = async () => {
  $('#save').disabled = true;
  status('Saving…');
  try {
    const pending = changes();
    await api({ method: 'POST', body: JSON.stringify({ changes: pending }) });
    await load();
    status('Saved to .env (previous version kept in .env.backup).', 'ok');
  } catch (err) {
    status(err.message, 'error');
    refresh();
  }
};

document.querySelectorAll('[data-tab]').forEach((tab) => {
  tab.onclick = () => {
    document.querySelectorAll('[data-tab]').forEach((t) => t.setAttribute('aria-pressed', String(t === tab)));
    for (const id of ['projects', 'content']) $(`#${id}`).hidden = id !== tab.dataset.tab;
  };
});

addEventListener('beforeunload', (e) => { if (!$('#save').disabled) e.preventDefault(); });

load().catch((err) => status(err.message, 'error'));
