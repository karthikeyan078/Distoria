// Settings menu (title screen and pause menu). Every choice is remembered in this browser.
const Settings = (() => {
  const ROWS = [
    ['voice', 'Voice', 'Story, characters and instructions are spoken', true],
    ['speakSteps', 'Read instructions aloud', 'Says each new step once', true],
    ['card', 'Instruction card', 'The “Do this now” box', true],
    ['brief', 'Task cutscenes', 'Explains each new task', true],
    ['intro', 'Checkpoint openings', 'The story scene when a checkpoint starts', true],
    ['marker', 'Always show the way', 'Keeps the amber marker on', false],
    ['sound', 'Music and sound effects', 'Everything except the voice', true],
  ];
  const $ = (id) => document.getElementById(id);
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem('distoria.settings') || '{}') || {}; } catch (e) { /* storage unavailable */ }

  // The voice keeps its own switch, because V changes it too.
  const get = (k) => (k === 'voice' ? Voice.on : saved[k] ?? ROWS.find((r) => r[0] === k)[3]);

  function toggle(k) {
    if (k === 'voice') Voice.toggle();
    else {
      saved[k] = !get(k);
      try { localStorage.setItem('distoria.settings', JSON.stringify(saved)); } catch (e) { /* storage unavailable */ }
    }
    if (k === 'sound') Sound.setMuted(!get('sound'));
    render();
    if (api.onChange) api.onChange(k);
  }

  function render() {
    for (const [k] of ROWS) {
      const b = $('set-' + k);
      b.setAttribute('aria-checked', get(k));
      b.querySelector('.set-state').textContent = get(k) ? 'ON' : 'OFF';
    }
    $('set-speakSteps').disabled = !Voice.on; // nothing to read aloud with
  }

  const close = () => $('settings').classList.add('hidden');
  const open = () => { render(); $('settings').classList.remove('hidden'); };

  for (const [k, name, info] of ROWS) {
    const b = document.createElement('button');
    b.id = 'set-' + k; b.className = 'set-row';
    b.setAttribute('role', 'switch');
    b.innerHTML = `<span>${name}<small>${info}</small></span><span class="set-state"></span>`;
    b.onclick = () => toggle(k);
    $('settings-list').appendChild(b);
  }
  $('btn-settings-close').onclick = close;
  $('btn-settings').onclick = $('btn-settings-pause').onclick = open;
  addEventListener('keydown', (e) => { if (e.code === 'Escape') close(); });
  Sound.setMuted(!get('sound'));

  const api = { get, toggle, render, open, close, onChange: null };
  return api;
})();
