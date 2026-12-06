// Procedural sound: everything is synthesised with WebAudio, so there are no audio files to load.
const Sound = (() => {
  let ctx = null, master = null, musicBus = null, sfx = null, noiseBuf = null, music = null, vac = null;
  const level = { master: 0.8, music: 0.7, sfx: 0.8 };

  function init() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    musicBus = ctx.createGain(); sfx = ctx.createGain();
    musicBus.connect(master); sfx.connect(master); master.connect(ctx.destination);
    setLevels(level.master, level.music, level.sfx);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }

  function tone(freq, dur = 0.15, { type = 'sine', vol = 0.2, slide = 0, delay = 0, attack = 0.005 } = {}) {
    if (!ctx) return;
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(sfx);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  function noise(dur = 0.3, { vol = 0.2, freq = 1500, q = 1, type = 'bandpass', delay = 0 } = {}) {
    if (!ctx) return;
    const t = ctx.currentTime + delay;
    const s = ctx.createBufferSource();
    s.buffer = noiseBuf;
    s.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(sfx);
    s.start(t, Math.random());
    s.stop(t + dur + 0.05);
  }

  function startAmbient() {
    if (!ctx || music) return;
    music = ctx.createGain();
    music.gain.value = 0;
    music.connect(musicBus);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 420;
    lp.connect(music);
    [55, 55.35, 82.4, 110.3].forEach((f) => {
      const o = ctx.createOscillator();
      o.type = 'sawtooth'; o.frequency.value = f;
      const g = ctx.createGain(); g.gain.value = 0.05;
      o.connect(g).connect(lp);
      o.start();
    });
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.06;
    const lg = ctx.createGain(); lg.gain.value = 220;
    lfo.connect(lg).connect(lp.frequency);
    lfo.start();
    music.gain.linearRampToValueAtTime(0.45, ctx.currentTime + 4);
  }

  function startVacuum() {
    if (!ctx || vac) return;
    const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 380;
    const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = 118;
    const og = ctx.createGain(); og.gain.value = 0.12;
    vac = ctx.createGain(); vac.gain.value = 0;
    s.connect(f).connect(vac);
    o.connect(og).connect(vac);
    vac.connect(sfx);
    s.start(); o.start();
  }

  function setVacuum(v) { if (vac) vac.gain.setTargetAtTime(v, ctx.currentTime, 0.15); }

  // 0 to 1 each; the factors keep the default settings as loud as the game was mixed
  function setLevels(m, mu, s) {
    Object.assign(level, { master: m, music: mu, sfx: s });
    if (master) { master.gain.value = m * 0.75; musicBus.gain.value = mu / 0.7; sfx.gain.value = s / 0.8; }
  }

  return {
    out: () => (ctx ? { ctx, master: musicBus, noiseBuf } : null),
    setLevels, init, startAmbient, startVacuum, setVacuum,
    jump: () => tone(380, 0.12, { type: 'square', vol: 0.05, slide: 300 }),
    land: () => noise(0.08, { vol: 0.12, freq: 400 }),
    key: () => { tone(1700, 0.04, { type: 'square', vol: 0.05 }); noise(0.06, { vol: 0.25, freq: 3000, q: 3 }); },
    click: () => { tone(2400, 0.03, { type: 'square', vol: 0.06 }); noise(0.04, { vol: 0.2, freq: 4000, q: 4 }); },
    pickup: () => { tone(660, 0.12, { vol: 0.15 }); tone(990, 0.2, { vol: 0.15, delay: 0.08 }); },
    fragment: () => [880, 1175, 1568].forEach((f, i) => tone(f, 0.28, { type: 'triangle', vol: 0.12, delay: i * 0.07 })),
    error: () => { tone(170, 0.25, { type: 'sawtooth', vol: 0.12 }); tone(120, 0.3, { type: 'sawtooth', vol: 0.12, delay: 0.13 }); },
    success: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.4, { type: 'triangle', vol: 0.12, delay: i * 0.1 })),
    power: () => { tone(60, 1.2, { type: 'sawtooth', vol: 0.15, slide: 120, attack: 0.1 }); noise(0.6, { vol: 0.12, freq: 200, type: 'lowpass' }); tone(880, 0.3, { vol: 0.08, delay: 1 }); },
    staticBurst: (dur = 1, vol = 0.2) => noise(dur, { vol, freq: 4000, q: 0.5 }),
    beam: () => { tone(200, 2.2, { type: 'sawtooth', vol: 0.18, slide: 1800, attack: 0.6 }); noise(2.2, { vol: 0.3, freq: 2500, q: 0.3 }); },
    hit: () => { noise(0.45, { vol: 0.45, freq: 300, type: 'lowpass' }); tone(90, 0.4, { type: 'square', vol: 0.14, slide: -50 }); },
    alarm: () => { tone(900, 0.14, { type: 'square', vol: 0.06 }); tone(680, 0.14, { type: 'square', vol: 0.06, delay: 0.16 }); tone(900, 0.14, { type: 'square', vol: 0.06, delay: 0.32 }); },
    voice: () => tone(1100 + Math.random() * 300, 0.04, { vol: 0.03 }),
    heartbeat: () => { tone(58, 0.16, { vol: 0.35 }); tone(52, 0.18, { vol: 0.28, delay: 0.2 }); },
    climb: () => noise(0.05, { vol: 0.06, freq: 1500 }),
    scrape: () => noise(0.12, { vol: 0.05, freq: 800 }),
    gripSiphon: (s) => { tone(500 + (1 - s) * 900, 0.12, { type: 'sine', vol: 0.05, slide: 300 }); noise(0.1, { vol: 0.05, freq: 6000, q: 2 }); },
    gripPour: (s) => tone(320 - s * 70, 0.14, { type: 'triangle', vol: 0.08, slide: -60 }),
    gripPop: () => { noise(0.15, { vol: 0.4, freq: 1200, q: 1 }); tone(180, 0.15, { type: 'square', vol: 0.12, slide: 400 }); },
    zap: () => { noise(0.25, { vol: 0.35, freq: 3500, q: 0.6 }); tone(70, 0.25, { type: 'sawtooth', vol: 0.15, slide: 200 }); },
    crackle: () => noise(0.08, { vol: 0.08, freq: 5000, q: 2 }),
    thunder: () => { noise(0.5, { vol: 0.4, freq: 900, q: 0.4 }); tone(55, 0.5, { type: 'sawtooth', vol: 0.18, slide: -20 }); },
    craft: () => [392, 523, 659, 784].forEach((f, i) => tone(f, 0.18, { type: 'square', vol: 0.05, delay: i * 0.06 })),
    hiss: () => { noise(0.6, { vol: 0.35, freq: 5000, q: 0.8 }); tone(300, 0.4, { type: 'sawtooth', vol: 0.05, slide: -150 }); },
    meow: () => tone(700, 0.45, { type: 'triangle', vol: 0.12, slide: -280, attack: 0.05 }),
    droneBeep: () => tone(1300, 0.08, { type: 'square', vol: 0.04 }),
    whoosh: () => noise(0.8, { vol: 0.25, freq: 900, q: 0.7 }),
    unlock: () => { tone(500, 0.08, { type: 'square', vol: 0.08 }); tone(800, 0.12, { type: 'square', vol: 0.08, delay: 0.1 }); noise(0.1, { vol: 0.2, freq: 2000, delay: 0.05 }); },
    boot: () => { tone(110, 1.5, { type: 'sawtooth', vol: 0.12, slide: 330, attack: 0.3 }); [523, 784, 1047].forEach((f, i) => tone(f, 0.5, { type: 'triangle', vol: 0.1, delay: 1.2 + i * 0.15 })); },
    finale: () => { tone(130, 4, { type: 'sawtooth', vol: 0.15, slide: 1200, attack: 1.5 }); [262, 330, 392, 523, 659, 784].forEach((f, i) => tone(f, 1.6, { type: 'triangle', vol: 0.09, delay: 3 + i * 0.12, attack: 0.05 })); },
  };
})();

