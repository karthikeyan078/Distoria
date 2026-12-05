// Renders a video: films every shot in the real game (Chrome, on the graphics card), then builds one MP4 per language.
//   node tools/trailer/render.js                  the trailer (edit.js)        -> Promo/Distoria_Trailer_EN.mp4 and _TA.mp4
//   node tools/trailer/render.js --edit gameplay  the gameplay video (gameplay.js) -> Promo/Distoria_Gameplay_EN.mp4 and _TA.mp4
//   --preview      3 frames per shot only, into tools/trailer/out/preview (quick check)
//   --only cp4     just these jobs (film, cp1 ... cp5, menu, encode)
const http = require('http'), fs = require('fs'), path = require('path'), { spawn } = require('child_process');
const ROOT = path.resolve(__dirname, '..', '..'), OUT = path.join(__dirname, 'out'), PORT = 8767;
const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const args = process.argv.slice(2), PREVIEW = args.includes('--preview');
const only = args.includes('--only') ? args[args.indexOf('--only') + 1].split(',') : null;
const EDIT = args.includes('--edit') ? args[args.indexOf('--edit') + 1] : 'edit';
global.window = {}; require(path.join(__dirname, EDIT + '.js'));
const T = window.TRAILER, FRAMES = path.join(OUT, 'frames-' + EDIT);
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.mp3': 'audio/mpeg', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.glb': 'model/gltf-binary' };

let waiting = null;
http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x'), q = url.searchParams;
  const body = () => new Promise((r) => { const c = []; req.on('data', (d) => c.push(d)); req.on('end', () => r(Buffer.concat(c))); });
  const ok = () => { res.writeHead(200); res.end('ok'); };
  if (req.method === 'POST') return body().then((b) => {
    if (url.pathname === '/frame') {
      const dir = q.has('preview') ? path.join(OUT, 'preview') : path.join(FRAMES, q.get('shot'));
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, q.has('preview') ? `${q.get('shot')}_${q.get('n')}.jpg` : String(q.get('n')).padStart(5, '0') + '.jpg'), b);
    } else if (url.pathname === '/out') {
      const f = path.join(ROOT, 'Promo', `Distoria_${T.output || 'Trailer'}_${q.get('lang').toUpperCase()}.mp4`);
      fs.writeFileSync(f, b); console.log('WROTE', f, (b.length / 1048576).toFixed(1) + ' MB');
    } else if (url.pathname === '/log') console.log(b.toString());
    else if (url.pathname === '/done' && waiting) { waiting(b.toString()); waiting = null; }
    ok();
  });
  let p = decodeURIComponent(url.pathname);
  if (p.startsWith('/frames/')) p = path.join(FRAMES, p.slice(8));
  else p = path.join(ROOT, p === '/' ? 'index.html' : p);
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  let data = fs.readFileSync(p);
  if (p.endsWith('index.html') && q.has('trailer')) data = data.toString().replace('</body>', `<script src="tools/trailer/${EDIT}.js"></script>` + '<script src="tools/trailer/shots.js"></script></body>');
  res.writeHead(200, { 'content-type': TYPES[path.extname(p)] || 'application/octet-stream', 'cache-control': 'no-store' });
  res.end(data);
}).listen(PORT, run);

function job(page) {
  return new Promise((resolve) => {
    const prof = path.join(OUT, 'chrome-' + Date.now());
    const ch = spawn(CHROME, ['--headless=new', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--no-first-run', '--window-size=2560,1440', '--force-device-scale-factor=1',
      '--autoplay-policy=no-user-gesture-required', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--user-data-dir=' + prof, `http://localhost:${PORT}/${page}`], { stdio: 'ignore' });
    const stop = (msg) => { ch.kill(); setTimeout(() => fs.rmSync(prof, { recursive: true, force: true }), 1500); resolve(msg); };
    const timer = setTimeout(() => stop('ERROR timeout: ' + page), 40 * 60 * 1000);
    waiting = (msg) => { clearTimeout(timer); stop(msg); };
  });
}

async function run() {
  fs.mkdirSync(OUT, { recursive: true });
  if (PREVIEW) fs.rmSync(path.join(OUT, 'preview'), { recursive: true, force: true });
  const p = PREVIEW ? '&preview=1' : '';
  // one Chrome run per game page that the edit uses
  const used = new Set(T.shots.map((s) => (s.film ? 'film' : s.job)));
  const jobs = [];
  if (used.has('film')) jobs.push(['film', `index.html?cp=1&task=1&trailer=film${p}`]);
  for (const n of [1, 2, 3, 4, 5]) if (used.has('cp' + n)) jobs.push(['cp' + n, `index.html?cp=${n}&trailer=cp${n}${p}`]);
  if (used.has('menu')) jobs.push(['menu', `index.html?trailer=menu${p}`]);
  if (!PREVIEW) jobs.push(['encode', `tools/trailer/encode.html?lang=en&edit=${EDIT}`], ['encode', `tools/trailer/encode.html?lang=ta&edit=${EDIT}`]);
  for (const [name, page] of jobs) {
    if (only && !only.includes(name)) continue;
    const t = Date.now();
    console.log(`--- ${name}: ${page}`);
    const msg = await job(page);
    console.log(`--- ${msg} (${((Date.now() - t) / 1000).toFixed(0)} s)`);
    if (msg.startsWith('ERROR')) { process.exitCode = 1; break; }
  }
  process.exit();
}
