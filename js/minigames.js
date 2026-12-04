// Holographic mini-games opened from the Phase Emitter's dial.
// update(dt, input) returns true when the mini-game has closed (finished or cancelled).

class MiniGameBase {
  constructor(title, hint) {
    this.el = document.getElementById('mg');
    this.canvas = document.getElementById('mg-canvas');
    this.g = this.canvas.getContext('2d');
    this.info = document.getElementById('mg-info');
    this.bar = document.getElementById('mg-bar');
    document.getElementById('mg-title').textContent = title;
    document.getElementById('mg-hint').innerHTML = Pad.text(hint);
    this.el.classList.remove('hidden');
    this.t = 0;
  }
  close() { this.el.classList.add('hidden'); }
}

// Frequency tuner: A/D (or ←/→, mouse wheel) to change GHz; hold inside tolerance to lock.
class Tuner extends MiniGameBase {
  constructor(o) {
    super(o.title || 'PHASE EMITTER · FREQUENCY',
      o.hint || '<b>A</b>/<b>D</b> tune · hold <b>Shift</b> for fine tuning · <b>E</b> to step away');
    Object.assign(this, { target: 3.2, tol: 0.06, showTarget: true, drift: 0, hold: 1.6, min: 0.5, max: 8 }, o);
    this.freq = this.target > 4.2 ? 1.6 : 6.4;
    this.lock = 0;
  }

  update(dt, input) {
    this.t += dt;
    const d = (c) => input.down.has(c);
    const rate = d('ShiftLeft') || d('ShiftRight') ? 0.3 : 1.6;
    if (d('KeyA') || d('ArrowLeft')) this.freq -= rate * dt;
    if (d('KeyD') || d('ArrowRight')) this.freq += rate * dt;
    this.freq = clamp(this.freq - input.wheel * 0.05, this.min, this.max);
    const tgt = this.target + (this.drift ? Math.sin(this.t * 0.7) * this.drift : 0);
    const off = Math.abs(this.freq - tgt);
    const ok = off < this.tol;
    this.lock = clamp(this.lock + (ok ? dt / this.hold : -dt / (this.hold * 0.7)), 0, 1);
    if (ok && Math.random() < dt * 8) Sound.voice();
    this.draw(tgt, ok, off);
    if (input.consume('KeyE')) { this.close(); if (this.onCancel) this.onCancel(); return true; }
    if (this.lock >= 1) { this.close(); Sound.success(); this.onDone(); return true; }
    return false;
  }

  wave(freq, color, width, amp, phase) {
    const g = this.g, W = this.canvas.width, H = this.canvas.height;
    g.strokeStyle = color; g.lineWidth = width; g.beginPath();
    for (let x = 0; x <= W; x += 3) {
      const y = H / 2 + Math.sin(x * 0.018 * freq + phase) * amp;
      if (x === 0) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.stroke();
  }

  draw(tgt, ok, off) {
    const g = this.g, W = this.canvas.width, H = this.canvas.height;
    g.fillStyle = '#03070d'; g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgba(120,180,255,0.1)'; g.lineWidth = 1;
    for (let x = 0; x < W; x += 28) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
    if (this.showTarget) { g.setLineDash([8, 6]); this.wave(tgt, 'rgba(0,229,255,0.8)', 3, 70, this.t * 3); g.setLineDash([]); }
    this.wave(this.freq, ok ? '#5fd38a' : '#ffc23d', 4, 70 - Math.min(40, off * 15), this.t * 3);
    const tgtText = this.showTarget ? `target ≈ match the cyan wave` : 'target: hidden (check your notes)';
    this.info.innerHTML = `<span>${this.freq.toFixed(2)} GHz</span><span style="color:${ok ? '#5fd38a' : '#8aa0b8'}">${ok ? 'LOCKING…' : tgtText}</span>`;
    this.bar.style.width = (this.lock * 100) + '%';
  }
}

// Synchroniser: press Space when the moving marker is inside the green window. N hits to finish.
class SyncGame extends MiniGameBase {
  constructor(o) {
    super(o.title || 'SYNCHRONISE · PE ↔ CALIBRATION FILE', 'Press <b>Space</b> when the marker is inside the green window · <b>E</b> to step away');
    Object.assign(this, { hits: 3 }, o);
    this.done = 0; this.pos = 0; this.speed = 1.6; this.width = 0.17; this.zone = 0.65; this.flash = 0; this.flashColor = '';
  }

  update(dt, input) {
    this.t += dt;
    this.pos = 0.5 + 0.5 * Math.sin(this.t * this.speed);
    this.flash = Math.max(0, this.flash - dt);
    if (input.consume('Space')) {
      if (Math.abs(this.pos - this.zone) < this.width / 2) {
        this.done++;
        Sound.craft();
        this.flash = 0.3; this.flashColor = '#5fd38a';
        this.zone = 0.15 + Math.random() * 0.7;
        this.width *= 0.78; this.speed *= 1.22;
      } else {
        this.flash = 0.3; this.flashColor = '#ff4d6d';
        Sound.error();
        if (this.onMiss) this.onMiss();
      }
    }
    this.draw();
    if (input.consume('KeyE')) { this.close(); if (this.onCancel) this.onCancel(); return true; }
    if (this.done >= this.hits) { this.close(); this.onDone(); return true; }
    return false;
  }

  draw() {
    const g = this.g, W = this.canvas.width, H = this.canvas.height;
    g.fillStyle = this.flash > 0 ? this.flashColor + '33' : '#03070d'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#1b2742'; g.fillRect(30, H / 2 - 18, W - 60, 36);
    g.fillStyle = '#1f7a4a'; g.fillRect(30 + (this.zone - this.width / 2) * (W - 60), H / 2 - 18, this.width * (W - 60), 36);
    g.fillStyle = '#fff'; g.fillRect(30 + this.pos * (W - 60) - 3, H / 2 - 32, 6, 64);
    g.font = '18px "Share Tech Mono", monospace'; g.fillStyle = '#8aa0b8';
    g.fillText('calibration_core.qcf', 30, 40); g.fillText('PHASE EMITTER', W - 170, H - 24);
    this.info.innerHTML = `<span>Sync ${this.done} / ${this.hits}</span><span>${['', 'Phase aligning…', 'Almost there…'][this.done] || ''}</span>`;
    this.bar.style.width = (this.done / this.hits * 100) + '%';
  }
}
