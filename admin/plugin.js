// Local-only content admin at /admin, behind a password and an authenticator code.
// It exists only inside the Vite dev server (`apply: 'serve'`), so it is never part of the built website.
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { readFile, writeFile, copyFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseEnv, updateEnv } from './envFile.js';
import { otpauthUri, verifyTotp } from './totp.js';
import * as auth from './auth.js';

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
    if (list.length && list.every((p) => p.hidden)) throw new Error('Keep at least one project shown');
    list.forEach((p, i) => {
      const name = `Project ${i + 1}`;
      if (!isText(p.title) || !p.title.trim()) throw new Error(`${name}: title is required`);
      if (!isText(p.tagline)) throw new Error(`${name}: tagline must be text`);
      if (!isText(p.description)) throw new Error(`${name}: description must be text`);
      if (!/^#[0-9a-f]{6}$/i.test(p.color)) throw new Error(`${name}: colour must look like #00f0ff`);
      if (!Array.isArray(p.tags) || !p.tags.every(isText)) throw new Error(`${name}: tags must be a list of words`);
      if (p.details !== undefined && !(Array.isArray(p.details) && p.details.every((s) => isText(s?.heading) && Array.isArray(s.points) && s.points.every(isText)))) {
        throw new Error(`${name}: case study sections need a heading and a list of points`);
      }
      const picture = (x) => isText(x?.caption) && /^[\w-]+(\/[\w-]+)*\.(png|jpe?g|webp|svg)$/i.test(x?.src);
      if ((p.details || []).some((s) => s.images !== undefined && !(Array.isArray(s.images) && s.images.every(picture)))) {
        throw new Error(`${name}: pictures must be files in public/, such as wazuh/photo.jpg (no spaces)`);
      }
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

function send(res, status, type, body, headers = {}) {
  res.writeHead(status, {
    'Content-Type': `${type}; charset=utf-8`,
    'Cache-Control': 'no-store',
    'X-Frame-Options': 'DENY',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    'Content-Security-Policy': "default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'",
    ...headers,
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

      const authPath = resolve(server.config.root, '.admin-auth.json');
      const readJson = async (req) => {
        try {
          return JSON.parse(await readBody(req));
        } catch {
          return null;
        }
      };
      const page = async (file, replacements = {}) => {
        let html = await readFile(resolve(here, file), 'utf8');
        for (const [from, to] of Object.entries(replacements)) html = html.replace(from, to);
        return html;
      };
      const signedIn = (res, headers = {}) => json200(res, headers);
      const json200 = (res, headers) => send(res, 200, 'application/json', JSON.stringify({ ok: true }), headers);
      const locked = (res) => json(res, 429, { error: `Too many wrong tries. Wait ${auth.lockedMinutes()} minutes.` });

      server.middlewares.use(async (req, res, next) => {
        const path = req.url.split('?')[0].replace(/\/$/, '');
        if (path !== '/admin' && !path.startsWith('/admin/')) return next();
        try {
          if (!isLocalRequest(req)) return send(res, 403, 'text/plain', 'The admin page only works on this computer.');
          const record = await auth.readAuth(authPath);
          const session = auth.sessionOf(req);

          // pages and files that carry nothing private
          if (path === '/admin/admin.css') return send(res, 200, 'text/css', await readFile(resolve(here, 'admin.css')));
          if (path === '/admin/login.js') return send(res, 200, 'text/javascript', await readFile(resolve(here, 'login.js')));

          if (path === '/admin') {
            if (!record) return send(res, 200, 'text/html', await page('login.html', { __MODE__: 'setup' }));
            if (!session) return send(res, 200, 'text/html', await page('login.html', { __MODE__: 'login' }));
            return send(res, 200, 'text/html', await page('page.html', { __TOKEN__: token }));
          }

          // first-time setup: choose a password and add the key to an authenticator app
          if (path === '/admin/api/setup') {
            if (record) return json(res, 409, { error: 'Sign-in is already set up.' });
            const { secret } = auth.pendingSetup();
            if (req.method === 'GET') return json(res, 200, { secret, uri: otpauthUri(secret, 'Portfolio admin', 'Portfolio admin') });
            if (req.method === 'POST') {
              if (auth.lockedMinutes()) return locked(res);
              const body = await readJson(req);
              const problem = auth.checkPassword(body?.password);
              if (problem) return json(res, 400, { error: problem });
              const step = verifyTotp(secret, body?.code, Date.now() / 1000, auth.lastStep());
              if (step === null) {
                auth.recordFailure();
                return json(res, 401, { error: 'That code is not right. Check the key was added, and that your phone clock is correct.' });
              }
              auth.useStep(step);
              await auth.writeAuth(authPath, { ...(await auth.hashPassword(body.password)), totp: secret, created: new Date().toISOString() });
              auth.finishSetup();
              auth.clearFailures();
              return signedIn(res, { 'Set-Cookie': auth.sessionCookie(auth.startSession()) });
            }
          }

          if (path === '/admin/api/login' && req.method === 'POST') {
            if (!record) return json(res, 409, { error: 'Sign-in is not set up yet: reload the page.' });
            if (auth.lockedMinutes()) return locked(res);
            const body = await readJson(req);
            // check both before answering, so nobody learns which one was wrong
            const passwordOk = body ? await auth.verifyPassword(body.password, record).catch(() => false) : false;
            const step = verifyTotp(record.totp, body?.code, Date.now() / 1000, auth.lastStep());
            if (!passwordOk || step === null) {
              auth.recordFailure();
              return auth.lockedMinutes() ? locked(res) : json(res, 401, { error: 'Wrong password or code.' });
            }
            auth.useStep(step);
            auth.clearFailures();
            return signedIn(res, { 'Set-Cookie': auth.sessionCookie(auth.startSession()) });
          }

          // everything below needs a signed-in session
          if (!session) return json(res, 401, { error: 'Please sign in again.' });
          if (path === '/admin/api/logout' && req.method === 'POST') {
            if (!hasToken(req)) return json(res, 401, { error: 'Session expired: reload the page.' });
            auth.endSession(req);
            return signedIn(res, { 'Set-Cookie': auth.clearedCookie() });
          }
          if (path === '/admin/admin.js') return send(res, 200, 'text/javascript', await readFile(resolve(here, 'admin.js')));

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
