// How NOVA sounds. A recording in public/voice/<name>.mp3 wins; otherwise the browser's speech
// is used, one sentence at a time with a breath between, which sounds far less like a machine.

const NATURAL = /natural|neural/i;
const FEMALE = /female|aria|jenny|sonia|libby|maisie|ava|emma|michelle|samantha|serena|karen|moira|zira|susan|hazel/i;

/** the most human female English voice this browser offers */
function pickVoice() {
  const female = speechSynthesis.getVoices().filter((v) => /^en/i.test(v.lang) && FEMALE.test(v.name));
  return (
    female.find((v) => NATURAL.test(v.name)) ??
    female.find((v) => /google|premium|enhanced|online/i.test(v.name)) ??
    female[0] ??
    null
  );
}

/** spell things the way a person would say them */
const forSpeech = (text) =>
  text
    .replace(/Wazuh/g, 'Wazoo')
    .replace(/Samy/g, 'Sammy')
    .replace(/\s*[·|]\s*/g, ', ')
    .replace(/\s+[–—]\s+/g, ' to ')
    .replace(/\s+\/\s+/g, ', ')
    .replace(/&/g, 'and')
    .replace(/\/\//g, '');

export { forSpeech };

export function createVoice() {
  const synth = window.speechSynthesis;
  const recordings = new Map(); // name → whether a file exists
  let on = false;
  let speaking = false;
  let turn = 0; // anything started in an older turn is ignored
  const playing = new Set(); // every recording that is playing: there must never be two
  let recent = ['', 0]; // the last line asked for, and when

  function silence() {
    for (const a of playing) {
      a.onpause = a.onended = null;
      a.pause();
    }
    playing.clear();
    synth?.cancel();
    speaking = false;
  }

  function stop() {
    turn++;
    silence();
  }

  // recordings made from a script list their words, so an out-of-date one is never played
  let scripted = null;
  const loadScript = () => (scripted ??= fetch('voice/lines.json').then((r) => (r.ok ? r.json() : {})).catch(() => ({})));

  async function recordingFor(name, text) {
    const words = (await loadScript())[name];
    if (words && words !== text) return null; // the site's text has changed since it was recorded
    if (!recordings.has(name)) {
      const found = await fetch(`voice/${name}.mp3`, { method: 'HEAD' })
        .then((r) => r.ok && (r.headers.get('content-type') || '').startsWith('audio'))
        .catch(() => false);
      recordings.set(name, found);
    }
    return recordings.get(name) ? `voice/${name}.mp3` : null;
  }

  function synthesise(text, mine) {
    if (!synth) return;
    const voice = pickVoice();
    const natural = voice && NATURAL.test(voice.name);
    const sentences = forSpeech(text).split(/(?<=[.!?])\s+/);
    const next = (i) => {
      if (mine !== turn || i >= sentences.length) return;
      const sentence = sentences[i].trim();
      if (!sentence) return next(i + 1);
      const u = new SpeechSynthesisUtterance(sentence);
      if (voice) u.voice = voice;
      // natural voices sound best left alone; basic ones are softened and varied a little
      u.rate = natural ? 0.97 : 0.93 + (i % 2) * 0.04;
      u.pitch = natural ? 1 : sentence.endsWith('?') ? 1.14 : 1.05 - (i % 3) * 0.02;
      u.volume = 0.92;
      u.onstart = () => mine === turn && (speaking = true);
      u.onend = u.onerror = () => {
        if (mine !== turn) return;
        speaking = false;
        setTimeout(() => next(i + 1), 260);
      };
      synth.speak(u);
    };
    next(0);
  }

  async function say(text, name) {
    // the same line asked for twice in a moment (two triggers at once) is one line, not an echo
    const now = performance.now();
    if (on && speaking && recent[0] === text && now - recent[1] < 1500) return;
    recent = [text, now];
    stop();
    if (!on) return;
    const mine = turn;
    const file = name ? await recordingFor(name, text) : null;
    if (mine !== turn) return;
    if (!file) return synthesise(text, mine);
    silence(); // belt and braces: nothing else may still be sounding
    const clip = new Audio(file);
    playing.add(clip);
    clip.onplaying = () => mine === turn && (speaking = true);
    clip.onended = clip.onpause = () => {
      playing.delete(clip);
      if (mine === turn) speaking = false;
    };
    clip.play().catch(() => {
      playing.delete(clip);
      synthesise(text, mine);
    });
  }

  return {
    supported: !!synth,
    say,
    stop,
    get on() {
      return on;
    },
    get speaking() {
      return speaking;
    },
    setOn(value) {
      on = value;
      if (!on) stop();
    },
  };
}
