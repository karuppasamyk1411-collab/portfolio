import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseEnv, updateEnv } from './envFile.js';
import { isLocalRequest, validate } from './plugin.js';

const sample = [
  '# comment stays',
  'VITE_NAME="Ada"',
  "VITE_ROLE='Analyst'",
  'VITE_ABOUT=`',
  '<p class="x">hi</p>',
  '`',
  'VITE_PLAIN=bare # trailing note',
  '',
].join('\n');

test('reads quoted, multi-line and bare values', () => {
  assert.deepEqual(parseEnv(sample), {
    VITE_NAME: 'Ada', VITE_ROLE: 'Analyst', VITE_ABOUT: '\n<p class="x">hi</p>\n', VITE_PLAIN: 'bare',
  });
});

test('saving unchanged values leaves the file byte-identical', () => {
  assert.equal(updateEnv(sample, parseEnv(sample)), sample);
});

test('changes only the edited key and appends new ones', () => {
  const out = updateEnv(sample, { VITE_NAME: 'Grace "G"', VITE_NEW: 'line1\nline2' });
  assert.ok(out.startsWith('# comment stays\nVITE_NAME=`Grace "G"`\nVITE_ROLE=\'Analyst\'\n'));
  assert.equal(parseEnv(out).VITE_NEW, 'line1\nline2');
  assert.equal(parseEnv(out).VITE_ABOUT, parseEnv(sample).VITE_ABOUT);
});

test('keeps Windows line endings', () => {
  const out = updateEnv(sample.replace(/\n/g, '\r\n'), { VITE_ROLE: 'Engineer' });
  assert.ok(!/[^\r]\n/.test(out));
});

test('refuses values that .env cannot hold', () => {
  assert.throws(() => updateEnv(sample, { VITE_NAME: 'a$b' }), /\$/);
});

test('rejects content that would break the site', () => {
  assert.throws(() => validate({ PATH: 'x' }), /VITE_/);
  assert.throws(() => validate({ VITE_NAME: ' ' }), /required/);
  assert.throws(() => validate({ VITE_SKILLS: '[oops' }), /JSON/);
  assert.throws(() => validate({ VITE_PROJECTS: '[{"title":"x"}]' }), /Project 1/);
  const project = { title: 't', tagline: '', description: '', color: '#00f0ff', tags: [], links: [] };
  validate({ VITE_PROJECTS: JSON.stringify([project]) });
  assert.throws(() => validate({ VITE_PROJECTS: JSON.stringify([{ ...project, hidden: true }]) }), /at least one/);
  validate({ VITE_PROJECTS: JSON.stringify([{ ...project, details: [{ heading: 'h', points: ['p'] }] }]) });
  assert.throws(() => validate({ VITE_PROJECTS: JSON.stringify([{ ...project, details: 'text' }]) }), /case study/);
  const withImage = (src) => JSON.stringify([{ ...project, details: [{ heading: 'h', points: [], images: [{ src, caption: 'c' }] }] }]);
  validate({ VITE_PROJECTS: withImage('wazuh/a-b.jpg') });
  for (const bad of ['../.env', 'https://example.com/a.png', 'javascript:x.png']) {
    assert.throws(() => validate({ VITE_PROJECTS: withImage(bad) }), /pictures/);
  }
  assert.throws(() => validate({ VITE_PROJECTS: JSON.stringify([{ ...project, links: [{ label: 'x', url: 'javascript:alert(1)' }] }]) }), /link/);
});

test('only direct requests from this computer are allowed', () => {
  const req = (remoteAddress, headers) => ({ socket: { remoteAddress }, headers });
  assert.ok(isLocalRequest(req('::1', { host: 'localhost:5173' })));
  assert.ok(!isLocalRequest(req('192.168.1.20', { host: 'localhost:5173' })));
  assert.ok(!isLocalRequest(req('127.0.0.1', { host: 'abc.ngrok-free.app' })));
  assert.ok(!isLocalRequest(req('127.0.0.1', { host: 'localhost:5173', 'x-forwarded-for': '1.2.3.4' })));
});

