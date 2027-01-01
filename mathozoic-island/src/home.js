// THE WAY HOME: the radio desk in the machine room, the message that goes through a crack in the wormhole, the answer, and the choice to go or to stay. The game's maker: "The message home needs
// power for the wormhole generator, not a big antenna; the radio desk is the console." "Getting back almost seems kind of unsatisfying in a way ... Maybe it could be optional." So going home is a
// door that stays open both ways, and staying is worth as much. One line in systems.js; its numbers in rules_home.js, its words in letters.js (both stand-ins till he says), its sums in homesum.js.
//   homepage.js  the page and the slides over the desk      homelight.js  the crack, the words that fly, the light that fills in what was sliced      face.js  who speaks from home, in light
//   homejobs.js  the five things they ask for, out on the island, and what they send back      homeroom.js  home itself: the conference room, everyone up out of their chairs
// THE POWER is the power system's (G.of.power: made); till it is there: ?power=N in the address. While the machine is open all the base makes goes into it.
// For looking at it: ?power=26 and ?home=desk (by the desk) | sent (a message sent yesterday) | job:N (N answers sent) | free (all of them) | open (the way open)
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { ghost, makeShade, partOf } from './light.js?v=4';
import { HOME } from './rules_home.js?v=10';
import { READY, ANSWER, ALSO, JOBS, GIFTS, LAST, STAYING, NAMES } from './letters.js?v=2';
import * as SUM from './homesum.js?v=12';
import { tidy, stepOf, cleanWords, contentOf, sentTo, drawnAgain, lets, waysIn } from './homeplain.js?v=11';
import { makeDesk } from './homepage.js?v=10';
import { lowOf } from '../../labs/holo-ui/low.js?v=4';
import { UNIT } from '../../labs/holo-ui/unit.js?v=1';
import { tick, makeWave, makeTear, makeWords } from './homelight.js?v=10';
import { makeFace } from './face.js?v=13';
import { makeJobs } from './homejobs.js?v=12';
import { makeRoom } from './homeroom.js?v=17';
import { has } from '../../labs/holo-ui/type.js?v=3';
import { SCREEN } from '../../labs/wormhole/onpeople.js?v=7';

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ss = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
export async function make(G) {
  const { scene, camera, canvas, input, me, partner, people, view, ways, walls, carry, gather, sounds, building: lab, address, floor } = G, H = HOME, P3 = G.worldOf, touch = () => !!input.touch, upright = () => innerWidth < innerHeight, day = () => ({ day: carry.needs.day, hour: G.isle.hour, light: G.scare?.() === 'friendly' /* (always day) */ });
  const S = tidy(G.had), front = new THREE.Scene(), world = new THREE.Group(); world.name = 'the way home'; scene.add(world);
  // ── the power ──
  const given = address.has('power') ? Math.max(0, Math.round(+address.get('power') || 0)) : null, made = () => (G.of.power ? Math.floor(G.of.power.made()) : given || 0);
  // (it has a switch of its own on the power board; whoever comes to it while it is off, and there is power left, switches it on here. With ?power=N it is on from the start)
  const running = () => (G.of.power ? G.of.power.on('radio') : (given || 0) >= H.power.desk), fits = () => !running() && !!G.of.power?.B.users.has('radio') && G.of.power.short('radio') === 0; let tried = given == null;
  { const T = address.get('home') || '', d = carry.needs.day; if (T) S.door = true; if (/^sent|^job|^free|^open/.test(T)) S.sent ||= { id: 'pizza', text: 'SEND PIZZA', day: d - 1 }; if (/^job|^free|^open/.test(T)) { S.read = true; S.job = T.startsWith('job') ? clamp(+T.slice(4) || 0, 0, JOBS.length) : JOBS.length; } if (T === 'open') S.way = true; S.gifts = sentTo(S); }

  // ── where things are ── the desk's own directions: `out` from the machine to whoever sits at it, `side` to their right
  const D = H.desk, sn = Math.sin(D.turn), cs = Math.cos(D.turn), plan = (o, r, y = 0) => P3([D.at[0] + sn * o + cs * r, y, D.at[1] + cs * o - sn * r]), deskAt = plan(0, 0), standAt = plan(D.stand, 0), mateAt = plan(...[D.mate[1], D.mate[0]]), faces = lab.heading(D.turn + Math.PI), gap = P3([0, 3.5, 0]), eyeAt = plan(D.stand, 0, H.view.eye), lightAt = plan(D.stand - H.view.page, 0, H.view.high), doorAt = P3([H.door.at[0], 0, H.door.at[1] - 0.1]);
  const toward = (from, to, q = new THREE.Quaternion(), M = new THREE.Matrix4()) => q.setFromRotationMatrix(M.lookAt(from, to, UP)), UP = new THREE.Vector3(0, 1, 0), RIGHT = new THREE.Vector3().subVectors(plan(0, 1), deskAt).normalize();

  // ── the desk ── his own model (assets/home/radiodesk.glb), in the light of the room it stands in; its lamps and its screen are lit from its own picture, where that is bright and coloured
  const desk = (await new GLTFLoader().loadAsync(new URL('../assets/home/radiodesk.glb', import.meta.url).href)).scene, lamp = { value: 0 }; desk.position.copy(deskAt); desk.rotation.y = lab.heading(D.turn); desk.scale.setScalar(D.size); desk.name = 'radio desk';
  desk.traverse((o) => { if (!o.isMesh) return; const m = o.material; o.castShadow = o.receiveShadow = false; m.onBeforeCompile = (sh) => { sh.uniforms.uLamp = lamp; sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uLamp;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n{ vec3 q = diffuseColor.rgb; float hi = max( q.r, max( q.g, q.b ) ), lo = min( q.r, min( q.g, q.b ) ), own = smoothstep( 0.10, 0.42, hi - lo ) * smoothstep( 0.10, 0.4, hi ); totalEmissiveRadiance += q * own * uLamp; }'); }; m.customProgramCacheKey = () => 'radio desk'; });
  const deskShade = makeShade({ root: desk }, lab.lit); deskShade.set({ share: 0, dark: 1 }, { env: 0.35, secs: 0 }); world.add(desk);
  { const g = new THREE.BoxGeometry(D.half[0] * 2, 1.15, D.half[1] * 2).translate(0, 0.575, 0).applyMatrix4(new THREE.Matrix4().compose(deskAt, desk.quaternion, new THREE.Vector3(1, 1, 1))); walls.add('radio desk', { solid: [g], up: [], when: () => lab.S.after }); }
  const wave = makeWave({ w: 1.25, h: 0.26 }); wave.mesh.position.copy(plan(-0.12, 0, 1.36)); wave.mesh.quaternion.copy(toward(eyeAt, wave.mesh.position)); world.add(wave.mesh);
  const tear = makeTear(); tear.mesh.position.copy(gap).lerp(eyeAt.clone().setY(gap.y), 0.1); world.add(tear.mesh);
  if (S.door) lab.openDoor('machine', true);

  // ── what stands over it ──
  let desks = null, shape = ''; const shapeNow = () => `${upright()}${touch()}${innerHeight < 560 && innerWidth > innerHeight ? innerWidth + 'x' + innerHeight : ''}`; const small = () => { const Z = lowOf(innerWidth, innerHeight, { top: 0, high: 364 }); if (!Z) return null; const at = low.clone(), up = new THREE.Vector3(0, 1, 0).applyQuaternion(toward(eyeAt, at)); return { ...Z, W: innerWidth, H: innerHeight, at, up, s: 2 * at.distanceTo(eyeAt) * Math.tan(H.view.fov.page[0] * Math.PI / 360) / innerHeight }; };
  const over = () => { const k = shapeNow(); if (k === shape) return desks; shape = k; const was = desks, little = small(); desks = makeDesk({ tall: upright(), touch: touch(), low: little }); for (const p of [desks.page, desks.sheet]) { p.group.position.copy(lightAt); p.group.quaternion.copy(toward(eyeAt, lightAt)); front.add(p.group); } if (little) desks.page.group.quaternion.copy(toward(eyeAt, little.at)); else desks.page.group.scale.setScalar(H.view.s); desks.sheet.group.scale.setScalar(H.view.sheet[upright() ? 1 : 0]); if (was) { was.dispose(); const up = drawnAgain(J?.kind); if (up === 'slide') showSlide(); else if (up === 'page') showPage(); } if (face) seat(); return desks; };
  let face = null, facing = null; const seat = () => { const u = upright(); face.place(lightAt.clone().addScaledVector(RIGHT, u ? 0 : 0.45).setY(lightAt.y - 1.56 + H.view.face[u ? 1 : 0]).lerp(eyeAt.clone().setY(lightAt.y - 1.56 + H.view.face[u ? 1 : 0]), 0.09), lab.heading(D.turn) - (u ? 0 : 0.2), H.view.cut[u ? 1 : 0]); };
  const comeFace = () => facing ||= makeFace({ lib: people.lib }).then((f) => { face = f; front.add(f.group); seat(); if (J?.kind === 'slides') f.show(!!J.list[J.i].face); return f; }, (e) => { console.error(e); });

  // ── the view ── it glides over to the desk and back; while it is there it is ours
  const cam = { k: 0, on: false, pos: new THREE.Vector3(), q: new THREE.Quaternion(), fov: 60, to: { pos: eyeAt, look: lightAt, fov: 56 }, fresh: true }, Q = new THREE.Quaternion(), V = new THREE.Vector3(), V2 = new THREE.Vector3(), baseFov = () => (upright() ? 80 : 66);
  const fovOf = (what) => H.view.fov[what][upright() ? 1 : 0], low = plan(D.stand - H.view.page, 0, H.view.low), look = (what, at = low, from = eyeAt) => { cam.to = { pos: from, look: at, fov: fovOf(what), what }; };
  function eye(dt) {
    // (just through the way home: the view stands in the room, on you and on whoever waits; then it goes behind you)
    const F = J ? null : room.firstView(); if (F) { cam.on = true; cam.to = { pos: F.pos, look: F.look, what: 'home' }; if (F.fresh) { cam.k = 1; cam.fresh = true; } } else if (cam.to.what === 'home' && !J) cam.on = false;
    cam.k = clamp(cam.k + (cam.on ? dt : -dt) / H.view.secs); if (cam.k <= 0) { if (!cam.fresh) { cam.fresh = true; camera.fov = baseFov(); camera.updateProjectionMatrix(); } return; }
    toward(cam.to.pos, cam.to.look, Q); const f = fovOf(cam.to.what || 'page'); if (cam.fresh) { cam.fresh = false; cam.pos.copy(cam.to.pos); cam.q.copy(Q); cam.fov = f; } else { const r = 1 - Math.exp(-dt * 2.6); cam.pos.lerp(cam.to.pos, r); cam.q.slerp(Q, r); cam.fov += (f - cam.fov) * r; }
    const k = ss(cam.k), b = baseFov(), fov = b + (cam.fov - b) * k; camera.position.lerp(cam.pos, k); camera.quaternion.slerp(cam.q, k); if (Math.abs(camera.fov - fov) > 1e-3) { camera.fov = fov; camera.updateProjectionMatrix(); } camera.updateMatrixWorld(); ghost(me.c, cam.to.what === 'home' ? Math.max(view.body, k) : Math.min(view.body, 1 - ss(cam.k * 1.6)));
  }

  // ── what is going on ── J: { kind: 'page' | 'slides' | 'crack' | ... }, or null: you are your own
  let J = null, typing = null, quiet = 0; const fill = (t) => String(t).replace(/\{(\w+)\}/g, (_, k) => ({ me: people.two.me.name, mate: people.name, base: S.name || 'New Lab', way: H.power.way })[k] ?? ''), older = () => !gather.math || G.grade() >= 20;
  const step = () => stepOf(S, day()), letters = () => [{ id: 'first', text: 'The first answer' }, ...JOBS.slice(0, S.job).map((j) => ({ id: j.id, text: j.ask.big.replace(/[?,].*$/, '') })), ...(S.stays ? [{ id: 'stays', text: 'You are staying' }] : [])];
  const state = () => ({ page: J?.page || 'main', step: step(), light: day().light, have: made(), job: JOBS[S.job]?.id, does: jobs.does(), ready: !!jobs.done(), sent: S.sent?.text, wayOpen: S.way, name: S.name, typed: typing, letters: letters() });
  const showPage = () => { over().show(contentOf(state())); }, showSlide = () => { const s = J.list[J.i]; over().paint({ slide: s, nr: J.i + 1, of: J.list.length, old: older(), words: fill, picture: s.picture || null }); face?.show(!!s.face); };
  function sit(kind, more = {}) { over(); const was = J; J = { kind, t: 0, ...more }; if (!was) { view.yaw = faces; cam.on = true; canvas.style.cursor = ''; } return J; }
  function rise() { if (J?.kind === 'ask') gather.ask.shut(); J = null; typing = null; box?.blur(); desks?.hide(); face?.show(false); cam.on = false; canvas.style.cursor = ''; if (S.stays && !jobs.gifts.made.board) jobs.gifts.board(true); G.saved(); }
  function page(name = 'main') { sit('page', { page: name }); look('page'); face?.show(false); showPage(); }
  function slides(list, then) { sit('slides', { list, i: 0, then }); look('slide'); if (list.some((s) => s.face)) comeFace(); sounds.play('card opens'); showSlide(); }
  function on() { if (room.inside && !J) return room.next(); if (J?.kind !== 'slides' || J.t < 0.35) return; J.t = 0; sounds.play('card opens'); if (J.i < J.list.length - 1) { J.i++; showSlide(); } else { const then = J.then; face?.show(false); then ? then() : rise(); } }
  // one question, about this very thing; math off: none. what is right goes on
  function question(q, then) { if (!gather.math || !q) return then(); const wasPage = J?.page; sit('ask', { q, page: wasPage }); look('page'); desks.hide(); sounds.play('card opens'); gather.ask.open({ at: lightAt.clone().addScaledVector(RIGHT, upright() ? 0 : -0.5).setY(lightAt.y - 1), up: 1.02, wide: 0, who: () => null, to: { x: me.pos.x, z: me.pos.z }, q, pick: (i, how) => sounds.play(how.right ? 'right' : 'wrong'), left: () => { sounds.play('card shuts'); if (J?.kind === 'ask' && J.q === q) page(wasPage || 'main'); }, done: () => { sounds.play('card shuts'); if (J?.kind === 'ask' && J.q === q) then(); } }); }

  // ── the crack ── the machine run small: see rules_home.js crack. o: { words, gift, then }
  const tearLook = tear.mesh.position.clone().setY(tear.mesh.position.y - 0.12); function crack(o) {
    const C = o.words ? H.crack : { ...H.crack, ...H.theirs }, tall = upright(), f = fovOf('crack') * Math.PI / 360, wide = 2 * H.view.words * Math.tan(f) * innerWidth / innerHeight * 0.8, W = o.words ? makeWords(o.words) : null; desks.hide(); face?.show(false); sit('crack', { ...o, W, C, tail: o.gift ? C.gift : C.holds, open: 0, snap: 0 });
    const dir = V.subVectors(gap, eyeAt), flat = Math.hypot(dir.x, dir.z), up = tall ? 0.12 : 0.19; if (W) { const size = Math.min(1.7, wide / W.wide); W.mesh.position.copy(eyeAt).addScaledVector(dir.clone().setY(0).normalize(), H.view.words).setY(eyeAt.y + H.view.words * up - 0.1 * size / 2); W.mesh.scale.setScalar(size); W.mesh.quaternion.copy(toward(eyeAt.clone().setY(W.mesh.position.y), W.mesh.position)); world.add(W.mesh); W.to(tear.mesh.position); W.come(0); W.run(-1); }
    J.aim = new THREE.Vector3(gap.x, eyeAt.y + flat * (tall ? 0.24 : 0.265), gap.z); look('crack', J.aim); if (W) G.of.power?.want?.('message', true); J.hum = sounds.play('charge', { k: 0.5 }); sounds.play('power on', { k: 0.7 }); quiet = 0;
  }
  function cracks(dt) {
    const C = J.C, W = J.W, t = J.t, open = C.climb, go = open + C.first, away = go + (W ? W.secs : 0), shut = away + J.tail, end = shut + C.snap + C.sinks; if (W) { W.come(clamp((t - 0.4) / 0.9)); W.run(t - go); }
    const k = t < shut ? C.most * (0.12 * ss(t / 0.8) + 0.88 * ss(t / C.climb)) : C.most * (1 - ss((t - shut) / C.sinks)); lab.crack(k, 0); J.open = t < open ? 0 : t < shut ? ss((t - open) / C.opens) * (1 + 0.05 * Math.sin(t * 23)) : 1 - ss((t - shut) / C.snap); J.snap = t > shut + C.snap * 0.6 ? clamp((t - shut - C.snap * 0.6) / 0.6) : 0; tear.set(J); tear.face(camera); if (t > (W ? go + 0.55 : open - 0.5) && t < shut) { cam.to.what = 'tear'; look('tear', tearLook); } else if (t > shut + 0.8 && cam.to.what === 'tear') look('crack', J.aim);
    if (t > open - 0.1) { sounds.keep('home hums', 'tear hums', { at: gap, k: clamp(J.open) }); if (J.hum) { sounds.stop(J.hum, 0.8); J.hum = null; } } if (W && t > go && !J.went) { J.went = true; sounds.play('message sent', { at: gap, k: 1.6 }); } if (t > open + 0.35 && !J.said) { J.said = true; sounds.say?.('look at that', { at: partner.pos }); } if (t > shut && !J.shut) { J.shut = true; sounds.play('power off', { k: 0.6 }); } if (J.snap && !J.cracked) { J.cracked = true; sounds.play('tear shuts', { at: gap }); }
    if (J.gift) jobs.comes(dt, { gift: J.gift, t: t - away, secs: C.gift, from: tear.mesh.position, to: V2.copy(eyeAt).lerp(gap, 0.24) }); if (t >= end) { lab.crack(null); tear.set({}); W?.dispose(); if (W) G.of.power?.want?.('message', false); const then = J.then; J.W = null; then(); }
  }
  // THE WAY HOME: the same machine, higher; and this time the light does not stop at the gap
  function openWay() { desks.hide(); face?.show(false); sit('way', { W: null }); look('page', new THREE.Vector3(gap.x, eyeAt.y + 0.9, gap.z)); G.of.power?.want?.('home', true); J.hum = sounds.play('charge', { k: 0.8 }); sounds.play('power on'); room.prepare(); }
  function ways2(dt) {
    const C = H.way, t = J.t, g = t - C.climb, full = C.climb + C.grows + C.holds, blink = (at) => Math.max(0, 1 - Math.abs(t - at) / 0.3); lab.crack(t < full ? C.most * ss(t / C.climb) : C.most * (1 - ss((t - full) / 1.6)), 0.55); if (t > C.climb * 0.9 && !J.out) sounds.keep('home hums', 'lab hums', { at: gap, k: 1.4 });
    if (g > 0 && t < full) { room.grow(g); if (!J.went) { J.went = true; sounds.say?.('look at that', { at: partner.pos }); sounds.play('message sent', { at: gap, k: 2 }); } }
    // (the ball of light goes over you; then all of it is seen from outside, up in the air: what was sliced away is drawn in again; and back to the desk)
    room.wash(Math.max(0.85 * blink(C.climb + C.over), blink(full))); if (g > C.over && !J.out) { J.out = true; const p = room.pose(); cam.to = { pos: p.pos, look: p.look, what: 'way' }; cam.fresh = true; room.sees('isle'); } if (g > C.over + 0.7 && !J.shot) { J.shot = true; room.outside(); } if (t > full && !J.back) { J.back = true; look('page', new THREE.Vector3(gap.x, eyeAt.y + 0.9, gap.z)); cam.fresh = true; J.t = full; room.sees('home'); }
    if (t > full + 1.7) { lab.crack(null); room.wash(0); room.open(true); G.of.power?.want?.('home', false); G.saved(); page('way'); }          // (opening it takes the power; that it stays open takes none)
  }
  function send(id, text) { S.sent = { id, text, day: carry.needs.day, hour: G.isle.hour }; S.read = false; G.saved(); }

  // a small message with what they asked for: it goes, their thanks come, with something in a parcel; then the next thing they ask for
  function reply() {
    const j = JOBS[S.job], next = JOBS[S.job + 1], G1 = GIFTS[j.gift], pic = j.id === 'trex' ? jobs.picture() : null; crack({ words: j.word, gift: j.gift, then: () => { jobs.take(); S.job++; jobs.give(j.gift, true); G.saved(); slides([{ ...j.thanks, face: true, picture: pic }, { big: G1.name, lines: [G1.does], more: '' }, ...(next ? [{ ...next.ask, face: true }] : LAST)], () => page()); } });
  }
  // ── a thing pressed ──
  const sumFor = (need, what, title) => (made() >= need ? SUM.left : SUM.more)({ have: made(), need, grade: G.grade(), what, title });
  function press(id) {
    if (!id || J?.kind !== 'page') return; sounds.play('card opens'); const [a, b] = id.split(':');
    if (id === 'back') return page(); if (id === 'way') return page('way'); if (id === 'letters') return page('letters'); if (id === 'untype') { typing = null; box?.blur(); return showPage(); } if (id === 'write') return type(); if (id === 'done') return written();
    if (id === 'send') return jobs.done() ? question(SUM.job(JOBS[S.job].id, jobs.facts(), G.grade()), reply) : showPage();
    if (id === 'open') return question(SUM.way({ have: made(), need: H.power.way, grade: G.grade() }), openWay); if (id === 'stay') return page('names'); if (a === 'name') return named(NAMES[+b]);
    if (a === 'say') { const r = READY.find((q) => q.id === b); return say(r.id, r.text); } if (a === 'read') return again(b);
  }
  const say = (id, text) => question(sumFor(H.power.message, 'The message', 'Send the message'), () => { send(id, text); crack({ words: text, then: () => { page(); quiet = 2.6; } }); });
  // staying: the lab gets its name, and a board with it by the way in. (It can have another name later: only the board is new then)
  function named(t) { const first = !S.stays; S.name = t; S.stays = true; G.saved(); const put = () => { jobs.gifts.board(true); page('main'); }; first ? slides(STAYING, () => crack({ words: null, gift: 'board', then: put })) : put(); }
  const answer = () => ANSWER.map((s) => (s.also ? ALSO[S.sent?.id] || ALSO.own : s)), read = () => { jobs.gifts.ahead(() => { if (J?.kind === 'slides' && J.list[J.i].picture) showSlide(); }); slides([...answer(), { ...JOBS[0].ask, face: true }], () => { S.read = true; S.gifts = sentTo(S); G.saved(); crack({ words: null, gift: 'photo', then: () => { jobs.give('photo', true); slides([{ big: GIFTS.photo.name, lines: [GIFTS.photo.does], picture: jobs.gifts.photo }], () => page()); } }); }); }, again = (id) => { const j = JOBS.find((q) => q.id === id), list = id === 'first' ? answer() : id === 'stays' ? STAYING : j ? [j.ask, j.thanks] : null; if (list) slides(list.map((s) => ({ ...s, face: true })), () => page('letters')); };
  function use(t) {
    if (t.job || t.gift) return jobs.use(t);          // (what they asked for, out on the island, and what they sent)
    if (t.kind === 'home door') { S.door = true; lab.openDoor('machine', true); sounds.play('pushed', { at: V.copy(doorAt).setY(doorAt.y + 1.1).clone() }); G.saved(); return; }
    if (!running()) { if (!fits() || !G.of.power.want('radio', true)) { sounds.play('switch', { at: deskAt }); carry.word(`The radio desk needs ${H.power.desk} power`, 3); return; } }
    const s = step(); if (s === 'calling') return read(); page(); const miss = s === 'quiet' && SUM.short(made(), H.power.message); if (miss && gather.math && S.asked !== carry.needs.day + ':' + made()) J.asks = 1.5;
  }

  // ── words of your own ── the page shows them; a field nobody sees takes the letters, and only once its button is pressed (no keyboard comes up by itself)
  let box = null; function type() {
    if (!box) { box = document.createElement('input'); Object.assign(box, { type: 'text', autocomplete: 'off', spellcheck: false, className: 'mi-typed', enterKeyHint: 'done' }); box.setAttribute('aria-label', 'Your words'); document.body.append(box); box.addEventListener('input', () => { if (typing == null) return; typing = J?.page === 'names' ? box.value.replace(/\s+/g, ' ').trimStart().split('').filter(has).join('').slice(0, H.nameLongest) : cleanWords(box.value); if (box.value !== typing) box.value = typing; showPage(); }); box.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') written(); else if (e.key === 'Escape') { typing = null; box.blur(); showPage(); } }); }
    typing = ''; box.value = ''; box.maxLength = H.longest; showPage(); box.focus({ preventScroll: true });
  }
  function written() { const t = (typing || '').trim(), names = J?.page === 'names'; if (!t) return; typing = null; box.blur(); if (names) named(t); else say('own', t); }

  // ── what one can press on it ──
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(); function under(e, pad) { if (!desks || !J) return null; const b = canvas.getBoundingClientRect(); ndc.set((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2); ray.setFromCamera(ndc, camera); for (const P of [desks.page, desks.sheet]) { const m = P.meet(ray); if (m) return { P, r: P.at(m.x, m.y, pad) }; } return null; }
  canvas.addEventListener('pointermove', (e) => { if (!J || e.pointerType === 'touch' || (J.kind !== 'page' && J.kind !== 'slides')) return; const h = under(e, 4); desks.page.setHot(h?.P === desks.page ? h.r?.id || null : null); canvas.style.cursor = h?.r ? 'pointer' : ''; });
  // (a click over the page is the page's; the mouse is let go again as it is lifted: a tap, not a drag)
  let down = null; canvas.addEventListener('pointerdown', (e) => { down = J && (J.kind === 'page' || J.kind === 'slides') ? [e.clientX, e.clientY] : null; if (!down) return; if (e.pointerType === 'touch') input.touch = true; const h = under(e, e.pointerType === 'touch' ? 10 : 4); if (!h) { if (J.kind === 'page' && J.t > 0.6 && typing == null) { e.stopImmediatePropagation(); rise(); } return; } if (!h.r) return; e.stopImmediatePropagation(); if (h.r.on) on(); else if (h.r.opt) { press(h.r.opt); if (typing != null) e.preventDefault(); /* (a tap's own mouse press comes after it, and would take the keys from the box again) */ } else if (h.r.id === 'write' && typing != null) { e.preventDefault(); box.focus({ preventScroll: true }); } }, true);

  // ── with everyone else's ── (gather.js `more`: what is here, its sign, how you are walked, where your partner stands)
  const jobs = makeJobs({ G, S, world, front, saved: () => G.saved() }), near = (x, z, p) => Math.hypot(x - p.x, z - p.z), door = () => ({ kind: 'home door', id: 'machine door', x: doorAt.x, z: doorAt.z, r: 0.5, reach: H.door.reach, last: 0, use: true, by: M }), deskThing = () => ({ kind: 'radio desk', id: 'radio desk', x: deskAt.x, z: deskAt.z, r: 0.55, reach: D.reach, last: -0.2, use: true, by: M });
  const M = {
    use, here(p, out) { if (J || !lab.S.after) return; const [px, pz] = G.planOf(me.pos); if (!S.door && near(doorAt.x, doorAt.z, p) < 3.4 && pz < -5.8) out.push(door()); if (Math.abs(px) < 6 && Math.abs(pz) < 6 && near(deskAt.x, deskAt.z, p) < 3.2) out.push(deskThing()); jobs.here(p, out, M); },
    sign(t, s) { if (t.kind === 'home door') { s.text = 'Open the door'; s.at = V.copy(doorAt).setY(doorAt.y + 1.25).clone(); return s; } if (t.job || t.gift) return jobs.sign(t, s); s.at = plan(0.1, 0, 1.32); if (!running() && fits()) s.text = 'Switch on the radio'; else if (!running()) { s.text = 'Needs power: ' + H.power.desk; s.dull = true; } else s.text = step() === 'calling' ? 'Answer the radio' : 'Radio desk'; return s; },
    get busy() { return !!J || room.busy; }, get page() { return !!desks?.low && J?.kind === 'page'; },      // (on a phone on its side it is as wide as the screen: the round buttons go: gather.js)
    before(dt, o, push) {
      const go = room.before(dt, o); if (go) return go; if (!J) return null; if (push && J.t > 0.5 && (J.kind === 'page' || J.kind === 'ask' || (J.kind === 'slides' && !J.held)) && typing == null) { rise(); return o; }
      const dx = standAt.x - me.pos.x, dz = standAt.z - me.pos.z, d = Math.hypot(dx, dz); if (d > 0.14 && J.t < 2.5) return { ...o, move: { x: 0, y: 1, mag: clamp(d * 0.9, 0.35, 0.7) }, run: false, yaw: Math.atan2(dx, dz) }; return { ...o, move: { x: 0, y: 0, mag: 0 }, run: false, yaw: faces, face: faces };
    },
    mate(dt) { const q = room.mate(dt); if (q) return q; if (!J) return null; const d = Math.hypot(mateAt.x - partner.pos.x, mateAt.z - partner.pos.z); if (d > 0.2 && d < 9) return { to: [mateAt.x, mateAt.z], v: Math.min(2, 0.5 + d * 1.3), face: faces, look: null }; return { to: null, v: 0, face: faces, look: J.kind === 'crack' || J.kind === 'way' ? gap : lightAt }; },
  };
  const room = makeRoom({ G, S, world, front, fill }); jobs.gifts.board(false); gather.more.push(M);
  // (a page shut while the machine ran left it switched on, and it took its power from then on for nothing: with a game that is opened the machine is always still)
  for (const id of ['message', 'home']) G.of.power?.want?.(id, false);

  let called = 0, blink = 0; const home = {
    // (home calls and nobody has answered; the way to the desk for somebody out there, orders.js; is its door open)
    get calls() { return step() === 'calling' && running(); }, get asks() { return step() === 'job'; }, waysIn: () => waysIn(G.planOf(me.pos)).map((w) => [w.end, w.by].map(([x, z]) => { const q = P3([x, 0, z]); return [q.x, q.z]; })), get doorOpen() { return S.door; },
    glow: 1, S, room, jobs, get busy() { return !!J || room.busy || room.inside; }, get at() { return J; }, page, press, use, power: { made, running }, desks: () => desks, cam, tear, step: null, crack, lab,
    keys() {
      if (room.inside && !J) { if (input.tap('KeyE') | input.tap('Enter') | input.tap('Space')) room.next(); for (const k of ['KeyB', 'KeyM']) input.tap(k); return; } if (!J) return; const go = input.tap('KeyE') | input.tap('Enter') | input.tap('Space'), out = input.tap('Escape'); if (J.kind === 'ask') return; for (const k of ['KeyV', 'KeyI', 'KeyM', 'KeyP', 'KeyB', 'Tab']) input.tap(k); if (J.kind === 'crack' || J.kind === 'way') return;
      if (J.kind === 'slides') { if (go) on(); else if (out && !J.held) rise(); return; } if (out) { if (typing != null) { typing = null; showPage(); } else if (J.page && J.page !== 'main') page(); else rise(); return; }
      for (let i = 1; i <= 9; i++) if (input.tap('Digit' + i) | input.tap('Numpad' + i)) { const id = desks.pick(i); if (id) return press(id); } for (const [k, d] of [['ArrowDown', 1], ['ArrowUp', -1], ['ArrowRight', 1], ['ArrowLeft', -1]]) if (input.tap(k)) desks.move(d); if (go) { const id = desks.lit; if (id) press(id); else if (!desks.content?.options.length && J.t > 0.4) rise(); }
    },
    step(dt) {
      tick(dt); if (!tried && G.of.power?.B?.users?.has('radio')) { tried = true; G.of.power.want('radio', true); } const s = step(), lit = running(), call = s === 'calling' && lit, p = me.pos, d = near(deskAt.x, deskAt.z, p), inside = d < 14; blink += dt; lamp.value += ((lit ? 1.5 + (call ? 1.4 * Math.max(0, Math.sin(blink * 5)) : 0) : 0) - lamp.value) * (1 - Math.exp(-dt * 6)); { const at = inside && lab.S.after ? H.glow.k * lamp.value / 1.5 + (call ? H.glow.call * Math.max(0, Math.sin(blink * 5)) : 0) : 0, q = H.glow.at; SCREEN.value.set(D.at[0] + sn * q[0] + cs * q[1], q[2], D.at[1] + cs * q[0] - sn * q[1], at * home.glow); } wave.set({ on: lit ? (J && J.kind !== 'page' ? 0.25 : 1) : 0, call: call ? 1 : 0 });
      if (lit && inside && J?.kind !== 'crack' && J?.kind !== 'way') sounds.keep('home radio', 'radio', { at: deskAt, k: J ? 0.35 : call ? 1 : 0.8 }); if (call && d < 60 && (called -= dt) <= 0) { called = 45; carry.word('The radio is calling', 4); sounds.say?.('did you hear that', { at: partner.pos }); }
      if (d < 9 && (s === 'calling' || J)) comeFace();
      if (J) { J.t += dt; if (J.kind === 'crack') cracks(dt); else if (J.kind === 'way') ways2(dt); else if (J.kind === 'page') { if (quiet > 0) quiet -= dt; showPage(); if (J.asks && (J.asks -= dt) <= 0) { J.asks = 0; const have = made(); question(SUM.more({ have, need: H.power.message, grade: G.grade() }), () => { S.asked = carry.needs.day + ':' + have; G.saved(); page(); }); } } }
      if (shape && shapeNow() !== shape) over(); jobs.step(dt, s); room.step(dt); desks?.update(dt); face?.step(dt, { look: eyeAt, speak: J?.kind === 'slides' && J.t < 3.4 }); eye(dt); room.shots(); if (cam.k > 0 && gather.ask.card.group.visible) gather.ask.update(0, camera, { W: innerWidth / UNIT.k, H: innerHeight / UNIT.k, touch: touch(), top: upright() ? 56 : 0 });
    },
    draw(r) { jobs.draw(r); if (!jobs.busyPrint() && !room.veiled() && (!desks || !(desks.page.group.visible || desks.sheet.group.visible || face?.group.visible))) return; const a = r.autoClear; r.autoClear = false; r.clearDepth(); r.render(front, camera); r.autoClear = a; },
    // the view from above is wanted (P): a page, a slide, a question here is put away at once, and the view is behind you again; while the machine runs, on the way through and at home there is none (holds)
    get holds() { return lets({ kind: J?.kind, inside: room.inside, crossing: room.busy }) === 'hold'; },
    aside() { if (lets({ kind: J?.kind, inside: room.inside, crossing: room.busy }) !== 'shut') return false; rise(); cam.k = 0; cam.fresh = true; camera.fov = baseFov(); camera.updateProjectionMatrix(); ghost(me.c, view.body); return true; },
    plain: () => ({ ...S }),
  };
  return home;
}
