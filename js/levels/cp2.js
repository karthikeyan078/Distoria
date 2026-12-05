// Checkpoint 2 — Stop the Phase Emitter  (stealth + learning that energy is mass)
// T1 Build a protective shield · T2 Adjust the frequency · T3 Witness the malfunction · T4 Stabilise the PE
const PE_CENTER = new V3(36, DESK_Y, -38);
// Closed puzzle: the coils' own mass is enough. Siphon coil 2 and coil 3 (1u each), pour 1u into coil 1.
const COIL_TARGETS = [1.5, 0.5, 1.0];
const COIL_START = [1.0, 1.0, 1.5];
const COIL_SNAP = 0.1; // a coil this close to its note clicks into tune and locks

function setPEColor(world, color, intensity = 1.4) {
  world.peMat.color.set(color);
  world.peMat.emissive.set(color);
  world.peLight.color.set(color);
  world.peBase = intensity;
}

// The emitter's three coil rings become grippable: their mass sets their pitch.
// tuning=false (Checkpoint 5): plain coils at normal size, no target notes.
function makeCoils(level, tuning = true) {
  const W = level.world;
  W.peRingsFixed = true;
  return W.peRings.map((r, i) => {
    r.position.y = 79.5 + i * 2.2; // packed lower than the idle hover so coil 3 isn't out of view
    const it = level.grip.add(r, {
      // reach 32: coil 3 sits high above Liyan's chest. aimRadius: aiming into the ring's hole still targets it
      name: `Coil ${i + 1}`, mass: 2, min: 0.25, max: 2.5, collide: false, reach: 32, rate: 0.5, aimRadius: 3,
      pivot: r.position.clone(), scale: tuning ? COIL_START[i] : 1,
      onChange: (c) => { c.spec = `${Math.round(440 / c.s)} Hz` + (tuning ? ` → need ${Math.round(440 / COIL_TARGETS[i])} Hz` : ''); },
    });
    it.i = i; it.dead = false;
    it.onChange(it);
    return it;
  });
}

const CP2_LOGS = [
  { pos: [0, 76.8, -40], text: 'Log 6. Qubit hasn’t been the same since the test. She stares at the emitter like it owes her something.' },
  { pos: [-68, 84.2, 19], text: 'Log 7. Coils tuned by mass, not voltage. Heavier coil, lower note. Elegant. Terrifying.' },
  { pos: [20, 76.6, 35], text: 'Log 8. If it overloads: kill the singer first. The highest note is the one tearing it apart.' },
  { pos: [-20, 76.6, 30], text: 'Log 9. Margin note: the lens shard is the control key. Whoever holds it steers the field.' },
  { pos: [66, 77.9, 0], text: 'Log 10. Scan target logged as “Subject: L.” I told myself it was a placeholder.' },
];

class Checkpoint2 extends BaseLevel {
  static World = OfficeWorld;
  static worldOpts() { return {}; }
  static screenCfg() { return SCREEN_CFG.cp1; }

