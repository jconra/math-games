// WHAT THE LAB WORKS OUT BEFOREHAND, REMADE (README.md):
//   node labs/wormhole/tools/remake.mjs              everything: where the maker's models are solid, every room's light; then check
//   node labs/wormhole/tools/remake.mjs fab conf     only those rooms' light (a room helper, while working); then check
//   node labs/wormhole/tools/remake.mjs light        every room's light      ... solid   only where the models are solid
//   node labs/wormhole/tools/remake.mjs room         the conference room as one seat sees it, and whole (light/conf.room, conf-whole.room: made with the conf room's light too)
//   node labs/wormhole/tools/remake.mjs check        change nothing: does the light fit, are the sizes true, what does each room weigh
//   node labs/wormhole/tools/remake.mjs sizes        the same, and every thing's triangles and measured size, to copy into a part's `sizes`
// The light is worked out by the page itself in a headless Chrome (Playwright and the graphics card's settings from the folder PW,
// or pw in the home folder), served from here on a free port, one Chrome at a time through PW's shared lock.
import { spawnSync } from 'child_process'; import { createRequire } from 'module'; import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'fs'; import http from 'http'; import os from 'os'; import path from 'path'; import { fileURLToPath } from 'url';
import { LIGHTS } from '../light.js'; import { budgetOf } from '../things.js';
const ME = fileURLToPath(import.meta.url), LAB = path.resolve(path.dirname(ME), '..'), ROOT = path.resolve(LAB, '../..'), PW = process.env.PW || path.join(os.homedir(), 'pw'), args = process.argv.slice(2), what = args.length ? args : ['solid', 'light'];
const odd = what.filter((a) => !['solid', 'light', 'room', 'check', 'sizes', ...LIGHTS].includes(a)); if (odd.length) { console.error(`no room or job called ${odd.join(', ')}; there are: solid, light, room, check, sizes, ${LIGHTS.join(', ')}`); process.exit(2); }
const RAYS = +(process.env.RAYS || 40), VOXEL = +(process.env.VOXEL || 0.07), run = (cmd, a, env = {}) => spawnSync(cmd, a, { stdio: 'inherit', env: { ...process.env, ...env } }).status ?? 1;

if (!process.env.WH_LOCKED) {
  if (what.includes('solid')) {
    if (existsSync(process.env.MODELS || PW + '/space-math/tripo')) { console.log('where the models are solid (a minute and a half) ...'); const bad = run('nice', ['-n', '10', process.execPath, path.join(LAB, 'tools/solid.mjs')]); if (bad) process.exit(bad); } else console.log('models/solid.bake left as it is: the files the models came in are not on this machine');
  }
  const rest = what.filter((a) => a !== 'solid'); if (!rest.length) process.exit(0);
  const lock = PW + '/.chrome.lock', nice = ['nice', '-n', '10', process.execPath, ME, ...rest]; process.exit(existsSync(lock) ? run('flock', [lock, 'timeout', '900', ...nice], { WH_LOCKED: 1 }) : run(nice[0], nice.slice(1), { WH_LOCKED: 1 }));
}