/* ───────── sign-in: authenticator codes, passwords, lockout, and the whole flow ───────── */
import { createServer as createHttp } from 'node:http';
import { mkdtempSync, writeFileSync, rmSync, existsSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer as createVite } from 'vite';
import { base32Decode, base32Encode, newSecret, totpAt, verifyTotp } from './totp.js';
import * as auth from './auth.js';
import { adminPlugin } from './plugin.js';

test('authenticator codes match the published test values (RFC 6238)', () => {
  const secret = base32Encode(Buffer.from('12345678901234567890'));
  assert.equal(secret, 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ');
  for (const [seconds, code] of [[59, '287082'], [1111111109, '081804'], [1111111111, '050471'], [1234567890, '005924'], [2000000000, '279037']]) {
    assert.equal(totpAt(secret, seconds), code);
  }
  assert.deepEqual(base32Decode(base32Encode(Buffer.from('hello'))), Buffer.from('hello'));
  assert.match(newSecret(), /^[A-Z2-7]{32}$/);
});

test('a code works once, tolerates a little clock drift, and rejects the wrong one', () => {
  const secret = newSecret();
  const now = 1_700_000_000;
  const code = totpAt(secret, now);
  const step = verifyTotp(secret, code, now);
  assert.ok(step !== null);
  assert.equal(verifyTotp(secret, code, now, step), null); // reuse
  assert.ok(verifyTotp(secret, totpAt(secret, now - 30), now) !== null); // phone slightly slow
  assert.equal(verifyTotp(secret, totpAt(secret, now - 120), now), null); // too old
  assert.equal(verifyTotp(secret, '000000', now) === null || code === '000000', true);
  assert.equal(verifyTotp(secret, 'abcdef', now), null);
});

test('passwords are stored hashed, checked and must be strong enough', async () => {
  const record = await auth.hashPassword('correct horse battery');
  assert.ok(!JSON.stringify(record).includes('correct'));
  assert.ok(await auth.verifyPassword('correct horse battery', record));
  assert.ok(!(await auth.verifyPassword('correct horse batterz', record)));
  assert.ok(auth.checkPassword('short'));
  assert.ok(auth.checkPassword('aaaaaaaaaaaaaaaa'));
  assert.ok(auth.checkPassword('password12345'));
  assert.equal(auth.checkPassword('river-lamp-seven-cloud'), null);
});

test('five wrong tries lock sign-in for fifteen minutes', () => {
  auth.resetState();
  const t0 = 1_000_000;
  for (let i = 0; i < 4; i++) auth.recordFailure(t0);
  assert.equal(auth.lockedMinutes(t0), 0);
  auth.recordFailure(t0);
  assert.equal(auth.lockedMinutes(t0 + 1000), 15);
  assert.equal(auth.lockedMinutes(t0 + 16 * 60 * 1000), 0);
});

test('sessions expire', () => {
  auth.resetState();
  const id = auth.startSession(0);
  const req = (now) => ({ headers: { cookie: `${auth.COOKIE}=${id}` }, now });
  assert.equal(auth.sessionOf(req(), 1000), id);
  assert.equal(auth.sessionOf(req(), 9 * 60 * 60 * 1000), null);
  assert.equal(auth.sessionOf({ headers: {} }), null);
});

test('admin: set up, sign in, edit, sign out, lock out', async (t) => {
  auth.resetState();
  const root = mkdtempSync(join(tmpdir(), 'admin-test-'));
  writeFileSync(join(root, '.env'), 'VITE_NAME="Test"\nVITE_ROLE="Tester"\n');
  const vite = await createVite({ root, configFile: false, logLevel: 'silent', server: { middlewareMode: true }, plugins: [adminPlugin()], appType: 'custom' });
  const http = createHttp(vite.middlewares);
  await new Promise((r) => http.listen(0, '127.0.0.1', r));
  const base = `http://localhost:${http.address().port}`;
  t.after(async () => {
    http.close();
    await vite.close();
    rmSync(root, { recursive: true, force: true });
  });
  const call = (path, { cookie, body, token, method } = {}) =>
    fetch(base + path, {
      method: method ?? (body ? 'POST' : 'GET'),
      headers: { 'Content-Type': 'application/json', ...(cookie && { Cookie: cookie }), ...(token && { 'X-Admin-Token': token }) },
      body: body && JSON.stringify(body),
    });
  const cookieOf = (res) => res.headers.get('set-cookie').split(';')[0];
  const PASSWORD = 'river-lamp-seven-cloud';

  // before setup: only the setup page, and no data
  assert.match(await (await call('/admin')).text(), /content="setup"/);
  assert.equal((await call('/admin/api/content')).status, 401);

  // setup needs a good password and a code from the key it showed
  const { secret, uri } = await (await call('/admin/api/setup')).json();
  assert.match(uri, /^otpauth:\/\/totp\/.+secret=/);
  assert.equal((await call('/admin/api/setup', { body: { password: 'short', code: totpAt(secret, Date.now() / 1000) } })).status, 400);
  assert.equal((await call('/admin/api/setup', { body: { password: PASSWORD, code: '000000' } })).status, 401);
  const done = await call('/admin/api/setup', { body: { password: PASSWORD, code: totpAt(secret, Date.now() / 1000) } });
  assert.equal(done.status, 200);
  assert.match(done.headers.get('set-cookie'), /HttpOnly; SameSite=Strict/);
  let cookie = cookieOf(done);

  // the password is not saved in the clear
  const saved = readFileSync(join(root, '.admin-auth.json'), 'utf8');
  assert.ok(!saved.includes(PASSWORD));

  // signed in: page, token, data and a save work
  const html = await (await call('/admin', { cookie })).text();
  const token = /name="admin-token" content="([0-9a-f]+)"/.exec(html)[1];
  assert.equal((await call('/admin/api/content', { cookie })).status, 401); // no token
  assert.equal((await call('/admin/api/content', { cookie, token })).status, 200);
  assert.equal((await call('/admin/api/content', { cookie, token, body: { changes: { VITE_ROLE: 'Engineer' } } })).status, 200);
  assert.match(readFileSync(join(root, '.env'), 'utf8'), /Engineer/);

  // signed out: everything is closed again
  await call('/admin/api/logout', { cookie, token, method: 'POST', body: {} });
  assert.equal((await call('/admin/api/content', { cookie, token })).status, 401);
  assert.match(await (await call('/admin')).text(), /content="login"/);

  // sign in again: wrong password, a reused code and the right pair
  const next = async () => {
    // the next fresh code, since a code cannot be used twice
    for (let i = 1; i < 4; i++) {
      const code = totpAt(secret, Date.now() / 1000 + i * 30);
      if (verifyTotp(secret, code, Date.now() / 1000, auth.lastStep()) !== null) return code;
    }
  };
  assert.equal((await call('/admin/api/login', { body: { password: 'wrong-password-here', code: await next() } })).status, 401);
  const used = await next();
  const ok = await call('/admin/api/login', { body: { password: PASSWORD, code: used } });
  assert.equal(ok.status, 200);
  cookie = cookieOf(ok);
  assert.equal((await call('/admin/api/login', { body: { password: PASSWORD, code: used } })).status, 401); // same code again

  // too many wrong tries locks even the right answer out
  auth.resetState();
  let last;
  for (let i = 0; i < 5; i++) last = await call('/admin/api/login', { body: { password: 'nope-nope-nope-nope', code: '123456' } });
  assert.equal(last.status, 429);
  assert.equal((await call('/admin/api/login', { body: { password: PASSWORD, code: totpAt(secret, Date.now() / 1000) } })).status, 429);
  assert.ok(existsSync(join(root, '.admin-auth.json')));
});
