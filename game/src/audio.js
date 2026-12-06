// All sound is synthesised with WebAudio — no audio files, no network.
// Every method is a no-op until unlock() runs from a real user gesture, so the
// game also runs silent in a headless screenshot with no AudioContext at all.
export function createAudio() {
  let ctx = null;
  let master = null;
  let rainNode = null;
  let muted = false;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.5;
      master.connect(ctx.destination);
    } catch {
      return false;
    }
    return true;
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (!ctx || muted) return;
    const t0 = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  function noise(dur, vol, filterFreq, type = 'lowpass') {
    if (!ctx || muted) return;
    const t0 = ctx.currentTime;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = filterFreq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(master);
    src.start(t0);
    src.stop(t0 + dur);
  }

  return {
    get muted() {
      return muted;
    },
    unlock() {
      if (ensure() && ctx.state === 'suspended') ctx.resume().catch(() => {});
      if (ctx) this.startRain();
    },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    startRain() {
      if (!ctx || rainNode || muted) return;
      const len = ctx.sampleRate * 2;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i += 1) {
        const white = Math.random() * 2 - 1;
        last = last * 0.94 + white * 0.06;
        data[i] = last * 2.2;
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 900;
      const g = ctx.createGain();
      g.gain.value = 0.05;
      src.connect(filter);
      filter.connect(g);
      g.connect(master);
      src.start();
      rainNode = src;
    },
    click() {
      tone(660, 0.07, 'triangle', 0.12);
    },
    pickup() {
      tone(523, 0.1, 'sine', 0.16);
      setTimeout(() => tone(784, 0.14, 'sine', 0.16), 70);
    },
    page() {
      noise(0.18, 0.1, 2400, 'highpass');
    },
    pour() {
      noise(0.9, 0.14, 500);
      tone(180, 0.9, 'sine', 0.05, 120);
    },
    strike() {
      noise(0.22, 0.22, 3200, 'highpass');
      tone(220, 0.12, 'sawtooth', 0.05, 110);
    },
    light() {
      tone(196, 0.8, 'sine', 0.16, 392);
      tone(294, 0.9, 'sine', 0.1, 440);
      noise(0.5, 0.06, 1200);
    },
    meow() {
      tone(620, 0.35, 'sine', 0.1, 880);
      setTimeout(() => tone(740, 0.25, 'sine', 0.08, 520), 120);
    },
    horn() {
      tone(98, 2.2, 'sawtooth', 0.14, 92);
      tone(147, 2.2, 'sawtooth', 0.1, 139);
    },
    denied() {
      tone(160, 0.16, 'square', 0.07, 120);
    },
  };
}
