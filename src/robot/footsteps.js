// Footsteps, made on the spot with the Web Audio API: no sound files to download or record.
// Each step is a short scuff of filtered noise plus a soft low thump; stone (the rooftop) sounds sharper than floorboards.
const KEY = 'robot-steps';

export function createFootsteps() {
  let ctx = null;
  let out = null;
  let noise = null;
  let on = true;
  try {
    on = localStorage.getItem(KEY) !== 'off';
  } catch {
    /* private browsing: steps stay on */
  }

  function ensure() {
    if (ctx) return ctx;
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return null;
    ctx = new AudioContextClass();
    out = ctx.createGain();
    out.gain.value = 0.55;
    out.connect(ctx.destination);
    // a moment of noise to cut every scuff from
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return ctx;
  }

  /** one footstep. `run` is 0..1 (harder and louder when running), `hard` is true on stone */
  function step({ run = 0, hard = false } = {}) {
    if (!on) return;
    const c = ensure();
    if (!c) return;
    if (c.state === 'suspended') c.resume();
    const now = c.currentTime;
    const loud = (0.3 + run * 0.25) * (0.85 + Math.random() * 0.3);

    const scuff = c.createBufferSource();
    scuff.buffer = noise;
    const band = c.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = (hard ? 2300 : 850) * (0.9 + Math.random() * 0.2);
    band.Q.value = 0.8;
    const scuffGain = c.createGain();
    scuffGain.gain.setValueAtTime(0.0001, now);
    scuffGain.gain.linearRampToValueAtTime(loud, now + 0.005);
    scuffGain.gain.exponentialRampToValueAtTime(0.001, now + (hard ? 0.07 : 0.11));
    scuff.connect(band).connect(scuffGain).connect(out);
    scuff.start(now, Math.random() * 0.5, 0.2);

    const thump = c.createOscillator();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(hard ? 150 : 115, now);
    thump.frequency.exponentialRampToValueAtTime(55, now + 0.09);
    const thumpGain = c.createGain();
    thumpGain.gain.setValueAtTime(0.0001, now);
    thumpGain.gain.linearRampToValueAtTime(loud * 0.8, now + 0.004);
    thumpGain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    thump.connect(thumpGain).connect(out);
    thump.start(now);
    thump.stop(now + 0.14);
  }

  return {
    step,
    get on() {
      return on;
    },
    setOn(value) {
      on = value;
      try {
        localStorage.setItem(KEY, on ? 'on' : 'off');
      } catch {
        /* ignore */
      }
      if (on) ensure()?.resume();
    },
  };
}
