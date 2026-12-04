// Players, results and feedback, saved in the creator's Google Sheet (script: tools/backend/Code.gs).
// Paste the Web app link between the quotes. While it is empty, the game works without any of this.
const BACKEND_URL = 'https://script.google.com/macros/s/AKfycbxxv20ZdSY6Trfc531n9it79QiS3-VYcItli-7tQYEPc_p4iikTHd1tanHliYbpfdu1bw/exec';

const Online = (() => {
  const read = (k, d) => { try { return JSON.parse(localStorage.getItem('distoria.' + k)) || d; } catch (e) { return d; } };
  const write = (k, v) => { try { localStorage.setItem('distoria.' + k, JSON.stringify(v)); } catch (e) { /* storage unavailable */ } };
  const url = window.DISTORIA_BACKEND || BACKEND_URL;
  let me = read('player', null), run = read('run', {}), last = 0, saved = 0, seenResets = 0, sending = false;

  // Everything waits in a list until the Sheet has confirmed it, so nothing is lost when the page changes or the internet drops.
  function send(type, data) {
    if (!url || !me) return;
    write('outbox', [...read('outbox', []), { ...data, type, id: me.id, event: crypto.randomUUID() }].slice(-40));
    flush();
  }
  async function flush() {
    if (sending || !url) return;
    sending = true;
    for (let box = read('outbox', []), tries = 0; box.length && tries < 3; box = read('outbox', [])) {
      try {
        const r = await (await fetch(url, { method: 'POST', body: JSON.stringify(box[0]), keepalive: true })).json();
        if (r.busy) break;
        write('outbox', read('outbox', []).filter((x) => x.event !== box[0].event));
      } catch (e) { tries++; await new Promise((done) => setTimeout(done, 3000)); }
    }
    sending = false;
  }
  if (url) { addEventListener('load', flush); addEventListener('online', flush); }

  function join(name, email) {
    if (!me || me.name !== name) me = { id: crypto.randomUUID() }; // someone else is playing on this computer
    Object.assign(me, { name, email });
    write('player', me);
    send('player', { name, email });
  }

  // ----- play time of the current checkpoint (pauses and cutscenes don't count) -----
  function tick(level) {
    const now = performance.now(), dt = (now - last) / 1000, r = run[level.n] = run[level.n] || { t: 0, resets: 0 };
    last = now;
    if (dt < 1) r.t += dt;
    if (level.resets > seenResets) r.resets += level.resets - seenResets;
    seenResets = level.resets;
    if (now - saved > 4000) { saved = now; write('run', run); }
  }
  const restart = (n) => { delete run[n]; write('run', run); };
  const skipped = (n) => { run[n] = { t: 0, resets: 0, skip: true }; write('run', run); }; // started in the middle: no result

  function finish(level) {
    const n = level.n, r = run[n], done = Progress.get(), flags = Progress.flags();
    restart(n);
    if (!r || r.skip) return;
    const found = Object.keys(flags).filter((k) => k.startsWith(`log:${n}-`)).length;
    const achievements = [
      ['First steps', n === 1], ['Halfway home', n === 3], ['Full size again', done.length === 5],
      ['Sharp eyes', found >= level.world.fragments.length], ['Untouched', r.resets === 0], ['Friend of Qubit', !!flags.qubitSaved],
    ].filter((a) => a[1]).map((a) => a[0]);
    send('result', { n, time: Math.round(r.t), achievements });
  }

  return {
    on: !!url, join, tick, restart, skipped, finish,
    get me() { return me; },
    feedback: (d) => send('feedback', d),
    stats: async () => (await fetch(url)).json(),
    clear() { run = {}; write('run', run); },
  };
})();
