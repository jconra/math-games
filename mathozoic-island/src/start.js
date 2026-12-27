// THE SMALL START: the page's first script. A new game shows the conference room as it is seen from your seat, with the first slide on its screen,
// seconds after the page is asked for; the game itself (main.js, and with it the rest of the lab, the people and the island) is asked for only
// then, and made behind the slides. For that this file asks for as little as it can: three.js, the one room saved ready (labs/wormhole/oneroom.js),
// its projector, and the slides. Once that picture is up: the rest of the room, the people round the table (table.js), and then the game. Keep it so: tools/first.mjs counts what is asked for before the first picture, and a test holds it down.
// A saved game, ?at=, ?quick and ?hold have no slides: main.js is asked for at once, and starts behind the turning rings as it always has.
//   window.__start, for the rigs: { took, deck, P (pick.js), G (picking.js), table, next(), back(), pick(k), where(k), done, frames }
import { STAGE, MELT } from './stage.js?v=2';
import { RULES } from './rules.js?v=8';
import { openSave } from './save.js?v=5';

const Q = new URLSearchParams(location.search), $ = (id) => document.getElementById(id), T = window.__start = { took: {}, frames: [] }, took = (k) => { T.took[k] ??= Math.round(performance.now()); };
const SAVE = openSave({ rules: RULES, fresh: Q.has('new'), you: Q.get('you') });
took('begun'); if (SAVE.island || Q.has('at') || Q.has('quick') || Q.has('hold')) { rings(); import('./main.js?v=23'); } else slides().catch((e) => {
  // (no slides after all: a file did not come, say. The game is made as it is without them, behind the rings; the console says why)
  console.error(e); if (STAGE.on) return window.__oops?.(e.stack || e.message || e); rings(); import('./main.js?v=23');
});
function rings() { $('wait').classList.remove('later'); }

