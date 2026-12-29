// EVERYONE'S PICTURES, REMADE (src/pictures.js says what each file is):      node mathozoic-island/tools/portraits.mjs [sam mara ...]
// to be done when rules.js `who` (who may be picked, the heads, the hairs, the skins) or cast.js, or the crew kit itself, has changed; tests/who.test.mjs says so when it was not.
// The game's own page makes the people as it always does, in the room and the light they sit in, and each is photographed from in front: once on black and once on white, so
// that what is hair and what is not is known to a part of a dot. Their hair, brows and beard are black in it; what these give back of the light is photographed by itself (matte: the same
// with grey ones, the black picture taken away), and pictures.js lays the colour on. A headless Chrome through PW's shared lock, served from here, as labs/wormhole/tools/remake.mjs.
import { spawnSync } from 'child_process'; import { createRequire } from 'module'; import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs'; import http from 'http'; import os from 'os'; import path from 'path'; import { fileURLToPath } from 'url';
import { RULES } from '../src/rules.js'; import { CAST } from '../src/cast.js';
const ME = fileURLToPath(import.meta.url), GAME = path.resolve(path.dirname(ME), '..'), ROOT = path.resolve(GAME, '..'), PW = process.env.PW || path.join(os.homedir(), 'pw'), OUT = GAME + '/assets/who';
// what the pictures were made from, kept beside them
export const madeOf = () => { const R = RULES.who; return { pick: R.pick, heads: R.heads, hairs: R.hairs, tones: R.tones, cast: Object.fromEntries(R.pick.map((id) => { const { suit, head, hair, colours } = CAST[id]; return [id, { suit, head, hair, colours }]; })) }; };
if (process.argv[1] === ME) {
  const only = process.argv.slice(2); for (const id of only) if (!RULES.who.pick.includes(id)) { console.error('nobody to be picked is called ' + id); process.exit(2); }
  if (!process.env.WHO_LOCKED) { const lock = PW + '/.chrome.lock', a = ['-n', '10', process.execPath, ME, ...only], has = existsSync(lock); process.exit(spawnSync(has ? 'flock' : 'nice', has ? [lock, 'timeout', '230', 'nice', ...a] : a, { stdio: 'inherit', env: { ...process.env, WHO_LOCKED: '1' } }).status ?? 1); }
  const TYPES = { html: 'text/html', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', json: 'application/json', jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp', glb: 'model/gltf-binary' };
  // (the page without the game behind it: only the room and its people)
  const server = http.createServer((q, r) => { const at = decodeURIComponent(new URL(q.url, 'http://x').pathname); let f = path.join(ROOT, at), b = null; if (f.endsWith(path.sep)) f += 'index.html'; if (at === '/mathozoic-island/src/main.js') b = Buffer.from(''); else if (f.startsWith(ROOT + path.sep)) try { b = readFileSync(f); } catch { /* not there */ } r.writeHead(b ? 200 : 404, { 'content-type': TYPES[f.split('.').pop()] || 'application/octet-stream', 'cache-control': 'no-store' }); r.end(b || ''); });
  await new Promise((go) => server.listen(0, '127.0.0.1', go));
  const need = createRequire(PW + '/x.js'), { chromium } = need('playwright'), browser = await chromium.launch(existsSync(PW + '/_gpu.cjs') ? need('./_gpu.cjs').launchOpts() : {}); let bad = 0;
  try {
    const p = await browser.newPage({ viewport: { width: 1240, height: 1240 } }), t0 = Date.now(); p.on('pageerror', (e) => { bad++; console.log('  WRONG  ' + e.message); });
    await p.goto(`http://127.0.0.1:${server.address().port}/mathozoic-island/?new&place=0&math=1`); await p.waitForFunction(() => window.__start?.took.everyone || document.getElementById('oops'), null, { timeout: 90000 });
    await p.evaluate(async () => {
      const THREE = await import('three'), url = (n) => performance.getEntriesByType('resource').map((e) => e.name).find((u) => u.includes(n)), [K, C, P, L, S, O, M, PL] = await Promise.all([import('/pi-nebula/kit/crew.js'), import(url('/src/cast.js')), import(url('/src/people.js')), import(url('/src/light.js')), import('/pi-nebula/src/player.js'), import(url('/wormhole/onpeople.js')), import(url('/src/pictures.js')), import(url('/wormhole/places.js'))]);
      const T = __start.table, { renderer, scene, room } = __start, cam = new THREE.PerspectiveCamera(16.5, 1, 0.1, 30), N = 1200, grab = document.createElement('canvas'); grab.width = grab.height = N; const g = grab.getContext('2d', { willReadFrequently: true }), at = room.group.matrixWorld, heading = room.group.rotation.y, y = room.group.position.y;
      const seats = PL.SEATS.map((s) => ({ at: new THREE.Vector3(...s.at).applyMatrix4(at), heading: s.heading + heading })), one = document.createElement('canvas'), CELL = one.width = one.height = M.CELL, h = one.getContext('2d');
      const shoot = (white) => { scene.background = new THREE.Color(white ? 0xffffff : 0x000000); room.lamps(0.9); room.within(renderer, () => renderer.render(scene, cam)); g.clearRect(0, 0, N, N); g.drawImage(renderer.domElement, 0, 0, N, N); return g.getImageData(0, 0, N, N); };
      async function person(id, look) { const c = await K.makeCrew(T.lib, C.recipeOf(id, look)), s = P.settle(c, id, 0, { seats, floor: y, at: (q) => new THREE.Vector3(...q).applyMatrix4(at), heading: (q) => q + heading }); S.shine(c, room.env); L.makeShade(c, O.labLit); c.shade.set({ share: 0.9, dark: 0 }, { env: 3, secs: 0 }); scene.add(c.root); if (renderer.compileAsync) await renderer.compileAsync(c.root, cam, scene); return s; }
      // (from in front and a little to the side, their eyes on you)
      function stand(s) {
        const a = s.heading + 0.3, H = s.head; cam.position.set(H.x + Math.sin(a) * 1.55, H.y + 0.03, H.z + Math.cos(a) * 1.55); s.look?.copy(cam.position); s.c.setEyes?.('open', { now: true }); for (let i = 0; i < 30; i++) s.step(0.05, { look: cam.position, do: null });
        const hd = new THREE.Vector3(); s.c.root.traverse((o) => { if (o.isBone && o.name === 'Head') o.getWorldPosition(hd); }); const mid = hd.lengthSq() ? hd.y + 0.02 : H.y; cam.position.y = mid + 0.04; cam.lookAt(hd.lengthSq() ? hd.x : H.x, mid, hd.lengthSq() ? hd.z : H.z); cam.updateMatrixWorld();
      }
      const bare = (f) => { const hid = [room.group, T.group, __start.beam.group].filter((o) => o && o.visible), others = hid.map((o) => { o.visible = false; return o; }), was = scene.background; const r = f(); scene.background = was; for (const o of others) o.visible = true; return r; };
      const lay = (B, into, x, row) => { g.putImageData(B, 0, 0); h.clearRect(0, 0, CELL, CELL); h.imageSmoothingQuality = 'high'; h.drawImage(grab, 0, 0, CELL, CELL); into.drawImage(one, x * CELL, row * CELL); };
      function draw(s, into, x, row) {
        const [B, W] = bare(() => [shoot(false), shoot(true)]), b = B.data, w = W.data; for (let i = 0; i < b.length; i += 4) { const al = Math.max(0, Math.min(1, 1 - ((w[i] - b[i]) + (w[i + 1] - b[i + 1]) + (w[i + 2] - b[i + 2])) / 765)); for (let j = 0; j < 3; j++) b[i + j] = al > 0.004 ? Math.min(255, b[i + j] / al) : 0; b[i + 3] = Math.round(al * 255); } lay(B, into, x, row);
      }
      // (what grey hair adds to the black, then what grey brows and a grey beard add to that: `face`, how the kit colours them, is black for the first and the hair's own grey for the second)
      const GREY = 0.2, lin = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
      function light(s, colours, into, x) {
        const face = []; s.c.root.traverse((o) => { if (o.isMesh) for (const m of [].concat(o.material)) if (m.userData.crew?.crFaceHairLook) face.push(m.userData.crew.crFaceHairLook.value); }); const kept = face.map((v) => v.clone()), of = (hair, f) => { s.c.setColours({ ...colours, hair, brows: true }); for (const v of face) v.set(f[0], f[1], f[2], v.w); return shoot(false).data; };
        const grey = '#' + new THREE.Color().setRGB(GREY, GREY, GREY).getHexString(), [K0, H, F] = bare(() => [of('#000000', [0, 0, 1e-4]), of(grey, [0, 0, 1e-4]), of(grey, [1, 2, 3])]); face.forEach((v, i) => v.copy(kept[i]));
        const matte = (B, A) => { const I = new ImageData(N, N), d = I.data, p = [0, 0, 0], q = [0, 0, 0]; for (let i = 0; i < d.length; i += 4) { for (let j = 0; j < 3; j++) { p[j] = lin(B[i + j]); q[j] = lin(A[i + j]); } M.before(p); M.before(q); d[i + 3] = 255; for (let j = 0; j < 3; j++) { const m = (p[j] - q[j]) / GREY / M.MATTE; d[i + j] = m > 0.0004 ? Math.min(255, 255 * Math.sqrt(m)) : 0; } } return I; };
        lay(matte(H, K0), into, x, M.HAIR); lay(matte(F, H), into, x, M.BROWS);
      }
      const drop = (s) => { s.c.root.removeFromParent(); s.c.dispose(); }, sheet = (w, n) => { const c = document.createElement('canvas'); c.width = w * CELL; c.height = n * CELL; return c; }, out = async (c, q) => { const b = await new Promise((go) => c.toBlob(go, 'image/webp', q)), a = new Uint8Array(await b.arrayBuffer()); let s = ''; for (let i = 0; i < a.length; i += 32768) s += String.fromCharCode(...a.subarray(i, i + 32768)); return btoa(s); };
      window.__who = {
        async all(ids) { const c = sheet(ids.length, 1), x = c.getContext('2d'); for (const [i, id] of ids.entries()) { const s = await person(id, {}); stand(s); draw(s, x, i, 0); drop(s); } return out(c, 0.9); },
        async one(id, head, hairs, tones) { const c = sheet(hairs.length, M.BROWS + 1), x = c.getContext('2d'); for (const [i, hair] of hairs.entries()) { const s = await person(id, { head, hair }), own = { ...s.c.recipe.colours }, black = { hair: '#000000', brows: true }; stand(s); s.c.setColours(black); draw(s, x, i, 0); for (const [k, t] of M.ROWS.entries()) { s.c.setColours({ ...black, skin: tones[t] }); draw(s, x, i, 1 + k); } light(s, { ...own, skin: tones[M.ROWS[1]] }, x, i); drop(s); } return out(c, 0.86); },
      };
    });
    mkdirSync(OUT, { recursive: true }); const R = RULES.who; let sum = 0; const save = (f, s) => { const b = Buffer.from(s, 'base64'); sum += b.length; writeFileSync(`${OUT}/${f}.webp`, b); console.log(`  assets/who/${f}.webp ${Math.round(b.length / 1024)} KB`); };
    save('all', await p.evaluate((ids) => __who.all(ids), R.pick)); for (const id of R.pick) if (!only.length || only.includes(id)) for (const head of R.heads[CAST[id].body]) save(id + '_' + head, await p.evaluate((a) => __who.one(...a), [id, head, R.hairs[CAST[id].body], R.tones]));
    if (!only.length) writeFileSync(OUT + '/who.json', JSON.stringify(madeOf()) + '\n'); console.log(`${Math.round(sum / 1024)} KB in ${Math.round((Date.now() - t0) / 1000)} s${bad ? '; something went wrong' : ''}`);
  } catch (e) { bad++; console.log(String(e.stack || e)); } finally { await browser.close(); server.close(); }
  process.exit(bad ? 1 : 0);
}
