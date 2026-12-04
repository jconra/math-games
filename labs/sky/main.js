// THE SKY LAB (a shared tool, not part of either game): skies like the game's maker's photos (sunset clouds with
// glowing orange undersides, a sunrise mackerel sky with the sun bursting through, midday heaped clouds, a stormy deck),
// the light that goes with them on a small piece of land, and the sky baked to a skybox. The sky itself is sky.js (one
// module, for the Erosion Lab to take later); this page is its controls, a test land (scene.js), and the bake.
// Fly: WASD (Space up, C down, Shift faster), drag to look, wheel forward and back; on a phone one finger looks, two
// pinch and slide. A phone starts with a cheaper sky (the clouds worked out at a quarter of the screen, fewer steps,
// no rays).
import { makeSky, sunPath, timeForHeight, NOON_HEIGHT, skyView, LAYERS } from './sky.js';
import { makeScene, camera, groundAt } from './scene.js';
import { makeMenus } from './windows.js';
import { LAB_DEFAULTS, PRESETS, settingsFor, merge } from './presets.js';
import { zip } from './zip.js';

const Q = new URLSearchParams(location.search);
const phone = matchMedia('(pointer: coarse)').matches && Math.min(innerWidth, innerHeight) < 820;
const canvas = document.getElementById('c');
const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, preserveDrawingBuffer: !!navigator.webdriver, powerPreference: 'high-performance' });
if (!gl) throw new Error('This browser has no WebGL2, which the Sky Lab needs.');

// ---- settings: a sky to start with (?sky=), a phone cheaper ----
let skyId = Q.get('sky') || 'stormy';
let S = settingsFor(skyId);
if (phone) { S.quality = 'phone'; S.rays.on = false; }
if (Q.get('quality')) S.quality = Q.get('quality');
const sky = makeSky(gl, { quality: S.quality });
const scene = makeScene(gl, { shadowSize: S.quality === 'phone' ? 1024 : 2048, lite: S.quality === 'phone' });

// (the sun's height and direction are read and set through its time of day and its path's turn)
const VIRTUAL = {
  'sun.height': { get: () => sunPath(S.sun.time, S.sun.turn).el, set: (v) => { S.sun.time = timeForHeight(Math.min(v, NOON_HEIGHT - 0.01), S.sun.time > 12); } },
  'sun.dir': { get: () => sunPath(S.sun.time, S.sun.turn).az, set: (v) => { S.sun.turn = v - sunPath(S.sun.time).az; } },
};
const get = (k) => VIRTUAL[k] ? VIRTUAL[k].get() : k.split('.').reduce((o, p) => o[p], S);
const set = (k, v) => { if (VIRTUAL[k]) return VIRTUAL[k].set(v); const ps = k.split('.'), last = ps.pop(); ps.reduce((o, p) => o[p], S)[last] = v; };

