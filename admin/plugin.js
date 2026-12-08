// Local-only content admin at /admin.
// It exists only inside the Vite dev server (`apply: 'serve'`), so it is never part of the built website.
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { readFile, writeFile, copyFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseEnv, updateEnv } from './envFile.js';

const here = dirname(fileURLToPath(import.meta.url));
const MAX_BODY = 512 * 1024;
const LOOPBACK = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);
const LOCAL_HOST = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i;
export const LIST_KEYS = ['HIGHLIGHTS', 'SKILLS', 'EXPERIENCE', 'EDUCATION', 'CERTIFICATIONS', 'PROJECTS', 'TRYHACKME_MENU', 'TRYHACKME_STATS']
  .map((k) => `VITE_${k}`);

// Vite re-imports this file when it restarts after a save; keep one token per process so the open page still works.
const token = (globalThis.__adminToken ??= randomBytes(24).toString('hex'));

/** only this computer, and not through a tunnel / proxy (ngrok connects from loopback too) */
export function isLocalRequest(req) {
  const h = req.headers;
  return LOOPBACK.has(req.socket.remoteAddress)
    && LOCAL_HOST.test(h.host || '')
    && !h['x-forwarded-for'] && !h['x-forwarded-host'] && !h.forwarded;
}

const hasToken = (req) => {
  const given = Buffer.from(String(req.headers['x-admin-token'] || ''));
  return given.length === token.length && timingSafeEqual(given, Buffer.from(token));
};

const isText = (v) => typeof v === 'string';

/** stop a save that would break the site */
export function validate(changes) {
  if (!changes || typeof changes !== 'object' || Array.isArray(changes)) throw new Error('Nothing to save');
  for (const [key, value] of Object.entries(changes)) {
    if (!/^VITE_[A-Z0-9_]+$/.test(key)) throw new Error(`${key}: only VITE_ keys can be edited`);
    if (!isText(value)) throw new Error(`${key}: must be text`);
    if (key === 'VITE_NAME' && !value.trim()) throw new Error('VITE_NAME: your name is required');
    if (!LIST_KEYS.includes(key) || !value.trim()) continue;

    let list;
    try { list = JSON.parse(value); } catch (err) { throw new Error(`${key}: not valid JSON (${err.message})`); }
    if (!Array.isArray(list) || list.some((x) => !x || typeof x !== 'object')) throw new Error(`${key}: must be a list of { } items`);

    if (key !== 'VITE_PROJECTS') continue;
    list.forEach((p, i) => {
      const name = `Project ${i + 1}`;
      if (!isText(p.title) || !p.title.trim()) throw new Error(`${name}: title is required`);
      if (!isText(p.tagline)) throw new Error(`${name}: tagline must be text`);
      if (!isText(p.description)) throw new Error(`${name}: description must be text`);
      if (!/^#[0-9a-f]{6}$/i.test(p.color)) throw new Error(`${name}: colour must look like #00f0ff`);
      if (!Array.isArray(p.tags) || !p.tags.every(isText)) throw new Error(`${name}: tags must be a list of words`);
      if (!Array.isArray(p.links) || !p.links.every((l) => isText(l?.label) && /^(https?:|mailto:)/i.test(l?.url))) {
        throw new Error(`${name}: every link needs a label and a web address starting with https://`);
      }
    });
  }
}

const readBody = (req) => new Promise((done, fail) => {
  const chunks = [];
  let size = 0;
  req.on('data', (c) => {
    size += c.length;
    if (size > MAX_BODY) { fail(new Error('Too much data')); req.destroy(); return; }
    chunks.push(c);
  });
  req.on('end', () => done(Buffer.concat(chunks).toString('utf8')));
  req.on('error', fail);
});

function send(res, status, type, body) {
  res.writeHead(status, {
    'Content-Type': `${type}; charset=utf-8`,
    'Cache-Control': 'no-store',
    'X-Frame-Options': 'DENY',
    'X-Content-Type-Options': 'nosniff',
  });
  res.end(body);
}
const json = (res, status, data) => send(res, status, 'application/json', JSON.stringify(data));

export function adminPlugin() {
  return {
    name: 'local-admin',
    apply: 'serve',
    configureServer(server) {
      const envPath = resolve(server.config.root, '.env');
      const readEnv = () => readFile(envPath, 'utf8').catch((err) => {
        if (err.code === 'ENOENT') return '';
        throw err;
      });

      server.middlewares.use(async (req, res, next) => {
        const path = req.url.split('?')[0].replace(/\/$/, '');
        if (path !== '/admin' && !path.startsWith('/admin/')) return next();
        try {
          if (!isLocalRequest(req)) return send(res, 403, 'text/plain', 'The admin page only works on this computer.');

          if (path === '/admin') {
            const html = await readFile(resolve(here, 'page.html'), 'utf8');
            return send(res, 200, 'text/html', html.replace('__TOKEN__', token));
          }
          if (path === '/admin/admin.js') return send(res, 200, 'text/javascript', await readFile(resolve(here, 'admin.js')));
          if (path === '/admin/admin.css') return send(res, 200, 'text/css', await readFile(resolve(here, 'admin.css')));

          if (path === '/admin/api/content') {
            if (!hasToken(req)) return json(res, 401, { error: 'Session expired: reload the page.' });
            if (req.method === 'GET') {
              const all = parseEnv(await readEnv());
              const values = Object.fromEntries(Object.entries(all).filter(([k]) => k.startsWith('VITE_')));
              return json(res, 200, { values, listKeys: LIST_KEYS });
            }
            if (req.method === 'POST') {
              let changes;
              try {
                ({ changes } = JSON.parse(await readBody(req)));
                validate(changes);
                const before = await readEnv();
                const after = updateEnv(before, changes);
                if (after !== before) {
                  if (before) await copyFile(envPath, `${envPath}.backup`); // ignored by git (.env.*)
                  await writeFile(envPath, after, 'utf8');
                }
              } catch (err) {
                return json(res, 400, { error: err.message });
              }
              return json(res, 200, { ok: true });
            }
          }
          return send(res, 404, 'text/plain', 'Not found');
        } catch (err) {
          server.config.logger.error(`[admin] ${err.message}`);
          return send(res, 500, 'text/plain', 'Admin error: see the terminal.');
        }
      });
    },
  };
}
