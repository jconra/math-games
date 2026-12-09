// THE HEADLESS BAKE: one land of the Erosion Lab baked into a land file (labs/erosion/landfile.js) without a person at
// the page. It serves this repository itself on a port, opens the lab in headless Chrome on the graphics card, runs the
// start with the seed asked for, and writes the file.
//   NODE_PATH=<folder holding playwright> node labs/erosion/tools/bake.cjs <start> <seed> [out folder] [--port 8990] [--res 1024] [--patch '{json}']
//   e.g.  node labs/erosion/tools/bake.cjs island-cliffs 7 labs/ecosystem-rt/lands
// The file is named <start>-seed<seed>.land, and the same file gzipped beside it, <start>-seed<seed>.land.gz (about 5 MB
// instead of 13; landfile.js readLand reads either). On this desktop launch it through the shared lock, with the GPU options:
//   flock ~/pw/.chrome.lock timeout 590 nice -n 10 env NODE_PATH=~/pw/node_modules GPU_OPTS=~/pw/_gpu.cjs node labs/erosion/tools/bake.cjs ...
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const args = process.argv.slice(2), flag = (k, d) => { const i = args.indexOf(k); if (i < 0) return d; const v = args[i + 1]; args.splice(i, 2); return v; };
const port = +flag('--port', 8990), res = +flag('--res', 1024), patch = JSON.parse(flag('--patch', '{}'));
const [start = 'island-cliffs', seed = '7', outDir = 'labs/ecosystem-rt/lands'] = args;
const root = path.resolve(__dirname, '../../..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.bin': 'application/octet-stream', '.glb': 'model/gltf-binary', '.webp': 'image/webp' };
const server = http.createServer((req, res2) => {
  let p = path.join(root, decodeURIComponent(req.url.split('?')[0]));
  if (!p.startsWith(root)) { res2.writeHead(403); res2.end(); return; }
  if (fs.existsSync(p) && fs.statSync(p).isDirectory()) p = path.join(p, 'index.html');
  fs.readFile(p, (e, d) => {
    if (e) { res2.writeHead(404); res2.end(); return; }
    res2.writeHead(200, { 'Content-Type': TYPES[path.extname(p)] || 'application/octet-stream' }); res2.end(d);
  });
});
(async () => {
  await new Promise((ok) => server.listen(port, '127.0.0.1', ok));
  const opts = process.env.GPU_OPTS ? require(process.env.GPU_OPTS).launchOpts() : {};
  const browser = await chromium.launch(opts);
  const page = await browser.newPage({ viewport: { width: 800, height: 600 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  try {
    const t0 = Date.now();
    await page.goto(`http://127.0.0.1:${port}/labs/erosion/?start=${encodeURIComponent(start)}&res=${res}`);
    await page.waitForFunction(() => window.ERO, null, { timeout: 60000 });
    await page.waitForFunction(() => !window.ERO.PL.running, null, { timeout: 600000 });
    // (the start again with the seed asked for, and any changes laid over)
    await page.evaluate(([id, s, p]) => window.ERO.runWith(id, Object.assign({}, p, { shapes: Object.assign({}, p.shapes || {}, { seed: s }) })), [start, +seed, patch]);
    const r = await page.evaluate(() => window.ERO.bake());
    fs.mkdirSync(path.resolve(root, outDir), { recursive: true });
    const out = path.resolve(root, outDir, r.name);
    const bytes = Buffer.from(r.b64, 'base64'), gz = require('zlib').gzipSync(bytes, { level: 9 });
    fs.writeFileSync(out, bytes); fs.writeFileSync(out + '.gz', gz);
    console.log('BAKED ' + out + ' ' + r.bytes + ' bytes in ' + ((Date.now() - t0) / 1000).toFixed(1) + ' s');
    console.log('PACKED ' + out + '.gz ' + gz.length + ' bytes');
    console.log('COUNTS ' + JSON.stringify(r.counts));
    if (errors.length) console.log('PAGE ERRORS ' + errors.slice(0, 5).join(' | '));
  } catch (e) { console.log('FAILED ' + e.message + (errors.length ? ' | page: ' + errors.slice(0, 5).join(' | ') : '')); process.exitCode = 1; }
  await browser.close(); server.close();
})();
