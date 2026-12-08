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
  assert.throws(() => validate({ VITE_PROJECTS: JSON.stringify([{ ...project, links: [{ label: 'x', url: 'javascript:alert(1)' }] }]) }), /link/);
});

test('only direct requests from this computer are allowed', () => {
  const req = (remoteAddress, headers) => ({ socket: { remoteAddress }, headers });
  assert.ok(isLocalRequest(req('::1', { host: 'localhost:5173' })));
  assert.ok(!isLocalRequest(req('192.168.1.20', { host: 'localhost:5173' })));
  assert.ok(!isLocalRequest(req('127.0.0.1', { host: 'abc.ngrok-free.app' })));
  assert.ok(!isLocalRequest(req('127.0.0.1', { host: 'localhost:5173', 'x-forwarded-for': '1.2.3.4' })));
});
