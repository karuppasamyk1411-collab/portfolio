// Admin sign-in: a password (stored only as a salted scrypt hash), an authenticator code, sessions and lockout.
import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { promisify } from 'node:util';
import { newSecret } from './totp.js';

const derive = promisify(scrypt);
const SCRYPT = { N: 32768, r: 8, p: 1, maxmem: 96 * 1024 * 1024 };
const SESSION_MS = 8 * 60 * 60 * 1000;
const MAX_FAILS = 5;
const LOCK_MS = 15 * 60 * 1000;
export const COOKIE = 'admin_session';

// The dev server restarts whenever .env is saved and reloads this file; state in globalThis survives that.
const state = (globalThis.__adminAuth ??= { sessions: new Map(), fails: 0, lockedUntil: 0, pending: null, lastStep: -1 });

/* ───────── password ───────── */

export function checkPassword(password) {
  if (typeof password !== 'string' || password.length < 12) return 'Use at least 12 characters.';
  if (password.length > 200) return 'That is too long.';
  if (new Set(password).size < 5) return 'Use more different characters.';
  if (/^(password|123456|qwerty|letmein)/i.test(password)) return 'That is too easy to guess.';
  return null;
}

export async function hashPassword(password) {
  const salt = randomBytes(16);
  const hash = await derive(password, salt, 64, SCRYPT);
  return { salt: salt.toString('base64'), hash: hash.toString('base64') };
}

export async function verifyPassword(password, { salt, hash }) {
  const expected = Buffer.from(hash, 'base64');
  const actual = await derive(String(password ?? ''), Buffer.from(salt, 'base64'), expected.length, SCRYPT);
  return timingSafeEqual(actual, expected);
}

/* ───────── the saved credentials ───────── */

export const readAuth = (path) =>
  readFile(path, 'utf8')
    .then(JSON.parse)
    .catch((err) => {
      if (err.code === 'ENOENT') return null;
      throw err;
    });

export const writeAuth = (path, record) => writeFile(path, `${JSON.stringify(record, null, 2)}\n`, { encoding: 'utf8', mode: 0o600 });

/** the secret shown during first-time setup; kept until setup finishes */
export const pendingSetup = () => (state.pending ??= { secret: newSecret() });
export const finishSetup = () => (state.pending = null);

/* ───────── lockout ───────── */

/** minutes left if sign-in is locked, otherwise 0 */
export function lockedMinutes(now = Date.now()) {
  return now < state.lockedUntil ? Math.ceil((state.lockedUntil - now) / 60000) : 0;
}
export function recordFailure(now = Date.now()) {
  state.fails += 1;
  if (state.fails >= MAX_FAILS) {
    state.lockedUntil = now + LOCK_MS;
    state.fails = 0;
  }
}
export const clearFailures = () => (state.fails = 0);

/** a code can be used once: remember the step of the last one accepted */
export const lastStep = () => state.lastStep;
export const useStep = (step) => (state.lastStep = step);

/* ───────── sessions ───────── */

export function startSession(now = Date.now()) {
  const id = randomBytes(32).toString('hex');
  state.sessions.set(id, now + SESSION_MS);
  return id;
}

const cookieOf = (req) => {
  const found = String(req.headers.cookie || '')
    .split(';')
    .map((part) => part.trim().split('='))
    .find(([name]) => name === COOKIE);
  return found?.[1] ?? null;
};

export function sessionOf(req, now = Date.now()) {
  const id = cookieOf(req);
  const expires = id && state.sessions.get(id);
  if (!expires) return null;
  if (now > expires) {
    state.sessions.delete(id);
    return null;
  }
  return id;
}

export const endSession = (req) => state.sessions.delete(cookieOf(req));

export const sessionCookie = (id) => `${COOKIE}=${id}; HttpOnly; SameSite=Strict; Path=/admin; Max-Age=${SESSION_MS / 1000}`;
export const clearedCookie = () => `${COOKIE}=; HttpOnly; SameSite=Strict; Path=/admin; Max-Age=0`;

/** for tests */
export const resetState = () => Object.assign(state, { sessions: new Map(), fails: 0, lockedUntil: 0, pending: null, lastStep: -1 });
