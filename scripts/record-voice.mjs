// Records NOVA's lines into public/voice/ with the free Piper speech tool and the "Jenny (Dioco)" voice.
// Run it again after changing your name, projects or her lines:
//   node scripts/record-voice.mjs <path to piper.exe> <path to en_GB-jenny_dioco-medium.onnx>
// Needs ffmpeg on the PATH. The tool and voice are downloads of their own and are not part of this repo.
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer } from 'vite';

const [piper, model] = process.argv.slice(2);
if (!piper || !model) {
  console.error('Usage: node scripts/record-voice.mjs <piper.exe> <voice.onnx>');
  process.exit(1);
}

const run = (command, args, input) => {
  const result = spawnSync(command, args, { input, encoding: 'utf8' });
  if (result.status !== 0) throw new Error(`${command} failed: ${result.error?.message ?? result.stderr}`);
};

// load her script exactly as the website sees it, including your content from .env
const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
const work = mkdtempSync(join(tmpdir(), 'nova-voice-'));
try {
  const { scriptLines } = await vite.ssrLoadModule('/src/robot/assistant.js');
  const { forSpeech } = await vite.ssrLoadModule('/src/robot/voice.js');
  const { SPACE_LINES } = await vite.ssrLoadModule('/src/space/lines.js');
  const lines = { ...scriptLines(), ...SPACE_LINES };
  mkdirSync('public/voice', { recursive: true });
  for (const [name, text] of Object.entries(lines)) {
    const wav = join(work, `${name}.wav`);
    // a little slower than default, with a breath between sentences
    run(piper, ['--model', model, '--output_file', wav, '--length_scale', '1.06', '--sentence_silence', '0.32'], forSpeech(text));
    run('ffmpeg', ['-y', '-loglevel', 'error', '-i', wav, '-af', 'volume=-2dB', '-codec:a', 'libmp3lame', '-q:a', '4', `public/voice/${name}.mp3`]);
    console.log(`recorded ${name}`);
  }
  writeFileSync('public/voice/lines.json', `${JSON.stringify(lines, null, 2)}\n`);
} finally {
  rmSync(work, { recursive: true, force: true });
  await vite.close();
}