const TYPES = { html: 'text/html', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', json: 'application/json', jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp', ico: 'image/x-icon', glb: 'model/gltf-binary' };
const server = http.createServer((q, r) => { let f = path.join(ROOT, decodeURIComponent(new URL(q.url, 'http://x').pathname)), b = null; if (f.endsWith(path.sep)) f += 'index.html'; if (f.startsWith(ROOT + path.sep)) try { b = readFileSync(f); } catch { /* not there */ } r.writeHead(b ? 200 : 404, { 'content-type': TYPES[f.split('.').pop()] || 'application/octet-stream', 'cache-control': 'no-store' }); r.end(b || ''); });
await new Promise((go) => server.listen(0, '127.0.0.1', go));
const need = createRequire(PW + '/x.js'), { chromium } = need('playwright'), browser = await chromium.launch(existsSync(PW + '/_gpu.cjs') ? need('./_gpu.cjs').launchOpts() : {}); let wrong = 0; const say = (s) => { wrong++; console.log('  WRONG  ' + s); };
async function open(query) {
  const p = await browser.newPage({ viewport: { width: 640, height: 360 } }), said = []; p.on('pageerror', (e) => said.push('page error: ' + e.message)); p.on('console', (m) => { if (['error', 'warning'].includes(m.type())) said.push(m.text()); });
  await p.goto(`http://127.0.0.1:${server.address().port}/labs/wormhole/?studio&hold&q=potato&when=before&${query}`); await p.waitForFunction(() => (window.__wh && window.__wh.ready) || document.getElementById('oops'), null, { timeout: 800000 });
  if (!await p.evaluate(() => !!window.__wh?.ready)) throw new Error('the page did not start: ' + said.join('; ')); return { p, said };
}
try {
  const rooms = what.includes('light') ? LIGHTS : what.filter((a) => LIGHTS.includes(a));
  if (rooms.length) {
    const t0 = Date.now(); console.log(`the light of ${rooms.length === LIGHTS.length ? 'every room (about a quarter of a minute)' : rooms.join(', ')} ...`); const { p } = await open(`bake=${rooms.join()}&rays=${RAYS}&voxel=${VOXEL}`); mkdirSync(LAB + '/light', { recursive: true });
    for (const id of rooms) { const b = Buffer.from(await p.evaluate((f) => window.__wh.bake(f), id), 'base64'); writeFileSync(`${LAB}/light/${id}.bake`, b); console.log(`  light/${id}.bake ${Math.round(b.length / 1024)} KB`); } await p.close(); console.log(`  in ${Math.round((Date.now() - t0) / 1000)} s`);
  }
  // (the conference room as seen from one seat: ../oneroom.js. Made from the page as anybody opens it, with the light just saved)
  if (rooms.includes('conf') || what.includes('room')) { const { p } = await open(''); for (const [f, whole] of [['conf.room', false], ['conf-whole.room', true]]) { const b = Buffer.from(await p.evaluate((w) => window.__wh.room(w), whole), 'base64'); writeFileSync(`${LAB}/light/${f}`, b); console.log(`  light/${f} ${Math.round(b.length / 1024)} KB`); } await p.close(); }
  // the check: the page opened as anybody opens it
  const { p, said } = await open(''), D = await p.evaluate(async () => {
    const L = await import('/pi-nebula/kit/layout.js'), W = window.__wh, B = new W.THREE.Box3(), rooms = [], sizes = {};
    for (const r of W.plan.rooms) if (r.things) {
      let n = 0;
      for (const pl of L.expand(r.things)) for (const part of L.builtPiece(pl.piece, pl.variant, r.coarse).parts) n += part.geo.index.count / 3;
      // (each kind once, as it stands when it is not turned: 'mug 40' is a mug)
      for (const t of r.things) { const kind = t.piece + ':' + (t.variant || '').split(' ')[0]; if (sizes[kind]) continue; let tris = 0; B.makeEmpty(); for (const part of L.builtPiece(t.piece, t.variant?.replace(/ -?[\d.]+$/, ''), true).parts) { tris += part.geo.index.count / 3; part.geo.computeBoundingBox(); B.union(part.geo.boundingBox); } sizes[kind] = [B.min.x, B.max.x, B.min.z, B.max.z, B.min.y, B.max.y].map((v) => +v.toFixed(3)).concat(tris); }
      rooms.push([r.id, r.things.length, Math.round(n), W.built.stats.perZone[r.id]]);
    }
    return { rooms, sizes, live: W.built.zones.filter((z) => z.bakedFrom === 'live').map((z) => z.id), problems: W.built.stats.problems };
  });
  // (is a lamp crossed, or a thing on a wall sunk into it: sunk.mjs, run in the page on the shapes as drawn)
  const F = await p.evaluate(async () => { const at = (f) => import(f), here = performance.getEntriesByType('resource').map((e) => e.name).find((n) => n.includes('/wormhole/stands.js')), [M, L, C, G, T] = await Promise.all([at('/labs/wormhole/tools/sunk.mjs'), at('/pi-nebula/kit/layout.js'), at('/pi-nebula/kit/catalog.js'), at('/pi-nebula/kit/grid.js'), at(here)]); return M.sunk({ rooms: window.__wh.plan.rooms, expand: L.expand, builtPiece: L.builtPiece, placeMatrix: G.placeMatrix, isHung: T.isHung, onWall: (q) => (C.PIECES[q.piece].at === 'wall' ? G.WALL_FACE : 0), grid: window.__wh.plan.grid }); });
  console.log(`${F.nLamps} ceiling lamps and ${F.nHung} things on the walls looked at: ${F.lamps.length + F.hung.length} sunk into something`); for (const s of [...F.lamps, ...F.hung]) say(s);
  const { sizeOf } = await import('../stands.js');
  console.log('what each room holds (things; their triangles; the most they may have; with its walls and floor):'); for (const [id, n, t, all] of D.rooms) { console.log(`  ${id.padEnd(8)} ${String(n).padStart(3)}  ${t.toLocaleString('en').padStart(7)}  ${budgetOf(id).toLocaleString('en').padStart(7)}  ${all.toLocaleString('en').padStart(7)}`); if (t > budgetOf(id)) say(`${id}: its things are over the ${budgetOf(id).toLocaleString('en')} triangles it may have`); }
  for (const [k, b] of Object.entries(D.sizes)) { const [piece, variant] = k.split(':'), f = sizeOf({ piece, variant }); if (f && f.some((v, i) => Math.abs(v - b[i]) > 0.0055)) say(`${k} is said to be [${f}] and is [${b.slice(0, 6)}] (x from, to, z from, to, y from, to)`); }
  if (what.includes('sizes')) for (const [k, b] of Object.entries(D.sizes)) console.log(`  ${k.padEnd(28)} [${b.slice(0, 6).map((v) => +v.toFixed(2)).join(', ')}]   ${b[6]} triangles`);
  if (D.live.length) say(`the saved light does not fit ${D.live.join(', ')}: remake those rooms`); for (const s of [...D.problems, ...new Set(said)]) if (!/the saved light no longer fits/.test(s)) say(s);
  const kb = readdirSync(LAB + '/light').reduce((n, f) => n + statSync(`${LAB}/light/${f}`).size, 0) / 1024; console.log(`the saved light is ${Math.round(kb)} KB in all; ${wrong ? wrong + ' wrong' : 'nothing wrong'}`);
} finally { await browser.close(); server.close(); }
process.exit(wrong ? 1 : 0);
