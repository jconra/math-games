// THE SMALL START: the page's first script. A new game shows the conference room as it is seen from your seat, with the first slide on its screen,
// seconds after the page is asked for; the game itself (main.js, and with it the rest of the lab, the people and the island) is asked for only
// then, and made behind the slides. For that this file asks for as little as it can: three.js, the one room saved ready (labs/wormhole/oneroom.js),
// its projector, and the slides. Once that picture is up: the rest of the room, the people round the table (table.js), and then the game. Keep it so: tools/first.mjs counts what is asked for before the first picture, and a test holds it down.
// A SAVED GAME opens on the same room with one slide of its own, "Welcome back": Continue or New game (slides.js BACK). Its island is made meanwhile, and the white of the experiment takes
// you to it. ?at=, ?quick and ?hold have no slides: main.js is asked for at once, and starts behind the turning rings as it always has.
//   window.__start, for the rigs: { took, deck, P (pick.js), G (picking.js), table, saved, next(), back(), pick(k), where(k), done, frames }
import { STAGE, MELT } from './stage.js?v=5';
import { RULES } from './rules.js?v=13';
import { openSave, SCARES } from './save.js?v=17';
import { EVERYONE, CAST, other } from './cast.js?v=8';
import { unitFor } from '../../labs/holo-ui/unit.js?v=1';
import { makeKept } from '../../shared/kept.js';
import { makeLinks } from '../../shared/links.js';
import { programsKept } from './keeping.js?v=1';

const Q = new URLSearchParams(location.search), $ = (id) => document.getElementById(id), T = window.__start = { took: {}, frames: [] }, took = (k) => { T.took[k] ??= Math.round(performance.now()); };
// ("New game" on "Welcome back" opens the page again with ?new=again, and somebody else's card with ?play=<their id>: the island being made behind the slides is the one played last.
// Both go out of the address at once: opened once more, the page has "Welcome back" again)
const BARE = Q.has('at') || Q.has('quick') || Q.has('hold'), PLAY = Q.get('play'); if (PLAY || Q.get('new') === 'again') { const u = new URL(location.href); u.searchParams.delete('new'); u.searchParams.delete('play'); history.replaceState(null, '', u); }
// (as many kept as there is room for: ?new comes to "Welcome back" too, where one can be given up. No address ever takes an island away)
let SAVE = openSave({ rules: RULES, you: Q.get('you'), id: PLAY }); const NO_ROOM = Q.has('new') && SAVE.full && !BARE; STAGE.fresh = Q.has('new') && !NO_ROOM; if (STAGE.fresh) SAVE = openSave({ rules: RULES, you: Q.get('you'), fresh: true });
const SAVED = STAGE.saved = !!SAVE.island, KEPT = STAGE.fresh && SAVE.games.length > 0; STAGE.player = SAVED ? SAVE.player.id : null;      // (KEPT: a new game, and others still there)
// all the rest of the code asked for at once, not each file as the one that names it has been read (tools/first.mjs rest), once the first picture is up: in a new game after the people at the table, whose files are wanted sooner
let asked = false; function askRest() { if (asked) return; asked = true; try { for (const f of JSON.parse($('rest').textContent)) { const l = document.createElement('link'); l.rel = 'modulepreload'; l.href = f; document.head.append(l); } } catch (e) { console.warn('the list of files', e); } }
performance.setResourceTimingBufferSize?.(5000); /* (keeping.js goes by how large the files are) */ took('begun'); if (BARE) { rings(); import('./main.js?v=50'); } else slides().catch((e) => {
  // (no slides after all: a file did not come, say. The game is made as it is without them, behind the rings; the console says why)
  console.error(e); if (STAGE.on) return window.__oops?.(e.stack || e.message || e); rings(); import('./main.js?v=50');
});
function rings() { $('wait').classList.remove('later'); }