  constructor(game) {
    super(game, {
      n: 2, time: null, capacity: 5, start: new V3(-46, DESK_Y, -32), facing: 0, camYaw: Math.PI, introYaw: 2.6, logs: CP2_LOGS,
      intro: ['The calibration file is safe, but the Phase Emitter felt the shard. The whole desk is breathing.', 'And Peter’s cat has wandered onto the desk. To a cat, Liyan now looks a lot like a mouse.'],
    });
    const W = this.world, S = this.scene, G = this.grip;
    G.enabled = true; G.hotLimit = 8;
    this.f = { suit: false, tuned: false, malfunction: false, escaped: false, readNotes: false, killed: 0, stable: false, catSaved: false };
    W.setPower(true);
    this.screen.setState('pe');
    this.lockT = 0;

    // --- Suit pieces: all the wrong size ---
    this.pieces = [
      { id: 'cap', label: 'Pen cap', need: 'small', it: gripProp(this, { name: 'Pen cap', shape: 'cyl', size: [1.8, 3, 1.8], pos: [-47, DESK_Y, 2], model: Props.penCap(), mass: 1, collide: false, min: 0.3, max: 1.5 }) },
      { id: 'note', label: 'Sticky note', need: 'big', it: gripProp(this, { name: 'Sticky note', size: [2.2, 0.12, 2.2], pos: [-59, 80.2, 20], model: Props.stickyNote(), mass: 1, collide: false, min: 0.5, max: 2.5 }) },
      { id: 'clip', label: 'Paper clip', need: 'big', it: gripProp(this, { name: 'Paper clip', size: [0.5, 0.2, 1.6], pos: [10, 75.8, 32], model: new Model().put(Props.paperclip(), [0, 0, 0], 0, 0.5), mass: 1, collide: false, min: 0.5, max: 2.5 }) },
    ];
    // Qubit's food bowl: the paper clip sits in it
    W.ghost(() => W.addCyl(10, DESK_Y, 32, 4.5, 0.8, W.M.dark, { rTop: 5 }));
    W.place(Props.catBowl().shade(14, 14, [0, 0.04, 0]), [10, DESK_Y, 32]);
    for (const p of this.pieces) {
      this.addInteract({
        prompt: () => (this.fits(p) ? `Take the ${p.label.toLowerCase()}` : `${p.label}: wrong size for a suit (${p.need === 'small' ? 'shrink it' : 'grow it'})`),
        r: 3.6, pos: () => this.grip.center(p.it), when: () => !this.hasItem(p.id) && !this.f.suit && p.it.mesh.visible,
        action: () => { if (this.fits(p)) this.takePiece(p); else this.say('size' + p.id, p.need === 'small' ? 'Too big to wear. Siphon it down to helmet size.' : 'Too small to be any use. Pour mass into it.', 'LIYAN'); },
      });
    }
    const bench = new V3(62, 77, -5);
    this.addInteract({ prompt: 'Assemble the protective suit', r: 6, pos: bench, when: () => !this.f.suit && this.pieces.every((p) => this.hasItem(p.id)), action: () => this.craftSuit() });
    this.addInteract({ prompt: 'Read Peter’s notepad', r: 6, pos: bench, when: () => this.f.malfunction && !this.f.stable, action: () => this.readNotepad() });

    // --- Emitter: field, coils, ground, arcs ---
    this.field = new ElectricField(S, this.fx, { center: PE_CENTER, radius: 13, rate: 9 });
    this.hazards.push(this.field);
    this.coils = makeCoils(this);
    this.lamp = G.add(W.lampBase, { name: 'Lamp base (metal)', mass: 6, immovable: true, grounded: true, collider: W.lampBase.userData.collider });
    this.arcs = new ArcStorm(this.fx, { source: new V3(36, 89, -38), center: new V3(36, DESK_Y, -30), radius: 26, damage: 30 });
    this.hazards.push(this.arcs);
    this.addCell(new V3(12, 75.9, -40));
    this.addCell(new V3(-25, 75.9, -32));
    this.addCell(new V3(48, 75.9, -24));
    // spare mass lying around: books of sticky notes, paper balls
    gripProp(this, { name: 'Eraser', size: [4, 2.2, 3], pos: [-30, DESK_Y, -26], model: new Model().put(Props.eraser(), [0, 0, 0], 0, 0.8), mass: 2, collide: false });
    gripProp(this, { name: 'Paper ball', shape: 'ball', size: [4, 4, 4], pos: [30, DESK_Y, 30], model: Props.paperBall(4, 2), mass: 1, collide: false });
    gripProp(this, { name: 'Paper ball', shape: 'ball', size: [4, 4, 4], pos: [-20, DESK_Y, 12], model: Props.paperBall(4, 6), mass: 1, collide: false });
    gripProp(this, { name: 'Binder clip', size: [3, 2.4, 2], pos: [20, DESK_Y, -20], model: Props.binderClip(), mass: 2, collide: false });

    // --- Qubit ---
    this.cat = new Cat(S, W, { path: [new V3(-38, DESK_Y, 31), new V3(10, DESK_Y, 31), new V3(46, DESK_Y, 18), new V3(46, DESK_Y, -10), new V3(8, DESK_Y, 12)] });
    this.enemies.push(this.cat);
    W.settle(this);
  }

  fits(p) { return p.need === 'small' ? p.it.s <= 0.6 : p.it.s >= 1.8; }

  takePiece(p) {
    p.it.mesh.visible = false;
    this.grip.remove(p.it);
    this.addItem(p.id, p.label);
    if (this.pieces.every((x) => this.hasItem(x.id))) this.say('allpieces', 'That’s everything. Assemble it at Peter’s notebook.');
  }

