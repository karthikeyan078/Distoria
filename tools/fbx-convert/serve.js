// Local server for the FBX → compact JSON converter. Serves the converter page, the user's FBX files, and accepts results.
const http = require('http'), fs = require('fs'), path = require('path');
const assetDir = path.resolve(process.argv[2]);
const outDir = path.resolve(process.argv[3]);
const here = __dirname;
http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname === '/') { res.writeHead(200, { 'content-type': 'text/html' }); return res.end(fs.readFileSync(path.join(here, 'convert.html'))); }
  if (url.pathname.startsWith('/fbx/')) {
    const f = path.resolve(assetDir, decodeURIComponent(url.pathname.slice(5)));
    if (!f.startsWith(assetDir) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'content-type': 'application/octet-stream' });
    return fs.createReadStream(f).pipe(res);
  }
  if (url.pathname === '/list') {
    const list = (d) => fs.readdirSync(path.join(assetDir, d)).filter((n) => n.toLowerCase().endsWith('.fbx')).map((n) => d + '/' + n);
    res.writeHead(200, { 'content-type': 'application/json' });
    return res.end(JSON.stringify({ mesh: list('Mesh'), anims: list('Animation') }));
  }
  if (req.method === 'POST' && url.pathname === '/out') {
    const chunks = []; req.on('data', (c) => chunks.push(c)); req.on('end', () => {
      fs.writeFileSync(path.join(outDir, url.searchParams.get('name')), Buffer.concat(chunks));
      res.end('ok');
    });
    return;
  }
  if (req.method === 'POST' && url.pathname === '/log') {
    let b = ''; req.on('data', (c) => b += c); req.on('end', () => { console.log(b); res.end('ok'); });
    return;
  }
  res.writeHead(404); res.end();
}).listen(8766, () => console.log('converter on 8766'));