async function slides() {
  // (all of it at once: none of these waits for another to be read, nor the saved room for the file that opens it)
  const coming = fetch(new URL('../../labs/wormhole/light/conf.room', import.meta.url)); coming.catch(() => {});
  const [THREE, { installAir }, { makeOneRoom, openRoom, SEAT, WHOLE }, { makeProjector, PICTURE }, { EXPOSURE }, { landing }, { MEMORY, DIALS, setDials }, { SLIDES: ALL, backFor }, { makeDeck }, { makePainter, SHEET }, { makeMachine }, { YARD }, { makePick }, { makePicking, GOES }, { makePictures }, { installLamps }, saved, several] = await Promise.all([import('three'), import('../../labs/dino/air.js?v=3'), import('../../labs/wormhole/oneroom.js?v=4'), import('../../labs/wormhole/projector.js?v=1'), import('../../labs/wormhole/stand.js?v=1'), import('./place.js?v=2'), import('./quality.js?v=20'), import('./slides.js?v=5'), import('./deck.js?v=4'), import('./slidepaint.js?v=9'), import('./machine.js?v=2'), import('../../labs/wormhole/calm.js?v=4'), import('./pick.js?v=8'), import('./picking.js?v=9'), import('./pictures.js?v=8'), import('../../labs/dino/lamps.js?v=3'), import('../../labs/wormhole/oneroom.js?v=4').then((m) => m.openRoom(coming)), SAVED && SAVE.games.length > 1 ? import('./gamespaint.js?v=2') : null]); took('files');
  // the page's one renderer, as main.js would make it, and its haze, before any material
  installAir(THREE); installLamps(THREE); const canvas = $('c'), renderer = new THREE.WebGLRenderer({ canvas, antialias: MEMORY.wantAntialias(), powerPreference: 'high-performance', preserveDrawingBuffer: navigator.webdriver === true }); renderer.debug.checkShaderErrors = Q.has('glsl') ? Q.get('glsl') !== '0' : navigator.webdriver === true; /* (what is wrong in a program is asked for by the rigs, and with ?glsl=1: the asking alone is most of a second of standing still) */ renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = EXPOSURE; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; setDials(MEMORY.chooseTier(renderer).tier);
  // the room, standing where the lab will; the same kinds of lamps in its scene as in the game's (island.js setScene), so that the programs made for it serve there too
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(50, 1, 0.05, 60), at = landing(Q.has('place') ? +Q.get('place') : undefined), room = makeOneRoom({ saved }), beam = makeProjector(), machine = makeMachine(), sun = new THREE.DirectionalLight(YARD.sun.colour, YARD.sun.strength);
  scene.fog = new THREE.Fog(0xa9c8e4, 1500, 9000); scene.background = new THREE.Color(0x05080a); sun.castShadow = true; scene.add(new THREE.HemisphereLight(YARD.fill.sky, YARD.fill.low, YARD.fill.on), sun, sun.target); room.group.position.set(at.x, at.y, at.z); room.group.rotation.set(0, at.heading, 0); room.group.add(beam.group, machine.group); scene.add(room.group); scene.updateMatrixWorld(true); room.lamps(GOES.lamps[1]);
  // (the people at the table are lit as they will be when the talk begins, by the lab's own sun and sky: labs/wormhole/lab.js dress. The room has its light painted on it)
  sun.target.position.copy(room.group.position); sun.position.fromArray(YARD.sun.way).transformDirection(room.group.matrixWorld).multiplyScalar(60).add(room.group.position); sun.updateMatrixWorld(); sun.target.updateMatrixWorld(); beam.fine(DIALS.labProjector?.step ?? 1); took('room');

  // ── the slides on the screen ──
  const SLIDES = SAVED ? backFor(SAVE.games, SAVE.full) : ALL, deck = makeDeck({ slides: SLIDES, had: SAVED ? { go: SAVE.games.length > 1 ? SAVE.player.id : 'on' } : { math: Q.get('math') !== '0', scare: SCARES.includes(Q.get('scare')) ? Q.get('scare') : RULES.scare } }), painter = makePainter({ make: (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }, games: several?.paintGames }), look = Q.get('look') || 'A';
  const sheets = [0, 1].map(() => { const c = document.createElement('canvas'); [c.width, c.height] = SHEET; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return { c, t }; }); let up = 1, areas = [], drawnAs = '', touch = matchMedia('(pointer: coarse)').matches, lastPaint = 0, came = 0;
  // who you are and who is with you: the rules of it, everyone's pictures, and the view that goes up to them
  const P = makePick({ rules: RULES.who, had: SAVE.who }), pictures = makePictures({ onHere: () => { came++; } }), G = makePicking({ P, rules: RULES.who, deck, camera, matrix: room.group.matrixWorld, seat: SEAT.eye, next: () => on(), back: () => back(), keys: !touch, heard: (name, o) => heard(name, o) }), words = { day: SAVE.island?.day };
  // (more than one island: sure: the card whose x was pressed asks once more, and what is lit on it; says: there is no room for a new one, said on its card)
  let sure = null, says = NO_ROOM; if (SAVED && PLAY === SAVE.player.id) deck.i = 1; if (several) { pictures.first(); G.cards = several.MIDDLE.map((x) => x / SHEET[0]); }
  const state = () => ({ chosen: deck.chosen, lit: deck.lit, fixed: deck.isFixed(), share: deck.far(performance.now() / 1000), ready: deck.ready, nr: deck.i + 1, of: SAVED ? 0 : SLIDES.length, back: deck.canBack || home() || !!(deck.slide.picks && P.page !== 'all'), touch, look, words, pick: deck.slide.picks ? { ...G.state(), picture: pictures.get } : null, games: deck.slide.games ? { sure, says, up: innerWidth < innerHeight, picture: pictures.get } : null });
  // (another slide comes over the old one; the same slide with something changed on it, at once and a little; the number that counts, at once)
  function paint(first = false) {
    const s = state(), as = JSON.stringify([deck.i, s.lit, s.fixed, deck.slide.waits ? [Math.floor(s.share * 100), s.ready] : 0, touch, s.pick ? [P.version, P.page, s.pick.beside, s.pick.there, s.pick.coming, s.pick.tall, s.pick.typing, s.pick.tab, s.pick.keys, came] : 0, s.games ? [sure, says, s.games.up, came, deck.slide.games.length, deck.slide.full] : 0, s.back]); if (as === drawnAs || (beam.mixing && !first)) return; const was = drawnAs && JSON.parse(drawnAs), same = was && was[0] === deck.i, count = same && !s.ready && was[3] && was[3][0] !== Math.floor(s.share * 100); if (count && performance.now() - lastPaint < 200) return; /* (five times a second at most: the whole sheet is painted and handed to the graphics card for it, while that has the island to make ready) */ drawnAs = as; up = 1 - up;
    areas = painter.paint(sheets[up].c, deck.slide, s); sheets[up].t.needsUpdate = true; beam.show(sheets[up].t, { secs: first || count ? 0 : same ? 0.12 : MELT }); lastPaint = performance.now();
  }

  // ── where it is seen from ── picking.js has the view: your seat, looking at the screen, as near as shows all of the picture whatever the window's shape; up to people, and back
  const plan = room.group.matrixWorld, v = new THREE.Vector3(); let W = 0, H = 0;
  function fit() { if (W === innerWidth && H === innerHeight) return; W = innerWidth; H = innerHeight; document.documentElement.style.setProperty('--point', unitFor(W, H)); /* (game.css: the arrows at its edges) */ renderer.setPixelRatio(Math.min(devicePixelRatio || 1, DIALS.sharpness.value)); renderer.setSize(W, H, false); camera.aspect = W / H; }

  // ── what is heard ── (nothing till sounds.js is there: more(), below) how risky it is to be sounds as it is chosen; chosen again, the one before is let go
  const heard = (name, o) => STAGE.sounds?.play(name, o); let rolls = null; const risk = (name = 'risk ' + deck.chosen.scare) => { STAGE.sounds?.stop(rolls, 0.6); rolls = name ? heard(name) : null; };

  // ── a frame ── what main.js has to do comes first (STAGE.frame), then this picture over whatever it drew
  // (while somebody at the table is gone up to, or has just been changed, the long work waits a moment, so that nothing stands still under a hand; at most HOLD.most seconds on end)
  const HOLD = { quiet: 0.5, most: 2.5 }, queue = []; let last = 0, over = false, held = 0; const holding = () => !!deck.slide.picks && (G.moving || G.quiet < HOLD.quiet) && held < HOLD.most; const draw = () => { const back = STAGE.table?.lent(scene); room.within(renderer, () => renderer.render(scene, camera)); back?.(); };
  function loop(now) {
    if (over) return; requestAnimationFrame(loop); const gap = last ? now - last : 16; last = now; T.frames.push([Math.round(now), +gap.toFixed(1), deck.i, beam.mixing ? 1 : 0]); if (T.frames.length > 20000) T.frames.shift();
    if (holding()) held += gap / 1000; else { held = 0; for (const fn of queue.splice(0)) try { fn(now); } catch (e) { reportError(e); } if (over) return; } settle();
    const dt = Math.min(0.05, gap / 1000), S = deck.slide; fit(); G.view(dt, W, H); room.lamps(G.lamps); paint(); sides.show(!!S.picks && P.page !== 'names' && (G.table === false || !!STAGE.table?.here(P.id))); beam.step(dt, gap / 1000); machine.show(!!S.machine); machine.charge(S.waits ? deck.far(now / 1000) : null); if (machine.open || S.machine) machine.seenFrom(v.copy(camera.position).applyMatrix4(inv).toArray()); machine.step(dt, gap / 1000); draw(); if (deck.left && !SAVED) leave(); else if (deck.left) whiten(gap / 1000); else if (S.goes && deck.ready && !beam.mixing) on();
  }

  // ── gone through: keys, the mouse, a thumb ──
  // ("New game": the page anew, so nothing of the island that was being made is in it. KEPT: from the new game's first slide the way back is the old one)
  const elsewhere = (ask = {}) => { const u = new URL(location.href); u.searchParams.delete('new'); u.searchParams.delete('play'); for (const k in ask) u.searchParams.set(k, ask[k]); location.assign(u); return true; }, home = () => KEPT && deck.i === 0, back = () => (home() ? elsewhere() : deck.back());
  const on = () => { const go = deck.slide.sets === 'go' ? deck.chosen.go : null; sure = null; if (go === 'new') { if (deck.slide.full) { says = true; return false; } return elsewhere({ new: 'again' }); } if (deck.slide.games && go !== SAVE.player.id) return elsewhere({ play: go }); settle(); const sets = deck.slide.sets, r = deck.next(); if (sets === 'scare' && r) risk(); if (r === 'left') went(); return r; }, choose = (k) => { if (!deck.choices?.[k]) return false; deck.point(k); return on(); };
  // ("Give up Sam's island?": the x of a card, or Delete, asks; only a second press, on the question, does it. The one that was being made behind the slides: the page anew, or it would be made for nobody)
  const ask = (id) => { sure = { id, lit: 'keep' }; const k = deck.slide.games.findIndex((q) => q.id === id); deck.point(k); }, answer = (yes) => { const id = sure?.id; sure = null; if (!yes || !id) return; SAVE.giveUp(id); says = false; if (id === SAVE.player.id) return elsewhere(); SLIDES.splice(0, SLIDES.length, ...backFor(SAVE.games, SAVE.full)); deck.chosen.go = SAVE.games.length > 1 ? SAVE.player.id : 'on'; };
  function cardKey(k) {
    if (sure) { if (/^(Arrow|KeyW|KeyA|KeyS|KeyD)/.test(k)) sure = { ...sure, lit: /Up|KeyW/.test(k) ? 'give' : /Down|KeyS/.test(k) ? 'keep' : sure.lit === 'keep' ? 'give' : 'keep' }; else if (/^(Space|Enter|NumpadEnter)$/.test(k)) answer(sure.lit === 'give'); else if (/^(Escape|Backspace|Delete)$/.test(k)) sure = null; return true; }
    const n = deck.choices.length, i = deck.lit, cols = several.placesFor(n - 1, innerWidth < innerHeight).cols; if (k === 'Delete' && i < n - 1) { ask(deck.slide.games[i].id); return true; } if (/^(ArrowDown|KeyS)$/.test(k) && cols < n) { if (i + cols < n) deck.point(i + cols); return true; } if (/^(ArrowUp|KeyW)$/.test(k) && cols < n) { if (i >= cols) deck.point(i - cols); return true; } return false;
  }
  function key(e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return; if (deck.slide.picks) { if (G.key(e)) e.preventDefault(); return; } const k = e.code, C = deck.choices; if (e.repeat && k !== 'ArrowLeft' && k !== 'ArrowRight') return; if (deck.slide.games && cardKey(k)) { e.preventDefault(); return; }
    if (/^(Space|Enter|NumpadEnter|PageDown)$/.test(k) || (!C && /^(ArrowRight|ArrowDown|KeyD)$/.test(k))) on(); else if (/^(Backspace|PageUp|Escape)$/.test(k) || (!C && /^(ArrowLeft|ArrowUp|KeyA)$/.test(k))) back();
    else if (C && /^(ArrowRight|ArrowDown|KeyD)$/.test(k)) deck.point(Math.min(C.length - 1, deck.lit + 1)); else if (C && /^(ArrowLeft|ArrowUp|KeyA)$/.test(k)) deck.point(Math.max(0, deck.lit - 1)); else if (C && /^(Digit|Numpad)[1-9]$/.test(k)) choose(+k.at(-1) - 1); else return; e.preventDefault();
  }
  const ray = new THREE.Raycaster(), inv = plan.clone().invert(), p2 = new THREE.Vector2(), o = new THREE.Vector3(), d = new THREE.Vector3();
  const line = (e) => { p2.set(e.clientX / W * 2 - 1, 1 - e.clientY / H * 2); ray.setFromCamera(p2, camera); o.copy(ray.ray.origin).applyMatrix4(inv); d.copy(ray.ray.direction).transformDirection(inv); }, under = (e) => { line(e); const q = beam.hit({ o: o.toArray(), d: d.toArray() }); return q && areas.find((a) => q[0] >= a.x && q[0] <= a.x + a.w && q[1] >= a.y && q[1] <= a.y + a.h) || null; };
  let from = null; const press = (e) => { touch = e.pointerType === 'touch'; G.thumb(touch); from = [e.clientX, e.clientY]; }, lift = (e) => { if (!from || Math.hypot(e.clientX - from[0], e.clientY - from[1]) > 14) return; from = null; if (e.button > 0) return; const a = under(e); if (deck.slide.picks) return void (a ? G.press(a.k) : G.tap(o.toArray(), d.toArray())); if (a?.k === 'back') back(); else if (a?.k.x) ask(a.k.x); else if (a?.k.give || a?.k.keep) answer(!!a.k.give); else if (a) choose(a.k); else if (!deck.choices) on(); };
  const hover = (e) => { if (e.pointerType === 'touch') return; const a = under(e); if (deck.slide.picks) { canvas.style.cursor = a || G.who(o.toArray(), d.toArray()) ? 'pointer' : ''; return; } canvas.style.cursor = a || !deck.choices ? 'pointer' : ''; if (a && typeof a.k === 'number' && !sure) deck.point(a.k); else if (sure && (a?.k.give || a?.k.keep)) { const lit = a.k.give ? 'give' : 'keep'; if (lit !== sure.lit) sure = { ...sure, lit }; } };
  // (the two arrows, at the window's own edges, where a hand or a thumb is: on to the next person, or the one before)
  const sides = (() => { const all = [-1, 1].map((way) => { const b = document.createElement('button'); b.className = 'mi-side ' + (way < 0 ? 'left' : 'right'); b.tabIndex = -1; b.hidden = true; b.setAttribute('aria-label', way < 0 ? 'The person before' : 'The next person'); b.innerHTML = '<svg viewBox="0 0 24 48" width="30" height="60" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 24l12 18"/></svg>'; b.addEventListener('pointerdown', (e) => { e.preventDefault(); touch = e.pointerType === 'touch'; G.thumb(touch); }); b.addEventListener('click', () => { if (deck.slide.picks) G.step(way); }); document.body.append(b); return b; }); return { show(on) { for (const b of all) if (b.hidden === on) b.hidden = !on; }, go() { for (const b of all) b.remove(); } }; })();
  // (after a thumb the browser plays a mouse's press as well, on the canvas: that would take the name's field its keyboard away again the moment it has opened)
  const thumbOnly = (e) => { if (deck.slide.picks && e.cancelable) e.preventDefault(); }; canvas.addEventListener('touchend', thumbOnly, { passive: false });
  // (and a mouse pressed on the page of names: the field would lose its keys as the button goes down, the name would be taken and the page be another by the time the button comes up)
  const keepKeys = (e) => { if (deck.slide.picks && P.page === 'names') e.preventDefault(); }; canvas.addEventListener('mousedown', keepKeys);
  addEventListener('keydown', key); canvas.addEventListener('pointerdown', press); canvas.addEventListener('pointerup', lift); canvas.addEventListener('pointermove', hover);

  // ── what the game is handed, and the moment it takes over ──
  // (the game is made of the two who are offered, or as they are by then, and never waits for the picking. On the last slide it is given the two who were picked, if they are others or were changed:
  // main.js recast. Till that slide is left the way back to the people is open. Without the people, a file did not come, it waits for both to be picked, and then that stands)
  const pair = () => ({ as: JSON.stringify(P.two()), who: EVERYONE.map((id) => STAGE.table.take(id)) }), fits = () => { if (!given || !STAGE.table) return true; const n = pair(); return n.as === given.as && n.who.every((S, i) => S === given.who[i]); }; let begin = null, given = null, casting = false;
  async function casts() { casting = true; deck.undone(); try { await STAGE.table.settled(() => false); if (deck.last) { const n = pair(); await STAGE.recast(P.two()); given = n; } } catch (e) { window.__oops?.(e.stack || e.message || e); given = pair(); } finally { casting = false; } }
  function settle() { if (!begin || casting || over || deck.left) return; if (SAVED || !given) { if (!deck.ready) deck.done(); } else if (deck.last) { if (!fits()) casts(); else if (!deck.ready) deck.done(); } }
  Object.assign(STAGE, { on: true, renderer, frame: (fn) => { if (over) requestAnimationFrame(fn); else queue.push(fn); },
    async chosen() { if (STAGE.table) { given = pair(); return P.two(); } const last = SLIDES.findLastIndex((S) => S.picks), next = () => new Promise((go) => STAGE.frame(() => setTimeout(go, 0))); while (deck.i <= last) await next(); deck.fix('me'); deck.fix('partner'); await next(); return P.two(); },
    math: () => deck.chosen.math, scare: () => deck.chosen.scare || null, busy: () => !over && holding(), mark: (k) => deck.mark(k, performance.now() / 1000), ready(fn) { begin = fn; took('all'); settle(); }, picture: { texture: () => sheets[up].t, uniforms: beam.uniforms, machine } });
  // BACK TO THE ISLAND: the experiment's own white over the room, the island under it, and slowly away
  let white = null; const veil = document.createElement('div'); veil.className = 'mi-flash'; if (SAVED) document.body.append(veil);
  function whiten(dt) {
    if (!white) { white = {}; import('../../labs/wormhole/experiment.js?v=1').then(({ makeExperiment }) => { const E = white.E = makeExperiment({ swap: () => leave() }); E.start(); heard('white rises'); veil.style.display = 'block'; const on = (now) => { const t = now ?? performance.now(), w = E.step(Math.min(0.1, (t - (on.last ?? t)) / 1000)); on.last = t; veil.style.opacity = w; if (E.done) veil.remove(); else requestAnimationFrame(on); }; on(); }); }
  }
  function went() { took('left'); risk(null); removeEventListener('keydown', key); canvas.removeEventListener('touchend', thumbOnly); canvas.removeEventListener('mousedown', keepKeys); canvas.removeEventListener('pointerdown', press); canvas.removeEventListener('pointerup', lift); canvas.removeEventListener('pointermove', hover); canvas.style.cursor = ''; sides.go(); G.close(); }
  // (the camera goes from the seat to where the game has it, a little up on the way, so it passes over the table and the chairs and not through them)
  const glideFor = 1.9, was = { p: new THREE.Vector3(), q: new THREE.Quaternion(), fov: 50 }; let gone = 0;
  STAGE.glide = (dt, cam) => { if (gone >= glideFor) return false; gone += dt; const t = Math.min(1, gone / glideFor), k = t * t * t * (t * (t * 6 - 15) + 10), fov = cam.fov; cam.position.lerpVectors(was.p, v.copy(cam.position), k); cam.position.y += Math.sin(Math.PI * k) * 0.35; cam.quaternion.slerpQuaternions(was.q, cam.quaternion.clone(), k); cam.fov = was.fov + (fov - was.fov) * k; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); cam.fov = fov; return true; };
  function leave() { over = true; document.body.classList.remove('slides'); was.p.copy(camera.position); was.q.copy(camera.quaternion); was.fov = camera.fov; const go = queue.splice(0); begin(); for (const fn of go) requestAnimationFrame(fn); STAGE.table?.leave(); G.tags?.dispose(); setTimeout(() => { room.dispose(); beam.dispose(); machine.dispose(); }, 4000); }
  Object.defineProperty(T, 'table', { get: () => STAGE.table }); Object.defineProperty(T, 'done', { get: () => !!begin && !casting && fits() }); Object.assign(T, { deck, STAGE, P, G, saved: SAVED, next: () => on(), back: () => back(), pick: (k) => (deck.slide.picks ? G.pick(P.list()[k]) : choose(k)),
    // (for rigs: where on the page the middle of a choice is, or of 'back', or, where people are picked, of 'take', of what else can be pressed ({ tone: 3 }), or of the k-th person:
    // themselves at the table, or, once they are the one offered, what takes them: a real click or tap goes there)
    where(k) { const same = (q) => JSON.stringify(q) === JSON.stringify(k), id = deck.slide.picks && typeof k === 'number' ? P.list()[k] : null, a = areas.find((q) => (id ? P.id === id && q.k === 'take' : same(q.k))), head = id && !a ? STAGE.table?.head(id) : null; if (!a && !head) return null; if (head) v.fromArray(head).applyMatrix4(plan).project(camera); else v.set(PICTURE.x[0] + (a.x + a.w / 2) * (PICTURE.x[1] - PICTURE.x[0]), PICTURE.y[1] - (a.y + a.h / 2) * (PICTURE.y[1] - PICTURE.y[0]), PICTURE.z).applyMatrix4(plan).project(camera); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H]; },
    scene, camera, renderer, room, beam, draw });

  // ── the first picture ──
  fit(); G.view(0, W, H); paint(true); draw(); took('drawn'); document.body.classList.add('slides'); $('wait').classList.add('gone', 'at-once'); setTimeout(() => { $('wait').style.display = 'none'; }, 300); requestAnimationFrame((t) => { took('shown'); loop(t); setTimeout(more, 0); });
  // ── and what comes after it, one thing at a time ── the pictures of everyone and the rest of the room; the people, made before anything of the game, so that they are there while a
  // hand is still on the slides; then the game. Without them (a file did not come) the choice goes on by the pictures, and main.js makes the two of you
  async function more() {
    // (the programs this browser's games went by last time, begun while the graphics card has nothing else to do: shared/links.js)
    if (Q.get('kept') !== '0') { const L = STAGE.links = makeLinks(renderer.getContext()); if (SAVED) programsKept(makeKept('mathozoic')).then((list) => list && L.ahead(list, () => new Promise((go) => setTimeout(go, 4)))).catch((e) => console.warn('the programs', e)); }
    // (what is heard, straight after the first picture: how risky it is to be is the first thing chosen, before anybody sits there. main.js asks for the same two files and goes on with the same sounds)
    Promise.all([import('./sounds.js?v=20'), import('./settings.js?v=2')]).then(([{ makeSounds }, { openSettings }]) => { STAGE.sounds ||= makeSounds({ you: other(CAST[P.who.partner].body), loud: openSettings().loud, back: SAVED }); took('sounds'); }).catch((e) => console.error(e));
    if (!SAVED) pictures.first(); if (!SAVED) /* ("Welcome back" is only ever seen from your seat, where all there is to see is there) */ openRoom(fetch(WHOLE)).then((all) => STAGE.frame(() => { if (over) return; room.whole(all); G.whole = true; took('whole'); })).catch((e) => console.warn('Mathozoic Island: the rest of the room did not come', e));
    if (!SAVED) try { const [{ makeTable }, { makeTags }] = await Promise.all([import('./table.js?v=19'), import('./nametags.js?v=1')]); if (!over) { G.tags = makeTags({ parent: room.group }); const N = G.table = STAGE.table = makeTable({ renderer, scene, camera, env: room.env, lab: { matrix: plan, heading: at.heading, y: at.y }, looks: P.look, first: () => P.id, turn: () => new Promise((go) => STAGE.frame(() => setTimeout(go, 0))), onHere: (id) => took('here ' + id) }); await N.all; took('everyone'); } } catch (e) { console.error(e); STAGE.table = null; G.table = false; }
    askRest();
    import('./main.js?v=50').catch((e) => window.__oops?.(e.stack || e.message || e));
  }
}