  craftSuit() {
    this.pieces.forEach((p) => this.removeItem(p.id));
    this.f.suit = true;
    this.giveSuit(true);
    this.grip.hotLimit = 20;
    Sound.craft();
    this.ui.flash('#00e5ff', 0.35, 80);
    this.later(0.15, () => this.ui.flash('#00e5ff', 0, 500));
    this.setCheckpoint(new V3(58, DESK_Y, 12), Math.PI, 'suit assembled');
    this.say('suit', 'Pen-cap helmet, paper-clip armour, sticky-note cape. The suit soaks up the field, but drains while you’re inside it.');
    this.screen.pe = { freq: 0, status: 'TUNE COILS TO THE TARGET CHORD', alert: false, coils: this.coils.map((c, i) => ({ s: c.s, target: COIL_TARGETS[i], ok: false })) };
  }

  malfunction() {
    this.f.tuned = true;
    this.f.malfunction = true;
    this.say('locked', 'Chord locked… wait. It’s rejecting it. OVERLOAD! Get away from the emitter!');
    Sound.thunder(); Sound.alarm();
    this.screen.setState('static');
    this.world.setPower(false);
    setPEColor(this.world, 0xff2a4a, 2);
    this.field.setColor(0xff2a4a);
    this.arcs.active = true;
    this.later(1.6, () => { this.screen.setState('off'); Sound.thunder(); });
    for (let i = 0; i < 12; i++) this.later(i * 0.25, () => this.fx.burst(new V3(-64 + (Math.random() - 0.5) * 18, 80 + Math.random() * 35, 14.5), 16, 0xffd27a, 10, 0.5));
    // coils now carry charge: draining them produces hot units
    const order = [...this.coils].sort((a, b) => a.s - b.s); // highest pitch (lightest) first
    this.killOrder = order.map((c) => c.i);
    this.coils.forEach((c) => {
      c.locked = false; c.energy = true; c.charge = 2.4;
      c.onSiphon = (amt) => this.drainCoil(c, amt);
      c.spec = `${Math.round(440 / c.s)} Hz`;
    });
    // Qubit gets trapped by arcs on the monitor stand
    this.trapCat();
    this.later(12, () => { this.f.escaped = true; });
  }

  trapCat() {
    const cat = this.cat;
    cat.state = 'trapped';
    // an open part of the desk, with the cage big enough for the whole cat
    const at = new V3(-12, DESK_Y, 30); // the open strip along the front of the desk, where she patrols
    cat.pos.copy(at); cat.heading = Math.PI / 2; cat.lastPos = null;
    this.trap = new ElectricField(this.scene, this.fx, { center: at, radius: 26, height: 40, rate: 16, color: 0xff2a4a });
    this.hazards.push(this.trap);
    this.trapCharge = 2.5;
    this.trapIt = this.grip.add(this.trap.mesh, { name: 'Arc cage around Qubit', energy: true, collide: false, onSiphon: (amt) => this.drainTrap(amt) });
    this.later(1.5, () => { Sound.meow(); this.say('trap', 'Qubit is trapped in the arcs! Siphon the cage to free her… if you want to risk it.'); });
    this.later(35, () => { if (!this.f.catSaved && this.cat.active) { this.trap.setActive(false); this.grip.remove(this.trapIt); this.cat.flee(new V3(-75, 0, 60)); } });
  }

  drainTrap(amt) {
    this.trapCharge -= amt;
    if (this.trapCharge <= 0 && this.trap.active) {
      this.trap.setActive(false);
      this.grip.remove(this.trapIt);
      this.f.catSaved = true;
      Progress.setFlag('qubitSaved', true);
      this.cat.state = 'friendly';
      Sound.meow();
      this.say('saved', 'She’s free! …and she’s purring at you. Now ground those hot units, fast. The lamp base is metal.');
      this.later(4, () => this.cat.flee(new V3(-75, 0, 60)));
    }
    return amt;
  }

  killCoil(c) {
    c.dead = true;
    this.grip.remove(c); // a dead coil must not steal the crosshair from the live ones
    c.obj.material = new THREE.MeshStandardMaterial({ color: 0x2a2a2a, metalness: 0.6, roughness: 0.6 });
    this.f.killed++;
  }

  saveData() { return { killed: this.f.killed, notes: this.f.readNotes }; }

  skipTo(task, save) {
    this.pieces.forEach((p) => { p.it.mesh.visible = false; this.grip.remove(p.it); });
    this.craftSuit();
    if (task < 3) return;
    this.coils.forEach((c, i) => this.grip.setScale(c, COIL_TARGETS[i]));
    this.malfunction();
    if (task < 4) return;
    this.f.escaped = true;
    this.f.readNotes = !!save.notes;
    const killed = Math.min(save.killed || 0, 2);
    for (let n = 0; n < killed; n++) this.killCoil(this.coils[this.killOrder[n]]);
  }

