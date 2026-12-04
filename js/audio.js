// Procedural sound: everything is synthesised with WebAudio, so there are no audio files to load.
const Sound = (() => {
  let ctx = null, master = null, noiseBuf = null, music = null, vac = null, muted = false;

  function init() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.6;
    master.connect(ctx.destination);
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
    o.connect(g).connect(master);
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
    s.connect(f).connect(g).connect(master);
    s.start(t, Math.random());
    s.stop(t + dur + 0.05);
  }

  function startAmbient() {
    if (!ctx || music) return;
    music = ctx.createGain();
    music.gain.value = 0;
    music.connect(master);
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
    vac.connect(master);
    s.start(); o.start();
  }

  function setVacuum(v) { if (vac) vac.gain.setTargetAtTime(v, ctx.currentTime, 0.15); }

  function setMuted(m) { muted = m; if (master) master.gain.value = m ? 0 : 0.6; }

  return {
    setMuted, init, startAmbient, startVacuum, setVacuum,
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