async function slides() {
  // (all of it at once: none of these waits for another to be read, nor the saved room for the file that opens it)
  const coming = fetch(new URL('../../labs/wormhole/light/conf.room', import.meta.url)); coming.catch(() => {});
  const [THREE, { installAir }, { makeOneRoom, openRoom, SEAT, WHOLE }, { makeProjector, PICTURE }, { EXPOSURE }, { landing }, { MEMORY, DIALS, setDials }, { SLIDES }, { makeDeck }, { makePainter, SHEET }, { makeMachine }, { YARD }, { makePick }, { makePicking, GOES }, { makePictures }, saved] = await Promise.all([import('three'), import('../../labs/dino/air.js?v=2'), import('../../labs/wormhole/oneroom.js?v=2'), import('../../labs/wormhole/projector.js?v=1'), import('../../labs/wormhole/stand.js?v=1'), import('./place.js?v=2'), import('./quality.js?v=10'), import('./slides.js?v=2'), import('./deck.js?v=2'), import('./slidepaint.js?v=3'), import('./machine.js?v=1'), import('../../labs/wormhole/calm.js?v=2'), import('./pick.js?v=2'), import('./picking.js?v=2'), import('./pictures.js?v=2'), import('../../labs/wormhole/oneroom.js?v=2').then((m) => m.openRoom(coming))]); took('files');
  // the page's one renderer, as main.js would make it, and its haze, before any material
  installAir(THREE); const canvas = $('c'), renderer = new THREE.WebGLRenderer({ canvas, antialias: MEMORY.wantAntialias(), powerPreference: 'high-performance', preserveDrawingBuffer: navigator.webdriver === true }); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = EXPOSURE; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; setDials(MEMORY.chooseTier(renderer).tier);
  // the room, standing where the lab will; the same kinds of lamps in its scene as in the game's (island.js setScene), so that the programs made for it serve there too
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(50, 1, 0.05, 60), at = landing(Q.has('place') ? +Q.get('place') : undefined), room = makeOneRoom({ saved }), beam = makeProjector(), machine = makeMachine(), sun = new THREE.DirectionalLight(YARD.sun.colour, YARD.sun.strength);
  scene.fog = new THREE.Fog(0xa9c8e4, 1500, 9000); scene.background = new THREE.Color(0x05080a); sun.castShadow = true; scene.add(new THREE.HemisphereLight(YARD.fill.sky, YARD.fill.low, YARD.fill.on), sun, sun.target); room.group.position.set(at.x, at.y, at.z); room.group.rotation.set(0, at.heading, 0); room.group.add(beam.group, machine.group); scene.add(room.group); scene.updateMatrixWorld(true); room.lamps(GOES.lamps[1]);
  // (the people at the table are lit as they will be when the talk begins, by the lab's own sun and sky: labs/wormhole/lab.js dress. The room has its light painted on it)
  sun.target.position.copy(room.group.position); sun.position.fromArray(YARD.sun.way).transformDirection(room.group.matrixWorld).multiplyScalar(60).add(room.group.position); sun.updateMatrixWorld(); sun.target.updateMatrixWorld(); beam.fine(DIALS.labProjector?.step ?? 1); took('room');

  // ── the slides on the screen ──
  const deck = makeDeck({ slides: SLIDES, had: { math: Q.get('math') !== '0' } }), painter = makePainter({ make: (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; } }), look = Q.get('look') || 'A';
  const sheets = [0, 1].map(() => { const c = document.createElement('canvas'); [c.width, c.height] = SHEET; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return { c, t }; }); let up = 1, areas = [], drawnAs = '', touch = matchMedia('(pointer: coarse)').matches, lastPaint = 0, came = 0;
  // who you are and who is with you: the rules of it, everyone's pictures, and the view that goes up to them
  const P = makePick({ rules: RULES.who, had: SAVE.who }), pictures = makePictures({ onHere: () => { came++; } }), G = makePicking({ P, rules: RULES.who, deck, camera, matrix: room.group.matrixWorld, seat: SEAT.eye, next: () => on(), back: () => deck.back(), keys: !touch, layout: Q.get('page') || 'A' });
  const state = () => ({ chosen: deck.chosen, lit: deck.lit, fixed: deck.isFixed(), share: deck.far(performance.now() / 1000), ready: deck.ready, nr: deck.i + 1, of: SLIDES.length, back: deck.canBack || !!(deck.slide.picks && P.page !== 'all'), touch, look, pick: deck.slide.picks ? { ...G.state(), picture: pictures.get } : null });
  // (another slide comes over the old one; the same slide with something changed on it, at once and a little)
  function paint(first = false) {
    const s = state(), as = JSON.stringify([deck.i, s.lit, s.fixed, deck.slide.waits ? [Math.floor(s.share * 100), s.ready] : 0, touch, s.pick ? [P.version, P.page, s.pick.beside, s.pick.typing, s.pick.tab, s.pick.keys, came] : 0, s.back]); if (as === drawnAs || (beam.mixing && !first)) return; const same = drawnAs && JSON.parse(drawnAs)[0] === deck.i; drawnAs = as; up = 1 - up;
    areas = painter.paint(sheets[up].c, deck.slide, s); sheets[up].t.needsUpdate = true; beam.show(sheets[up].t, { secs: first ? 0 : same ? 0.12 : MELT }); lastPaint = performance.now();
  }

  // ── where it is seen from ── picking.js has the view: your seat, looking at the screen, as near as shows all of the picture whatever the window's shape; up to people, and back
  const plan = room.group.matrixWorld, v = new THREE.Vector3(); let W = 0, H = 0;
  function fit() { if (W === innerWidth && H === innerHeight) return; W = innerWidth; H = innerHeight; renderer.setPixelRatio(Math.min(devicePixelRatio || 1, DIALS.sharpness.value)); renderer.setSize(W, H, false); camera.aspect = W / H; }

  // ── a frame ── what main.js has to do comes first (STAGE.frame), then this picture over whatever it drew
  const queue = []; let last = 0, over = false; const draw = () => { const back = STAGE.table?.lent(scene); room.within(renderer, () => renderer.render(scene, camera)); back?.(); };
  function loop(now) {
    if (over) return; requestAnimationFrame(loop); const gap = last ? now - last : 16; last = now; T.frames.push([Math.round(now), +gap.toFixed(1), deck.i, beam.mixing ? 1 : 0]); if (T.frames.length > 20000) T.frames.shift();
    for (const fn of queue.splice(0)) try { fn(now); } catch (e) { reportError(e); } if (over) return;
    const dt = Math.min(0.05, gap / 1000), S = deck.slide; fit(); G.view(dt, W, H); room.lamps(G.lamps); paint(); sides.show(!!S.picks && P.page !== 'names'); beam.step(dt, gap / 1000); machine.show(!!S.machine); machine.charge(S.waits ? deck.far(now / 1000) : null); machine.step(dt, gap / 1000); draw(); if (deck.left) leave();
  }

  // ── gone through: keys, the mouse, a thumb ──
  const on = () => { const r = deck.next(); if (r === 'left') went(); return r; };
  function key(e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return; if (deck.slide.picks) { if (G.key(e)) e.preventDefault(); return; } const k = e.code, C = deck.choices; if (e.repeat && k !== 'ArrowLeft' && k !== 'ArrowRight') return;
    if (/^(Space|Enter|NumpadEnter|PageDown)$/.test(k) || (!C && /^(ArrowRight|ArrowDown|KeyD)$/.test(k))) on(); else if (/^(Backspace|PageUp|Escape)$/.test(k) || (!C && /^(ArrowLeft|ArrowUp|KeyA)$/.test(k))) deck.back();
    else if (C && /^(ArrowRight|ArrowDown|KeyD)$/.test(k)) deck.point(Math.min(C.length - 1, deck.lit + 1)); else if (C && /^(ArrowLeft|ArrowUp|KeyA)$/.test(k)) deck.point(Math.max(0, deck.lit - 1)); else if (C && /^(Digit|Numpad)[1-9]$/.test(k)) deck.pick(+k.at(-1) - 1); else return; e.preventDefault();
  }
  const ray = new THREE.Raycaster(), inv = plan.clone().invert(), p2 = new THREE.Vector2(), o = new THREE.Vector3(), d = new THREE.Vector3();
  const line = (e) => { p2.set(e.clientX / W * 2 - 1, 1 - e.clientY / H * 2); ray.setFromCamera(p2, camera); o.copy(ray.ray.origin).applyMatrix4(inv); d.copy(ray.ray.direction).transformDirection(inv); }, under = (e) => { line(e); const q = beam.hit({ o: o.toArray(), d: d.toArray() }); return q && areas.find((a) => q[0] >= a.x && q[0] <= a.x + a.w && q[1] >= a.y && q[1] <= a.y + a.h) || null; };
  let from = null; const press = (e) => { touch = e.pointerType === 'touch'; G.thumb(touch); from = [e.clientX, e.clientY]; }, lift = (e) => { if (!from || Math.hypot(e.clientX - from[0], e.clientY - from[1]) > 14) return; from = null; if (e.button > 0) return; const a = under(e); if (deck.slide.picks) return void (a ? G.press(a.k) : G.tap(o.toArray(), d.toArray())); if (a?.k === 'back') deck.back(); else if (a) deck.pick(a.k) === 'left' && went(); else if (!deck.choices) on(); };
  const hover = (e) => { if (e.pointerType === 'touch') return; const a = under(e); if (deck.slide.picks) { canvas.style.cursor = a || G.who(o.toArray(), d.toArray()) ? 'pointer' : ''; return; } canvas.style.cursor = a || !deck.choices ? 'pointer' : ''; if (a && typeof a.k === 'number') deck.point(a.k); };
  // (the two arrows, at the window's own edges, where a hand or a thumb is: on to the next person, or the one before)
  const sides = (() => { const all = [-1, 1].map((way) => { const b = document.createElement('button'); b.className = 'mi-side ' + (way < 0 ? 'left' : 'right'); b.tabIndex = -1; b.hidden = true; b.setAttribute('aria-label', way < 0 ? 'The person before' : 'The next person'); b.innerHTML = '<svg viewBox="0 0 24 48" width="30" height="60" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 24l12 18"/></svg>'; b.addEventListener('pointerdown', (e) => { e.preventDefault(); touch = e.pointerType === 'touch'; G.thumb(touch); }); b.addEventListener('click', () => { if (deck.slide.picks) G.step(way); }); document.body.append(b); return b; }); return { show(on) { for (const b of all) if (b.hidden === on) b.hidden = !on; }, go() { for (const b of all) b.remove(); } }; })();
  // (after a thumb the browser plays a mouse's press as well, on the canvas: that would take the name's field its keyboard away again the moment it has opened)
  const thumbOnly = (e) => { if (deck.slide.picks && e.cancelable) e.preventDefault(); }; canvas.addEventListener('touchend', thumbOnly, { passive: false });
  addEventListener('keydown', key); canvas.addEventListener('pointerdown', press); canvas.addEventListener('pointerup', lift); canvas.addEventListener('pointermove', hover);

  // ── what the game is handed, and the moment it takes over ──
  let begin = null; Object.assign(STAGE, { on: true, renderer, frame: (fn) => { if (over) requestAnimationFrame(fn); else queue.push(fn); }, async chosen() { const last = SLIDES.findLastIndex((S) => S.picks), next = () => new Promise((go) => STAGE.frame(() => setTimeout(go, 0))); for (;;) { while (deck.i <= last) await next(); if (!STAGE.table) break; await STAGE.table.settled(() => deck.i > last); if (deck.i > last) break; } deck.fix('me'); deck.fix('partner'); await next(); while (G.moving) await next(); /* (what is made next holds the picture up for a moment: not in the middle of the view's way back to your chair) */ return P.two(); }, math: () => deck.chosen.math, mark: (k) => deck.mark(k, performance.now() / 1000), ready(fn) { begin = fn; took('all'); deck.done(); T.done = true; }, picture: { texture: () => sheets[up].t, uniforms: beam.uniforms, machine } });
  function went() { took('left'); removeEventListener('keydown', key); canvas.removeEventListener('touchend', thumbOnly); canvas.removeEventListener('pointerdown', press); canvas.removeEventListener('pointerup', lift); canvas.removeEventListener('pointermove', hover); canvas.style.cursor = ''; sides.go(); G.close(); }
  // (the camera goes from the seat to where the game has it, a little up on the way, so it passes over the table and the chairs and not through them)
  const glideFor = 1.9, was = { p: new THREE.Vector3(), q: new THREE.Quaternion(), fov: 50 }; let gone = 0;
  STAGE.glide = (dt, cam) => { if (gone >= glideFor) return false; gone += dt; const t = Math.min(1, gone / glideFor), k = t * t * t * (t * (t * 6 - 15) + 10), fov = cam.fov; cam.position.lerpVectors(was.p, v.copy(cam.position), k); cam.position.y += Math.sin(Math.PI * k) * 0.35; cam.quaternion.slerpQuaternions(was.q, cam.quaternion.clone(), k); cam.fov = was.fov + (fov - was.fov) * k; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); cam.fov = fov; return true; };
  function leave() { over = true; document.body.classList.remove('slides'); was.p.copy(camera.position); was.q.copy(camera.quaternion); was.fov = camera.fov; const go = queue.splice(0); begin(); for (const fn of go) requestAnimationFrame(fn); STAGE.table?.leave(); setTimeout(() => { room.dispose(); beam.dispose(); machine.dispose(); }, 4000); }
  Object.defineProperty(T, 'table', { get: () => STAGE.table }); Object.assign(T, { deck, STAGE, P, G, next: () => on(), back: () => deck.back(), pick: (k) => { if (deck.slide.picks) return G.pick(P.list()[k]); const r = deck.pick(k); if (r === 'left') went(); return r; }, done: false,
    // (for rigs: where on the page the middle of a choice is, or of 'back', or, where people are picked, of 'take', of what else can be pressed ({ tone: 3 }), or of the k-th person:
    // their picture, or once the view is with them what takes them: a real click or tap goes there)
    where(k) { const same = (q) => JSON.stringify(q) === JSON.stringify(k), id = deck.slide.picks && typeof k === 'number' ? P.list()[k] : null, a = areas.find((q) => (id ? (P.id === id ? q.k === 'take' : q.k.go === id) : same(q.k))); if (!a) return null; v.set(PICTURE.x[0] + (a.x + a.w / 2) * (PICTURE.x[1] - PICTURE.x[0]), PICTURE.y[1] - (a.y + a.h / 2) * (PICTURE.y[1] - PICTURE.y[0]), PICTURE.z).applyMatrix4(plan).project(camera); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H]; },
    scene, camera, renderer, room, beam, draw });

  // ── the first picture ──
  fit(); G.view(0, W, H); paint(true); draw(); took('drawn'); document.body.classList.add('slides'); $('wait').classList.add('gone', 'at-once'); setTimeout(() => { $('wait').style.display = 'none'; }, 300); requestAnimationFrame((t) => { took('shown'); loop(t); setTimeout(more, 0); });
  // ── and what comes after it, one thing at a time ── the pictures of everyone and the rest of the room; the people, made before anything of the game, so that they are there while a
  // hand is still on the slides; then the game. Without them (a file did not come) the choice goes on by the pictures, and main.js makes the two of you
  async function more() {
    pictures.first(); openRoom(fetch(WHOLE)).then((all) => STAGE.frame(() => { if (over) return; room.whole(all); G.whole = true; took('whole'); })).catch((e) => console.warn('Mathozoic Island: the rest of the room did not come', e));
    try { const { makeTable } = await import('./table.js?v=3'); if (!over) { const N = G.table = STAGE.table = makeTable({ renderer, scene, camera, env: room.env, lab: { matrix: plan, heading: at.heading, y: at.y }, looks: P.look, first: () => P.id, turn: () => new Promise((go) => STAGE.frame(() => setTimeout(go, 0))), onHere: (id) => took('here ' + id) }); await N.all; took('everyone'); } } catch (e) { console.error(e); G.table = STAGE.table = null; }
    import('./main.js?v=23').catch((e) => window.__oops?.(e.stack || e.message || e));
  }
}