  drainCoil(c, amt) {
    if (c.dead || !this.f.malfunction) return 0;
    const next = this.killOrder[this.f.killed];
    if (c.i !== next) {
      if (!this.wrongT || this.wrongT < performance.now()) {
        this.wrongT = performance.now() + 1500;
        this.hurt(15, 'zap'); // a shock, but drained coils stay drained
        this.ui.toast(`Wrong coil! Drain Coil ${next + 1} next.`);
        this.say('wrongcoil', 'Wrong order. The notepad said kill the singer first: listen to which coil is highest.');
      }
      return 0;
    }
    c.charge -= amt;
    if (c.charge <= 0) {
      this.killCoil(c);
      Sound.unlock();
      this.ui.toast(`Coil ${c.i + 1} offline (${this.f.killed}/3). Ground your hot units!`);
      if (this.f.killed >= 3) this.later(1, () => this.stabilise());
    }
    return amt;
  }

  readNotepad() {
    this.f.readNotes = true;
    this.openNote('Peter’s notepad · torn, coffee-stained', 'IF THE PE OVERLOADS:<br><br>Drain the coils one at a time.<br><b>Kill the singer first</b> — the highest note is the one tearing it apart. Then the next highest.<br><br>Their charge burns. Dump it into something <b>grounded</b>, fast.<br><br>DON’T touch the core!!', '#f3f1ea',
      'Notepad: drain the coils from the HIGHEST pitch to the lowest. Their charge = hot units; dump them into something grounded (the metal lamp base).');
  }

  stabilise() {
    if (this.f.stable) return;
    this.f.stable = true;
    this.arcs.active = false; this.arcs.clear();
    this.field.setActive(false);
    setPEColor(this.world, 0x2a2a3a, 0.2);
    Sound.success();
    this.say('stable', 'It’s dark. Stable. Look… that’s your reflection in the glass.');
    this.say('stable2', 'Tiny, wearing a pen cap. And still standing. The PC is fried, though. We’ll have to fix it from the inside.');
    this.later(8, () => this.win(null, 'The Phase Emitter is dark and stable. Liyan learned that energy is just mass he can grab. Next: Checkpoint 3, Inside the PC.'));
  }

  // HUD list of all three coils: pitch now, pitch needed, what to do (stays up, all green, once tuned)
  renderCoilPanel(all) {
    const el = this.coilPanel || (this.coilPanel = document.getElementById('coil-panel'));
    if (!el) return;
    const rows = this.coils.map((c, i) => {
      const now = Math.round(440 / c.s), need = Math.round(440 / COIL_TARGETS[i]);
      const act = c.locked ? 'IN TUNE ✓' : COIL_TARGETS[i] > c.s ? 'POUR ▲ (left mouse)' : 'SIPHON ▼ (right mouse)';
      return `<div class="cp-row${c.locked ? ' ok' : ''}"><span>Coil ${i + 1}</span><b>${now} → ${need} Hz</b><span class="cp-act">${act}</span></div>`;
    }).join('');
    const html = Pad.text(`<div class="cp-head">${all ? 'CHORD TUNED' : 'TUNE THE COILS'}</div>${rows}`);
    if (html !== this.coilHtml) { el.innerHTML = html; this.coilHtml = html; }
    el.classList.toggle('done', all);
    el.classList.toggle('hidden', this.mode !== 'play');
  }

  // T4: the same panel lists the drain order and says when to ground the hot units
  renderDrainPanel() {
    const el = this.coilPanel || (this.coilPanel = document.getElementById('coil-panel'));
    if (!el) return;
    const hot = this.grip.hot > 0.1, done = this.f.killed >= 3;
    const rows = this.killOrder.map((ci, n) => {
      const c = this.coils[ci];
      const act = c.dead ? 'DRAINED ✓' : n !== this.f.killed ? 'WAIT' : hot && c.charge >= 2.4 ? 'NEXT' : 'DRAIN (hold right mouse)';
      return `<div class="cp-row${c.dead ? ' ok' : ''}"><span>Coil ${ci + 1}</span><span class="cp-act">${act}</span></div>`;
    }).join('');
    const ground = hot ? '<div class="cp-row"><span>Lamp base</span><span class="cp-act">POUR HOT UNITS (hold left mouse)</span></div>' : '';
    const html = Pad.text(`<div class="cp-head">${done ? 'COILS DRAINED' : 'DRAIN THE COILS'}</div>${rows}${ground}`);
    if (html !== this.coilHtml) { el.innerHTML = html; this.coilHtml = html; }
    el.classList.toggle('done', done && !hot);
    el.classList.toggle('hidden', this.mode !== 'play');
  }