// Film music, played live: soft strings, a distant piano, low hits and a heartbeat, all in a large echoing room.
const Score = (() => {
  let bus = null, duckGain = null, room = null;

  function setup() {
    const o = Sound.out();
    if (!o) return null;
    if (bus) return o;
    const { ctx, master } = o;
    bus = ctx.createGain(); duckGain = ctx.createGain(); room = ctx.createConvolver();
    const n = ctx.sampleRate * 4, ir = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3.2); }
    room.buffer = ir;
    const wet = ctx.createGain(); wet.gain.value = 0.5;
    bus.connect(duckGain); bus.connect(room); room.connect(wet).connect(duckGain); duckGain.connect(master);
    return o;
  }

  // one sound: oscillators -> filter -> volume curve
  function voice(o, t, dur, freqs, { type = 'sine', vol = 0.1, attack = 0.01, cut = 4000, hold = false, to = 0 }) {
    const { ctx } = o, f = ctx.createBiquadFilter(), g = ctx.createGain();
    f.type = 'lowpass'; f.frequency.value = cut;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    if (hold) g.gain.setValueAtTime(vol, t + dur * 0.6);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    f.connect(g).connect(bus);
    for (const q of freqs) { const s = ctx.createOscillator(); s.type = type; s.frequency.setValueAtTime(q, t); if (to) s.frequency.exponentialRampToValueAtTime(to, t + dur * 0.5); s.connect(f); s.start(t); s.stop(t + dur + 0.1); }
  }
  const KIND = {
    pad: (o, t, notes, dur) => notes.forEach((f, i) => voice(o, t, dur, [f, f * 1.004, f * 0.996], { type: 'sawtooth', vol: i ? 0.035 : 0.06, attack: dur * 0.35, cut: i ? 900 : 260, hold: true })),
    piano: (o, t, f) => { voice(o, t, 4.5, [f], { type: 'triangle', vol: 0.11, attack: 0.008, cut: 1800 }); voice(o, t, 2, [f * 2.001], { vol: 0.03 }); },
    boom: (o, t) => { voice(o, t, 4, [72], { vol: 0.5, to: 30 }); voice(o, t, 2.5, [49, 51], { type: 'sawtooth', vol: 0.08, cut: 160 }); },
    heart: (o, t) => { voice(o, t, 0.3, [62], { vol: 0.4, to: 40 }); voice(o, t + 0.24, 0.35, [54], { vol: 0.3, to: 36 }); },
    riser: (o, t, dur) => {
      const { ctx, noiseBuf } = o, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      s.buffer = noiseBuf; s.loop = true; f.type = 'bandpass'; f.Q.value = 2;
      f.frequency.setValueAtTime(200, t); f.frequency.exponentialRampToValueAtTime(3500, t + dur);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.09, t + dur); g.gain.linearRampToValueAtTime(0.0001, t + dur + 0.15);
      s.connect(f).connect(g).connect(bus); s.start(t); s.stop(t + dur + 0.3);
    },
  };

  return {
    play(list) { const o = setup(); if (o) for (const [at, kind, ...a] of list) KIND[kind](o, o.ctx.currentTime + at + 0.05, ...a); },
    duck(on) { if (duckGain) duckGain.gain.setTargetAtTime(on ? 0.55 : 1, Sound.out().ctx.currentTime, 0.4); },
    // fades out everything that is still playing or planned
    stop() { if (!bus) return; const { ctx } = Sound.out(), old = duckGain; old.gain.cancelScheduledValues(ctx.currentTime); old.gain.setTargetAtTime(0, ctx.currentTime, 0.5); setTimeout(() => old.disconnect(), 4000); bus = null; duckGain = null; },
  };
})();

