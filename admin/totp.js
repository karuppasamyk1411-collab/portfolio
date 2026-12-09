// Time-based one-time codes (RFC 6238), the kind Google Authenticator, Microsoft Authenticator, Authy and 1Password make.
import { createHmac, randomBytes } from 'node:crypto';

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const STEP_SECONDS = 30;

export function base32Encode(bytes) {
  let bits = 0;
  let value = 0;
  let out = '';
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits) out += ALPHABET[(value << (5 - bits)) & 31];
  return out;
}

export function base32Decode(text) {
  let bits = 0;
  let value = 0;
  const bytes = [];
  for (const char of text.replace(/[\s=-]/g, '').toUpperCase()) {
    const index = ALPHABET.indexOf(char);
    if (index < 0) throw new Error('Not a valid key');
    value = (value << 5) | index;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(bytes);
}

/** a fresh 160-bit secret, written the way authenticator apps show it */
export const newSecret = () => base32Encode(randomBytes(20));

const stepAt = (seconds) => Math.floor(seconds / STEP_SECONDS);

function codeFor(secret, step) {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const mac = createHmac('sha1', base32Decode(secret)).update(counter).digest();
  const offset = mac[19] & 15;
  const binary = ((mac[offset] & 127) << 24) | (mac[offset + 1] << 16) | (mac[offset + 2] << 8) | mac[offset + 3];
  return String(binary % 1_000_000).padStart(6, '0');
}

/** the code shown at `seconds` since 1970 */
export const totpAt = (secret, seconds) => codeFor(secret, stepAt(seconds));

/**
 * Checks a typed code, allowing one step either side for clock drift.
 * Returns the step it matched, or null. A step at or before `lastUsedStep` is refused, so a code cannot be reused.
 */
export function verifyTotp(secret, code, seconds = Date.now() / 1000, lastUsedStep = -1) {
  const typed = String(code ?? '').replace(/\s/g, '');
  if (!/^\d{6}$/.test(typed)) return null;
  const now = stepAt(seconds);
  let match = null;
  for (const step of [now - 1, now, now + 1]) {
    // compare every candidate so the time taken does not reveal which one was close
    if (codeFor(secret, step) === typed && step > lastUsedStep) match = step;
  }
  return match;
}

/** what the authenticator app reads (a QR code carries the same text) */
export const otpauthUri = (secret, account, issuer) =>
  `otpauth://totp/${encodeURIComponent(`${issuer}:${account}`)}?secret=${secret}&issuer=${encodeURIComponent(issuer)}&algorithm=SHA1&digits=6&period=${STEP_SECONDS}`;