// ---- the windows' controls: [key, label, min, max, step, explanation, format] ----
const pct = (v) => Math.round(v * 100) + '%', km = (v) => (+v).toFixed(1) + ' km', deg = (v) => Math.round(v) + '°', x2 = (v) => (+v).toFixed(2), ms = (v) => Math.round(v) + ' m/s';
const clock = (t) => { const h = Math.floor(t), m = Math.floor((t - h) * 60); return h + ':' + String(m).padStart(2, '0'); };
const compass = (v) => { const n = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW']; return Math.round(v) + '° ' + n[Math.round(((v % 360) + 360) % 360 / 45) % 8]; };
const layer = (id, extra) => [
  [id + '.cover', 'Covers', 0, 1, 0.01, 'How much of the sky it covers.', pct],
  [id + '.density', 'Thickness', 0.1, 2.5, 0.01, 'How thick (dense) the cloud is: thin lets the light through, thick is dark inside.', x2],
  [id + '.height', 'Height', 0.3, id === 'cirrus' ? 13 : 8, 0.1, 'How high above the ground its base is.', km],
  ...(id === 'cirrus' ? [] : [[id + '.depth', 'Deep', 0.1, id === 'alto' ? 1.5 : 5, 0.05, 'How deep the layer is, base to top.', km]]),
  [id + '.size', 'Cloud size', id === 'alto' ? 0.2 : 0.5, id === 'storm' ? 12 : id === 'cirrus' ? 12 : 4, 0.05, 'How big each cloud is.', km],
  [id + '.wind', 'Wind', 0, 60, 0.5, 'How fast the wind carries it (with "Clouds move" on).', ms],
  [id + '.dir', 'Drift toward', 0, 360, 1, 'The way the wind carries it.', compass],
  ...(id === 'cirrus' ? [] : [[id + '.gap', 'Clear past', 0, 150, 1, 'The layer ends this far off toward the sun (0: it goes on to the horizon), so a low sun shines in under it and lights the land and the clouds\' undersides.', (v) => v ? Math.round(v) + ' km' : 'no end']]),
  [id + '.seed', 'Seed', 'seed', null, null, 'A different seed: other clouds, the same kind.'],
  ...extra,
];
const WIN = {
  sun: { label: 'Sun and time', items: [
    ['sun.time', 'Time of day', 4.5, 21.5, 0.01, 'Moves the sun through the day: up in the north-east, high in the south at noon, down in the north-west (turned round by its direction).', clock],
    ['sun.height', 'Sun height', -8, NOON_HEIGHT - 0.1, 0.1, 'How high the sun stands (moves the time along its path).', (v) => (+v).toFixed(1) + '°'],
    ['sun.dir', 'Sun direction', 0, 360, 0.5, 'Where the sun stands round the compass (turns the day\'s whole path).', compass],
    ['sun.size', 'Sun size', 0.5, 4, 0.05, 'How big the sun\'s disc is.', x2],
    ['sun.glow', 'Sun glow', 0, 3, 0.01, 'How much the sun glows round its disc, as a camera sees it.', x2],
    ['play.on', 'Clouds move', 'toggle', null, null, 'The wind carries the clouds along.'],
    ['play.speed', 'Speed', 1, 120, 1, 'How much faster than life the clouds move.', (v) => '×' + Math.round(v)],
  ] },
  air: { label: 'Air', items: [
    ['air.haze', 'Haze', 0.1, 5, 0.01, 'Dust and haze in the air: a paler horizon, a bigger glow round the sun, warmer sunsets, the far land fading sooner.', x2],
    ['air.blue', 'Blue', 0.3, 2, 0.01, 'How blue the clear sky is (how much the air scatters blue).', x2],
    ['air.ozone', 'Twilight violet', 0, 3, 0.01, 'The high air\'s ozone, which turns the sky overhead blue-violet at sunrise and sunset.', x2],
    ['air.ground', 'Ground height', 0, 4, 0.05, 'How high above the sea the land is (higher: thinner air, a deeper blue).', km],
  ] },
  cirrus: { label: 'High wisps (cirrus)', on: 'cirrus.on', items: layer('cirrus', [['cirrus.streak', 'Streaks', 0, 1, 0.01, 'From soft patches to long streaks along the wind.', pct]]) },
  alto: { label: 'Small puffs (altocumulus)', on: 'alto.on', items: layer('alto', [
    ['alto.rows', 'Rows', 0, 1, 0.01, 'How much the puffs line up in rows (a mackerel sky).', pct],
    ['alto.patches', 'Patches', 0, 1, 0.01, 'How much the puffs gather in patches with clear sky between.', pct]]) },
  cumulus: { label: 'Heaped clouds (cumulus)', on: 'cumulus.on', items: layer('cumulus', [['cumulus.towers', 'Towers', 0, 1, 0.01, 'How much some clouds heap up taller than the rest.', pct]]) },
  storm: { label: 'Storm deck', on: 'storm.on', items: layer('storm', [
    ['storm.lumps', 'Lumpy underside', 0, 1, 0.01, 'How lumpy the deck\'s underside is.', pct]]) },
  rays: { label: 'Sun rays', on: 'rays.on', items: [
    ['rays.strength', 'Strength', 0, 3, 0.01, 'How bright the rays are.', x2],
    ['rays.length', 'Length', 0.2, 1, 0.01, 'How far the rays reach from the sun across the picture.', pct],
  ] },
  land: { label: 'Land and light', items: [
    ['land.on', 'Test land', 'toggle', null, null, 'The small piece of land, lit by the sky.'],
    ['land.haze', 'Haze on the land', 0, 4, 0.01, 'How quickly the far land fades into the haze (on top of the air\'s haze).', x2],
    ['land.cloudShadows', 'Cloud shadows', 'toggle', null, null, 'The clouds\' shadows on the land.'],
  ] },
  look: { label: 'Look', items: [
    ['look.exposure', 'Brightness', -3, 3, 0.05, 'Brighter or darker (the picture already follows the light part of the way, as a camera does).', (v) => (v > 0 ? '+' : '') + (+v).toFixed(2)],
    ['look.vivid', 'Vividness', 0, 2, 0.01, 'How strong the colours are.', x2],
    ['look.contrast', 'Contrast', 0, 1, 0.01, 'Deeper darks and brighter lights.', pct],
    ['look.balance', 'Colour balance', -1, 1, 0.01, 'As a camera\'s: cooler takes out some of a low sun\'s orange, warmer adds to it.', (v) => (v > 0 ? 'warmer ' : v < 0 ? 'cooler ' : '') + Math.abs(+v).toFixed(2)],
    ['quality', 'Quality', ['phone', 'normal', 'high'], null, null, 'Phone: the clouds worked out at a quarter of the screen, fewer steps. Normal: at half. High: full size, more steps.'],
  ] },
};
const MENU = [
  { id: 'skies', label: 'Skies', title: 'Ready-made skies, and these settings as text' }, { id: 'sun', label: 'Sun', title: 'The sun and the time of day' },
  { id: 'air', label: 'Air', title: 'The air: haze, blue, twilight violet' }, { id: 'cirrus', label: 'Wisps', title: 'High wisps (cirrus)' },
  { id: 'alto', label: 'Puffs', title: 'Small puffs (altocumulus)' }, { id: 'cumulus', label: 'Heaped', title: 'Heaped clouds (cumulus)' },
  { id: 'storm', label: 'Storm', title: 'The storm deck' }, { id: 'rays', label: 'Rays', title: 'Sun rays' },
  { id: 'land', label: 'Land', title: 'The test land and the light it gets' }, { id: 'look', label: 'Look', title: 'Brightness, colour, quality' },
  { id: 'bake', label: 'Bake', title: 'Bake the sky to a skybox' }, { id: 'times', label: 'Times', title: 'How long a frame takes' },
];
const menus = makeMenus({ items: MENU, title: 'Sky Lab', onOpen: (id, on) => { if (on) refresh(id); }, top: () => document.querySelector('.sl-top').getBoundingClientRect().bottom });

// ---- building a window's controls ----
const refreshers = {};
function el(tag, cls, txt) { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
function control(it) {
  const [k, label, a, b, step, tip, fmt] = it;
  const row = el('div', 'cw-slider'); row.title = tip || '';
  row.append(el('span', 'kl-label', label));
  if (Array.isArray(a)) {
    const box = el('div', 'cw-row');
    const chips = a.map((v) => { const c = el('button', 'chip', String(v)); c.onclick = () => { set(k, v); changed(k); sync(); }; box.append(c); return [v, c]; });
    const sync = () => chips.forEach(([v, c]) => c.classList.toggle('on', get(k) === v));
    sync(); row.append(box); return [row, sync];
  }
  if (a === 'seed') {
    const v = el('span', 'kl-val'), prev = el('button', 'chip', '−'), next = el('button', 'chip', '+'), dice = el('button', 'chip', 'New seed');
    const sync = () => { v.textContent = String(get(k) || 0); };
    prev.onclick = () => { set(k, (get(k) || 0) - 1); changed(k); sync(); }; next.onclick = () => { set(k, (get(k) || 0) + 1); changed(k); sync(); };
    dice.onclick = () => { set(k, Math.floor(Math.random() * 999)); changed(k); sync(); };
    sync(); row.append(prev, v, next, dice); return [row, sync];
  }
  if (a === 'toggle') {
    const c = el('button', 'chip'); const sync = () => { c.textContent = get(k) ? 'On' : 'Off'; c.classList.toggle('on', !!get(k)); };
    c.onclick = () => { set(k, !get(k)); changed(k); sync(); }; sync(); row.append(c); return [row, sync];
  }
  const r = el('input'); r.type = 'range'; r.min = a; r.max = b; r.step = step; r.setAttribute('aria-label', label);
  const v = el('span', 'kl-val');
  const show = () => { v.textContent = fmt ? fmt(get(k)) : String(get(k)); };
  r.oninput = () => { set(k, +r.value); show(); changed(k); };
  const sync = () => { r.value = get(k); show(); };
  sync(); row.append(r, v); return [row, sync];
}
function build(id) {
  const body = menus.body(id); if (body.dataset.built) return; body.dataset.built = '1';
  if (id === 'skies') return buildSkies(body);
  if (id === 'bake') return buildBake(body);
  if (id === 'times') return buildTimes(body);
  const w = WIN[id], fns = [];
  const sec = el('div', 'cw-sec');
  if (w.on) {
    const row = el('div', 'cw-row'), c = el('button', 'chip');
    const s = () => { c.textContent = get(w.on) ? 'On' : 'Off'; c.classList.toggle('on', !!get(w.on)); };
    c.onclick = () => { set(w.on, !get(w.on)); changed(w.on); s(); }; s(); row.append(c);
    sec.append(row); fns.push(s);
    if (id === 'rays') {
      // (what the rays cost: frames drawn straight through with them and without, waiting for the graphics card)
      const t = el('div', 'cw-sum'); t.id = 'raycost'; t.textContent = 'Cost: …';
      const again = el('button', 'chip sub', 'Time it again'); again.onclick = () => timeRays();
      sec.append(t, again); setTimeout(timeRays, 60);
    }
  }
  for (const it of w.items) { const [row, s] = control(it); sec.append(row); fns.push(s); }
  body.append(sec);
  if (id === 'land') buildLight(body, fns);
  refreshers[id] = () => fns.forEach((f) => f());
}
function refresh(id) { build(id); if (refreshers[id]) refreshers[id](); }
function refreshAll() { for (const id in refreshers) refreshers[id](); syncTop(); }
function changed(k) {
  if (k === 'quality') { sky.setQuality(S.quality); }
  if (k && k.startsWith('sun.')) { for (const id of ['sun']) if (refreshers[id]) refreshers[id](); syncTop(); }
  if (k !== 'play.on' && k !== 'play.speed') skyId = skyId && PRESETS.some((p) => p.id === skyId) ? skyId + '*' : skyId;
  if (menus.isOpen('skies')) refresh('skies');
}
function buildSkies(body) {
  const sec = el('div', 'cw-sec'); sec.append(el('div', 'cw-h', 'Ready-made skies'));
  const row = el('div', 'cw-row');
  const chips = PRESETS.map((p) => { const c = el('button', 'chip', p.name); c.title = p.note; c.onclick = () => useSky(p.id, true); row.append(c); return [p.id, c]; });
  sec.append(row);
  const note = el('div', 'cw-note'); sec.append(note);
  const again = el('button', 'chip sub', 'Its view again'); again.onclick = () => { const p = PRESETS.find((q) => skyId.startsWith(q.id)); if (p) setView(p.view); };
  sec.append(again);
  const sync = () => { chips.forEach(([id, c]) => c.classList.toggle('on', id === skyId)); const p = PRESETS.find((q) => skyId.startsWith(q.id)); note.textContent = p ? (skyId.endsWith('*') ? 'Changed from: ' : '') + p.note : 'Your own settings.'; };
  const sec2 = el('div', 'cw-sec'); sec2.append(el('div', 'cw-h', 'These settings (copy to keep; paste and press Use)'));
  const ta = el('textarea'); ta.spellcheck = false; ta.rows = 6;
  const use = el('button', 'chip', 'Use'), cp = el('button', 'chip', 'Copy');
  use.onclick = () => { try { const v = JSON.parse(ta.value); S = merge(JSON.parse(JSON.stringify(LAB_DEFAULTS)), v); skyId = ''; sky.setQuality(S.quality); sky.resetHistory(); refreshAll(); sync(); } catch (e) { ta.value = 'Could not read that: ' + e.message; } };
  cp.onclick = () => { ta.value = JSON.stringify(S); ta.select(); try { navigator.clipboard.writeText(ta.value); } catch (_) { /* selected for a manual copy */ } };
  const r2 = el('div', 'cw-row'); r2.append(cp, use); sec2.append(ta, r2);
  body.append(sec, sec2);
  refreshers.skies = () => { sync(); if (document.activeElement !== ta) ta.value = JSON.stringify(S); };
}
function useSky(id, withView) {
  const keep = { quality: S.quality, play: { ...S.play }, land: S.land.on };
  S = settingsFor(id); skyId = id; S.quality = keep.quality; S.play = keep.play; S.land.on = keep.land;
  if (phone && keep.quality === 'phone') S.rays.on = false;
  if (withView) { const p = PRESETS.find((q) => q.id === id); if (p) setView(p.view); }
  sky.resetHistory(); refreshAll();
}
// the light as numbers, with a swatch each (linear colour shown as on screen, scaled so the brightest is white)
function buildLight(body, fns) {
  const sec = el('div', 'cw-sec'); sec.append(el('div', 'cw-h', 'The light the land gets from this sky'));
  const box = el('div', 'sw-row'); sec.append(box);
  const ta = el('textarea'); ta.rows = 4; ta.spellcheck = false; ta.readOnly = true;
  const cp = el('button', 'chip', 'Copy the light as text'); cp.onclick = () => { ta.select(); try { navigator.clipboard.writeText(ta.value); } catch (_) { /* selected */ } };
  sec.append(el('div', 'cw-note', 'Linear colours: the sun as it reaches the ground (under the clouds, and clear of them), the sky\'s fill on a surface facing up, the haze colour; and the sun\'s direction (x east, y up, z south). A scene with its own lights can use these.'), cp, ta);
  body.append(sec);
  const sw = (name, c, k) => { const s = el('div', 'sw'), i = el('i'); const m = Math.max(...c, 1e-6) * k; i.style.background = 'rgb(' + c.map((v) => Math.round(255 * Math.pow(Math.min(1, v / m), 1 / 2.2))).join(',') + ')'; s.append(i, el('span', null, name + ' ' + c.map((v) => v.toFixed(3)).join(' '))); return s; };
  const sync = () => {
    const L = sky.light();
    box.replaceChildren(sw('Sun', L.sun, 1), sw('Fill', L.fill, 1), sw('Haze', L.fog, 1), sw('Sun, clear', L.sunClear, 1));
    ta.value = JSON.stringify(L);
  };
  fns.push(sync); lightSync = sync;
}
let lightSync = null;

// ---- baking ----
let bakeSize = 1024, bakeW = 4096;
function buildBake(body) {
  const sec = el('div', 'cw-sec');
  sec.append(el('div', 'cw-note', 'The sky as it is now (without the land and the rays) worked out in every direction, finer than on screen, and saved as pictures for a game to show as a fixed sky almost for free. A cube: six square faces in a .zip, named px nx py ny pz nz as THREE.CubeTextureLoader takes them, with light.json (the light to match). One picture: equirectangular, twice as wide as tall, as three.js and most tools take it (in three.js give it generateMipmaps = false and minFilter = LinearFilter: on some graphics cards its mipmaps fail and the sky shows black).'));
  const r1 = el('div', 'cw-slider'); r1.append(el('span', 'kl-label', 'Cube face'));
  const b1 = el('div', 'cw-row'); const c1 = [256, 512, 1024, 2048].map((v) => { const c = el('button', 'chip', v + ''); c.onclick = () => { bakeSize = v; s1(); }; b1.append(c); return [v, c]; }); r1.append(b1);
  const s1 = () => c1.forEach(([v, c]) => c.classList.toggle('on', v === bakeSize));
  const r2 = el('div', 'cw-slider'); r2.append(el('span', 'kl-label', 'Picture width'));
  const b2 = el('div', 'cw-row'); const c2 = [1024, 2048, 4096].map((v) => { const c = el('button', 'chip', v + ''); c.onclick = () => { bakeW = v; s2(); }; b2.append(c); return [v, c]; }); r2.append(b2);
  const s2 = () => c2.forEach(([v, c]) => c.classList.toggle('on', v === bakeW));
  const go1 = el('button', 'chip', 'Bake the cube (.zip)'), go2 = el('button', 'chip', 'Bake one picture (.png)');
  const note = el('div', 'cw-note'), prev = el('img', 'bake-prev'); prev.alt = 'The last baked sky'; prev.hidden = true;
  go1.onclick = async () => { note.textContent = 'Baking…'; await new Promise((r) => setTimeout(r, 30)); const t0 = performance.now(); const z = await bakeCubeZip(bakeSize); note.textContent = 'Baked 6 × ' + bakeSize + ' in ' + ((performance.now() - t0) / 1000).toFixed(1) + ' s (' + (z.size / 1e6).toFixed(1) + ' MB).'; download(z, 'sky-cube-' + bakeSize + '.zip'); prev.src = lastStrip; prev.hidden = false; };
  go2.onclick = async () => { note.textContent = 'Baking…'; await new Promise((r) => setTimeout(r, 30)); const t0 = performance.now(); const b = await bakeEqPng(bakeW); note.textContent = 'Baked ' + bakeW + ' × ' + bakeW / 2 + ' in ' + ((performance.now() - t0) / 1000).toFixed(1) + ' s (' + (b.size / 1e6).toFixed(1) + ' MB).'; download(b, 'sky-' + bakeW + 'x' + bakeW / 2 + '.png'); prev.src = URL.createObjectURL(b); prev.hidden = false; };
  const r3 = el('div', 'cw-row'); r3.append(go1, go2);
  sec.append(r1, r2, r3, note, prev); body.append(sec);
  refreshers.bake = () => { s1(); s2(); };
}
function toCanvas(img) { const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; c.getContext('2d').putImageData(img, 0, 0); return c; }
const pngOf = (c) => new Promise((r) => c.toBlob(r, 'image/png'));
let lastStrip = '';
async function bakeCubeZip(size) {
  const faces = sky.bakeCube(size), files = [];
  const strip = document.createElement('canvas'); strip.width = 6 * 128; strip.height = 128; const sc = strip.getContext('2d');
  for (let i = 0; i < 6; i++) { const c = toCanvas(faces[i].image); sc.drawImage(c, i * 128, 0, 128, 128); files.push({ name: faces[i].name + '.png', data: new Uint8Array(await (await pngOf(c)).arrayBuffer()) }); }
  lastStrip = strip.toDataURL('image/png');
  files.push({ name: 'light.json', data: new TextEncoder().encode(JSON.stringify({ settings: S, light: sky.light() }, null, 1)) });
  return new Blob([zip(files)], { type: 'application/zip' });
}
async function bakeEqPng(w) { return pngOf(toCanvas(sky.bakeEquirect(w))); }
function download(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000); }

// ---- times ----
function buildTimes(body) {
  const sec = el('div', 'cw-sec');
  const tbl = el('div', 'cw-sum'); tbl.id = 'times'; tbl.textContent = 'A frame: …';
  const go = el('button', 'chip', 'Time each part');
  const res = el('div', 'cw-sum'); res.hidden = true;
  go.onclick = () => { go.textContent = 'Timing…'; setTimeout(() => { const b = bench(30); res.hidden = false; res.innerHTML = benchHtml(b); go.textContent = 'Time each part'; }, 30); };
  sec.append(tbl, go, res, el('div', 'cw-note', '"Time each part" draws 30 frames straight through with everything, then without the rays, without the clouds, without the land, waiting for the graphics card each time; each part\'s cost is the difference.'));
  body.append(sec);
}
function benchHtml(b) {
  const f = (v) => v.toFixed(2) + ' ms';
  return '<div>Everything: <b>' + f(b.all) + '</b> (' + Math.round(1000 / b.all) + ' a second)</div><div>Clouds: <b>' + f(b.clouds) + '</b></div><div>Sun rays: <b>' + f(b.rays) + '</b></div><div>Land: <b>' + f(b.land) + '</b></div><div>The rest (air, wisps, light, tone): <b>' + f(b.rest) + '</b></div><div>' + b.w + ' × ' + b.h + ', quality ' + S.quality + '</div>';
}

// ---- the camera: fly ----
const cam = { pos: [0, 60, 500], yaw: 0, pitch: 0.05, fov: 60 };
function setView(v) { cam.pos = v.pos.slice(); cam.pos[1] = Math.max(cam.pos[1], groundAt(cam.pos[0], cam.pos[2]) + 3); cam.yaw = v.yaw * Math.PI / 180; cam.pitch = v.pitch * Math.PI / 180; cam.fov = v.fov; sky.resetHistory(); }
setView((PRESETS.find((p) => p.id === skyId) || PRESETS[0]).view);
const keys = new Set();
const typing = (e) => { const t = e.target; return t && (t.tagName === 'INPUT' && t.type !== 'range' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable); };
addEventListener('keydown', (e) => { if (typing(e) || e.ctrlKey || e.metaKey || e.altKey) return; const k = e.code; if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'KeyC', 'ShiftLeft', 'ShiftRight'].includes(k)) { keys.add(k); if (k === 'Space') e.preventDefault(); } });
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => keys.clear());
const ptrs = new Map(); let pinch = null;
canvas.addEventListener('pointerdown', (e) => { ptrs.set(e.pointerId, [e.clientX, e.clientY]); canvas.setPointerCapture(e.pointerId); pinch = null; });
canvas.addEventListener('pointermove', (e) => {
  const p = ptrs.get(e.pointerId); if (!p) return;
  const dx = e.clientX - p[0], dy = e.clientY - p[1]; ptrs.set(e.pointerId, [e.clientX, e.clientY]);
  const k = cam.fov / 60 * 0.0035;
  if (ptrs.size === 1) { cam.yaw += dx * k; cam.pitch = Math.max(-1.5, Math.min(1.5, cam.pitch + dy * k)); return; }
  const [a, b] = [...ptrs.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
  if (pinch != null) move3((d - pinch) * 3, -dx * 1.5, dy * 1.5);
  pinch = d;
});
const up = (e) => { ptrs.delete(e.pointerId); pinch = null; };
canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
canvas.addEventListener('wheel', (e) => { e.preventDefault(); move3(-e.deltaY * 0.8, 0, 0); }, { passive: false });
function move3(fw, rt, upw) {
  const f = [Math.sin(cam.yaw) * Math.cos(cam.pitch), Math.sin(cam.pitch), -Math.cos(cam.yaw) * Math.cos(cam.pitch)], r = [Math.cos(cam.yaw), 0, Math.sin(cam.yaw)];
  for (let i = 0; i < 3; i++) cam.pos[i] += f[i] * fw + r[i] * rt;
  cam.pos[1] = Math.max(groundAt(cam.pos[0], cam.pos[2]) + 2, cam.pos[1] + upw);
}
function fly(dt) {
  if (!keys.size) return;
  const sp = 150 * (keys.has('ShiftLeft') || keys.has('ShiftRight') ? 5 : 1) * dt;
  const f = [Math.sin(cam.yaw), 0, -Math.cos(cam.yaw)], r = [Math.cos(cam.yaw), 0, Math.sin(cam.yaw)];
  const fw = (keys.has('KeyW') ? 1 : 0) - (keys.has('KeyS') ? 1 : 0), rt = (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0), u = (keys.has('Space') ? 1 : 0) - (keys.has('KeyC') ? 1 : 0);
  for (let i = 0; i < 3; i++) cam.pos[i] += (f[i] * fw + r[i] * rt) * sp;
  cam.pos[1] = Math.max(groundAt(cam.pos[0], cam.pos[2]) + 2, cam.pos[1] + u * sp);
}
// turn to face the sun (keeping it a little above the middle)
function lookAtSun() { const s = sky.sun; cam.yaw = s.az * Math.PI / 180; cam.pitch = Math.max(-0.3, s.el * Math.PI / 180 - 0.08); }

// ---- the top strip: the time of day, views ----
const timeIn = document.getElementById('time'), timeV = document.getElementById('timev');
timeIn.oninput = () => { S.sun.time = +timeIn.value; changed('sun.time'); };
const top = document.getElementById('views');
const sunChip = el('button', 'chip sub', 'Face the sun'); sunChip.onclick = lookAtSun; top.append(sunChip);
const homeChip = el('button', 'chip sub', 'Its view'); homeChip.title = 'The ready-made sky\'s view, as its photo looks'; homeChip.onclick = () => { const p = PRESETS.find((q) => skyId.startsWith(q.id)) || PRESETS[0]; setView(p.view); }; top.append(homeChip);
function syncTop() { timeIn.value = S.sun.time; timeV.textContent = clock(S.sun.time); }
syncTop();

// ---- each frame ----
const status = document.getElementById('status');
let hdr = null, simT = 0, last = performance.now(), frames = 0, fpsT = 0, fpsMs = 0, frameMs = 0;
const pending = [];
function targets(w, h) {
  if (hdr && hdr.w === w && hdr.h === h) return hdr;
  if (hdr) { gl.deleteTexture(hdr.col); gl.deleteTexture(hdr.dep); gl.deleteFramebuffer(hdr.fb); }
  const col = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, col); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, w, h);
  for (const [p, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, p, v);
  const dep = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, dep); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, w, h);
  for (const [p, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, p, v);
  const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, col, 0); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, dep, 0);
  hdr = { w, h, col, dep, fb };
  return hdr;
}
function resize() {
  const dpr = Math.min(devicePixelRatio || 1, S.quality === 'phone' ? 1.5 : 2), w = Math.round(innerWidth * dpr), h = Math.round(innerHeight * dpr);
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
}
function render() {
  resize();
  const w = canvas.width, h = canvas.height, aspect = w / h, fov = cam.fov * Math.PI / 180;
  sky.update(S, simT);
  if (S.land.on) scene.shadows(sky.sun.dir);
  const sv = skyView(cam.yaw, cam.pitch, fov, aspect);
  sky.clouds(sv, w, h);
  const T = targets(w, h);
  gl.bindFramebuffer(gl.FRAMEBUFFER, T.fb); gl.viewport(0, 0, w, h);
  gl.depthMask(true); gl.clearDepth(1); gl.clear(gl.DEPTH_BUFFER_BIT);
  sky.drawSky(sv, w, h);
  if (S.land.on) { gl.bindFramebuffer(gl.FRAMEBUFFER, T.fb); gl.viewport(0, 0, w, h); scene.draw(camera(cam.pos, cam.yaw, cam.pitch, fov, aspect), sky); }
  sky.post(sv, { t: T.col }, { t: T.dep }, w, h);
}
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  fly(dt);
  if (S.play.on) simT += dt * S.play.speed;
  const t0 = performance.now();
  render();
  frameMs = frameMs * 0.9 + (performance.now() - t0) * 0.1;
  frames++; fpsT += dt;
  if (fpsT > 0.5) { fpsMs = fpsT / frames * 1000; frames = 0; fpsT = 0; showStatus(); }
  for (const p of pending.splice(0)) p();
  requestAnimationFrame(frame);
}
let lightAt = 0;
function showStatus() {
  const s = sky.sun;
  status.textContent = Math.round(1000 / fpsMs) + ' frames a second (' + fpsMs.toFixed(1) + ' ms) · ' + canvas.width + '×' + canvas.height + ' · ' + S.quality + ' · sun ' + s.el.toFixed(1) + '° at ' + compass(s.az);
  const t = document.getElementById('times'); if (t) t.textContent = 'A frame: ' + fpsMs.toFixed(1) + ' ms between frames, ' + frameMs.toFixed(1) + ' ms of it handing the work to the graphics card.';
  if (lightSync && menus.isOpen('land') && performance.now() - lightAt > 400) { lightAt = performance.now(); lightSync(); }
}
function timeRays() {
  const t = document.getElementById('raycost'); if (!t) return;
  const px = new Uint8Array(4), keep = S.rays.on;
  const time = (on) => { S.rays.on = on; render(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); const t0 = performance.now(); for (let i = 0; i < 20; i++) render(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return (performance.now() - t0) / 20; };
  const off = time(false), on = time(true); S.rays.on = keep;
  const ss = sky.sunScreen(skyView(cam.yaw, cam.pitch, cam.fov * Math.PI / 180, canvas.width / canvas.height));
  t.textContent = (ss.front && ss.facing > 0
    ? 'Cost: ' + Math.max(0, on - off).toFixed(2) + ' ms a frame here (' + on.toFixed(2) + ' ms with them, ' + off.toFixed(2) + ' without), at ' + (canvas.width >> 1) + ' × ' + (canvas.height >> 1) + ', 56 samples a pixel.'
    : 'Cost: nothing while the sun is behind you (the rays are only drawn when it is ahead). Face the sun and time it again.');
}
// draws n frames straight through, waiting for the graphics card, with each part off in turn
function bench(n = 30) {
  const px = new Uint8Array(4);
  const time = () => { render(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); const t0 = performance.now(); for (let i = 0; i < n; i++) { simT += 1 / 60; render(); } gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return (performance.now() - t0) / n; };
  const keep = { rays: S.rays.on, land: S.land.on, layers: LAYERS.map((id) => S[id].on) };
  const all = time();
  S.rays.on = false; const noRays = time(); S.rays.on = keep.rays;
  S.alto.on = S.cumulus.on = S.storm.on = false; const noClouds = time(); LAYERS.forEach((id, i) => { S[id].on = keep.layers[i]; });
  S.land.on = false; const noLand = time(); S.land.on = keep.land;
  return { all, rays: keep.rays ? all - noRays : 0, clouds: all - noClouds, land: keep.land ? all - noLand : 0, rest: Math.max(0, all - (all - noRays) - (all - noClouds) - (all - noLand)), w: canvas.width, h: canvas.height };
}
document.getElementById('loading').remove();
requestAnimationFrame(frame);

// ---- for the rigs (pictures and checks): the lab driven from outside ----
window.SKY = {
  get S() { return S; }, sky, scene, cam, PRESETS, LAB_DEFAULTS,
  use(id, withView = true) { useSky(id, withView); },
  set(patch) { merge(S, patch); if (patch.quality) sky.setQuality(S.quality); sky.resetHistory(); refreshAll(); },
  view(v) { setView(v); },
  time(t) { simT = t; },
  frames(n) { return new Promise((res) => { let k = 0; const f = () => { if (++k >= n) res(); else pending.push(f); }; pending.push(f); }); },
  bench, light: () => sky.light(), open(id, on = true) { menus.open(id, on); }, lookAtSun,
  async bakeCube(size, samples) { return sky.bakeCube(size, samples).map((f) => ({ name: f.name, url: toCanvas(f.image).toDataURL('image/png') })); },
  async bakeEquirect(w, samples) { return toCanvas(sky.bakeEquirect(w, samples)).toDataURL('image/png'); },
  async bakeZip(size) { const b = await bakeCubeZip(size); return new Uint8Array(await b.arrayBuffer()).length; },
  renderNow: render,
};