// Quiet music for the menus: slow chords with a few soft piano notes, planned a little ahead so it never stops.
const MenuMusic = (() => {
  const BAR = 5, CHORDS = [[110, 164.8, 220, 261.6], [87.3, 130.8, 174.6, 220], [130.8, 196, 261.6, 329.6], [98, 146.8, 196, 246.9]];
  let timer = null, next = 0, n = 0;
  function plan() {
    const o = Sound.out();
    if (!o) return;
    const now = o.ctx.currentTime;
    while (next < now + 3) {
      const c = CHORDS[n % 4], at = next - now, notes = [c[3] * 2, c[2] * 2, c[1] * 4];
      const list = [[at, 'pad', c.slice(0, 3), BAR * 1.5], [at + 0.6, 'piano', notes[n % 3]]];
      if (n % 2) list.push([at + 2.8, 'piano', notes[(n + 1) % 3]]);
      Score.play(list);
      next += BAR; n++;
    }
  }
  return {
    start() {
      if (timer) return;
      Sound.init();
      const o = Sound.out();
      if (!o) return;
      next = o.ctx.currentTime + 0.2; n = 0;
      plan(); timer = setInterval(plan, 500);
    },
    stop() { if (!timer) return; clearInterval(timer); timer = null; Score.stop(); },
  };
})();