  stageKey() {
    const f = this.f;
    if (!f.suit) return 'suit';
    if (!f.tuned) return 'tune';
    if (!f.escaped && !f.killed) return 'escape';
    if (!f.readNotes && !f.killed) return 'notes'; // already draining: don't send the player back to the notepad
    return f.stable ? 'done' : 'coils';
  }

  tick(dt) {
    const f = this.f;
    if (f.suit && !f.tuned && this.screen.pe.coils) {
      let all = true;
      this.coils.forEach((c, i) => {
        // click into tune: snap to the exact note and hold it there (free lock, no charge used)
        if (!c.locked && Math.abs(c.s - COIL_TARGETS[i]) < COIL_SNAP) {
          this.grip.setScale(c, COIL_TARGETS[i]);
          c.locked = true;
          Sound.unlock();
          this.fx.burst(this.grip.center(c), 24, 0x5fd38a, 6, 0.5);
          this.ui.toast(`Coil ${i + 1} in tune`, 1400);
        }
        const ok = c.locked;
        Object.assign(this.screen.pe.coils[i], { s: c.s, ok });
        if (!ok) all = false;
      });
      this.renderCoilPanel(all);
      if (all && !this.lockT) this.say('chordclose', 'That’s the chord! Hold it…');
      this.lockT = all ? this.lockT + dt : 0;
      if (this.lockT > 1.5) this.malfunction();
    }
    if (this.screen.pe.coils && f.malfunction) this.screen.pe.coils.forEach((pc, i) => { pc.dead = this.coils[i].dead; pc.target = 0; });
    if (!f.suit && this.hDist(PE_CENTER) < 20 && this.onDesk()) this.say('needsuit', 'Stop! That field will fry you without protection.');
    if (f.malfunction && (f.escaped || f.readNotes || f.killed)) this.renderDrainPanel();
    if (f.malfunction && !f.stable) this.world.peBase = 1.6 + Math.random() * 1.2;
    if (this.grip.hot > 0.1) this.say('hothint', 'Those orange units are burning! Pour them into the metal lamp base before they discharge.');
  }

  briefLook(n) { return n === 3 ? new V3(36, 84, -38) : null; }

  guideKey() {
    if (this.stage === 'suit') { const p = this.pieces.find((x) => !this.hasItem(x.id)); return p ? p.id : 'suit'; }
    return this.stage === 'coils' && this.grip.hot > 0.5 ? 'ground' : this.stage;
  }

  markerTarget() {
    const st = this.stage;
    const up = (v, h = 2.5) => v.clone().add(new V3(0, h, 0));
    if (st === 'suit') {
      const next = this.pieces.find((p) => !this.hasItem(p.id));
      return next ? up(this.grip.center(next.it)) : new V3(62, 80, -5);
    }
    if (st === 'tune') return new V3(36, 90, -38);
    if (st === 'escape') return new V3(62, 80, 6);
    if (st === 'notes') return new V3(62, 80, -5);
    if (st === 'coils') {
      if (this.grip.hot > 0.5) return new V3(62, 79, -30);
      const c = this.coils[this.killOrder[this.f.killed]];
      return c ? up(c.obj.position, 4) : null;
    }
    return null;
  }

  taskDefs() {
    const f = this.f, has = (id) => this.hasItem(id) || f.suit;
    return [
      { title: 'T1 · Build a Protective Shield', subs: [['Pen cap: shrink it to helmet size', has('cap')], ['Sticky note: grow it into a cape', has('note')], ['Paper clip in the cat’s bowl: grow it into armour', has('clip')], ['Assemble the suit at Peter’s notebook', f.suit]] },
      { title: 'T2 · Adjust the Frequency', subs: [['Tune the three coils to the chord on the monitor', f.tuned]] },
      { title: 'T3 · Witness the Malfunction', subs: [['Survive the overload', f.escaped], ['(Optional) Free Qubit from the arc cage', f.catSaved || f.escaped]] },
      { title: 'T4 · Stabilise the PE', subs: [['Read Peter’s notepad', f.readNotes], [`Drain the coils, highest pitch first (${f.killed}/3)`, f.stable], ['Ground the hot units in the lamp base', f.stable]] },
    ];
  }
}
