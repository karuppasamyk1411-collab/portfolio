// Read and rewrite .env without touching comments, order or the keys that did not change.

// same shape dotenv (used by Vite) accepts: quoted values may span lines
const ENTRY = /^([ \t]*(?:export[ \t]+)?([\w.-]+)[ \t]*=[ \t]*)("(?:\\"|[^"])*"|'(?:\\'|[^'])*'|`(?:\\`|[^`])*`|[^#\n]*)/gm;

const unquote = (raw) => {
  const v = raw.trim();
  const q = v[0];
  if (v.length < 2 || !['"', "'", '`'].includes(q) || !v.endsWith(q)) return v;
  const inner = v.slice(1, -1);
  return q === '"' ? inner.replace(/\\n/g, '\n').replace(/\\r/g, '\r') : inner;
};

const normalise = (text) => text.replace(/\r\n?/g, '\n');

export function parseEnv(text) {
  const out = {};
  for (const m of normalise(text).matchAll(ENTRY)) out[m[2]] = unquote(m[3]);
  return out;
}

function quote(key, value) {
  if (value.includes('$')) throw new Error(`${key}: the $ character can't be used in .env`);
  if (value.endsWith('\\')) throw new Error(`${key}: can't end with a backslash`);
  if (!/["\n\\]/.test(value)) return `"${value}"`;
  if (!value.includes('`')) return `\`${value}\``;
  if (!value.includes("'")) return `'${value}'`;
  throw new Error(`${key}: mixes backticks and quotes, remove the backticks`);
}

/** returns the new file text with `changes` ({ KEY: value }) applied */
export function updateEnv(text, changes) {
  const eol = text.includes('\r\n') ? '\r\n' : '\n';
  const pending = new Map(Object.entries(changes).map(([k, v]) => [k, normalise(v)]));
  const current = parseEnv(text);
  const written = new Set();

  let out = normalise(text).replace(ENTRY, (match, head, key) => {
    if (!pending.has(key) || pending.get(key) === current[key]) return match;
    written.add(key);
    return head + quote(key, pending.get(key));
  });

  for (const [key, value] of pending) {
    if (written.has(key) || key in current) continue;
    out += `${out.endsWith('\n') || !out ? '' : '\n'}${key}=${quote(key, value)}\n`;
  }
  return out.replace(/\n/g, eol);
}
