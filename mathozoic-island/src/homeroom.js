// THE WAY HOME, AND HOME: once the machine has power enough it makes the whole ball again. What was sliced away is filled in with light, room by room; and where the conference room was cut there is
// the ball's own skin to walk through. On the other side is that same room, whole, the lamps on, everyone getting up out of their chairs, and the big screen. The way stays open: one walks through
// it to and fro as often as one likes, and nothing on the island is touched by it (the same lab, labs/wormhole/lab.js setAfter, before and after). He: "I like the way everything is sliced around the sphere."
//   const R = makeRoom({ G, S, world, front, fill })      fill(text): the words' {me}, {mate}, ... filled in
//   R.grow(k)   0..1: the light goes out from the gap and fills in what is gone (home.js, while the machine runs)      R.open(fresh)   from now on it is there
//   R.inside    you are at home      R.busy      a step through it, just now      R.before, R.mate   as gather.js asks      R.step(dt), R.keys()
import * as THREE from 'three';
import { makeCrew } from '../../pi-nebula/kit/crew.js';
import { STAND } from '../../pi-nebula/src/player.js';
import { SIT, leanOf } from '../../pi-nebula/src/seatsteps.js';
import { settle } from './people.js?v=7';
import { EVERYONE, CAST, recipeOf } from './cast.js?v=2';
import { makeShade, partOf } from './light.js?v=3';
import { LOOKS, SHEET } from './slidepaint.js?v=2';
import { HOME } from './rules_home.js?v=1';
import { welcome } from './homeplain.js?v=1';
import { makeFill, makeFilm } from './homelight.js?v=1';

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ss = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
export function makeRoom({ G, S, world, front, fill }) {
  const { scene, camera, renderer, me, partner, people, view, sounds, carry, isle, building: lab, gather } = G, R = HOME.way, P3 = G.worldOf, B = lab.S.ball, V = new THREE.Vector3();
  const inPlan = new THREE.Group(); inPlan.matrixAutoUpdate = false; inPlan.matrix.copy(lab.root.matrixWorld); world.add(inPlan); let made = null, light = 0, lit = 0, reach = 0, busy = null, veil = 0, was = null, home = null, on = false, slidesAt = -1, slideT = 0, cards = null, base = null, idle = 0;
  function make() { if (made) return made; const F = makeFill(lab.shapes.before.shade, B), box = { x: [-5.96, 5.96], y: [0.02, R.high] }, S1 = makeFilm(B, { ...box, side: -1 }, false); inPlan.add(F.mesh, S1.mesh); return made = { F, film: S1 }; }
  // (a soft light over everything while one goes through: the lab's own pale blue, never white)
  const over = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: { uK: { value: 0 }, uT: { value: 0 } }, transparent: true, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 vU; void main() { vU = position.xy; gl_Position = vec4( position.xy, 0.0, 1.0 ); }',
    fragmentShader: 'varying vec2 vU; uniform float uK, uT; void main() { float r = length( vU ), ring = pow( 0.5 + 0.5 * sin( 26.0 * pow( r + 0.05, 0.6 ) - uT * 9.0 ), 3.0 ); vec3 c = mix( vec3( 0.20, 0.45, 0.72 ), vec3( 0.62, 0.86, 1.0 ), 0.35 * ring + 0.5 * exp( - r * 1.7 ) ); gl_FragColor = vec4( c, uK * ( 0.9 + 0.1 * ring ) ); }' })); over.frustumCulled = false; over.renderOrder = 90; over.visible = false; front.add(over);

  // ── everyone ── the five who stayed at home: made one at a time while the way opens, in the chairs they sat in, and up out of them as you come in
  const crowd = []; let making = null; const places = lab.places(), at = P3, heading = lab.heading;
  function gatherCrowd() {
    return making ||= (async () => { const ids = EVERYONE.filter((id) => id !== people.two.me.id && id !== people.two.partner.id), floor = places.way[0].y; for (const id of ids) { const c = await makeCrew(people.lib, recipeOf(id)); c.root.visible = false; scene.add(c.root); const s = settle(c, id, EVERYONE.indexOf(id), { seats: places.seats, floor, floorAt: (x, z, top, drop) => G.walls.floorAt(x, z, top, drop), at, heading }); s.floor = floor; s.wait = 0.5 + crowd.length * 0.42 + Math.random() * 0.2; const sh = makeShade(c, lab.lit); sh.set(partOf({ inside: true, power: true }), { env: 3, secs: 0 }); crowd.push(s); for (let i = 0; i < 6; i++) await new Promise((r) => requestAnimationFrame(r)); } })().catch((e) => console.error(e));
  }
  const step = { move: 'rise', secs: SIT.rise }; function person(s, dt, eyes) {
    const M = s.moves; s.t2 = (s.t2 || 0) + dt; if (!s.sits || s.t2 < s.wait) { if (s.sits || !s.up2) return s.step(dt, { look: eyes, do: !s.sits && s.t2 > 1.2 && s.t2 < 6 ? 'speak' : null }); }
    if (!s.up2) { s.up2 = { t: 0, from: s.at.clone().setY(s.floor), h: s.heading + s.turned }; s.to = s.up2.from.clone().add(V.set(Math.sin(s.heading) * 0.2, 0, Math.cos(s.heading) * 0.2)); s.aim = s.look.clone(); M.sitting = false; M.talk = null; M.hold = null; M.bow = 0; s.c.play(STAND, { fade: SIT.rise * 0.8, speed: 0.84 + (s.id.charCodeAt(1) % 5) * 0.05 }); }
    // (up over their feet, then round toward you, a little each)
    const U = s.up2; U.t += dt; const u = Math.min(1, U.t / SIT.rise), e = ss(u), want = Math.atan2(eyes.x - s.to.x, eyes.z - s.to.z), d = Math.atan2(Math.sin(want - U.h), Math.cos(want - U.h)); s.c.root.position.lerpVectors(U.from, s.to, e); M.lean = u < 1 ? leanOf(step, u) : 0; if (M.bed) { M.bed.legs = M.bed.footK = 1 - ss(u / 0.8); if (u >= 0.8) M.bed = null; }
    if (u > 0.7 && Math.abs(d) > 0.5) U.h += Math.sign(d) * Math.min(Math.abs(d) - 0.5, dt * 1.6); s.c.root.rotation.set(0, U.h, 0); s.aim.lerp(eyes, 1 - Math.exp(-dt * 6)); M.look = s.aim; s.c.lookAt?.(s.aim); M.stand = u; M.talk = U.t > 1.4 + s.wait && U.t < 5 ? 'speak' : null; s.c.update(dt);
  }

  // ── the big screen ── the opening's own look: deep blue, the wormhole's rings behind white letters
  const FONT = '"Segoe UI", system-ui, -apple-system, Roboto, "Helvetica Neue", Arial, sans-serif'; let back = null; const sheets = [0, 1].map(() => null);
  function paint(s) {
    const [w, h] = SHEET, i = slidesAt % 2, q = sheets[i] ||= (() => { const c = document.createElement('canvas'); [c.width, c.height] = SHEET; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return { c, t }; })(), g = q.c.getContext('2d'), L = LOOKS.A; if (!back) { back = document.createElement('canvas'); [back.width, back.height] = SHEET; L.back(back.getContext('2d')); } g.drawImage(back, 0, 0);
    const put = (t, x, y, px, c, bold, wide) => { g.font = `${bold ? 600 : 400} ${px}px ${FONT}`; const m = g.measureText(t).width; if (m > wide) g.font = `${bold ? 600 : 400} ${px * wide / m}px ${FONT}`; g.fillStyle = c; g.textAlign = 'left'; g.fillText(t, x, y); }, pic = s.picture && base, wide = pic ? 640 : 1040, lines = (s.lines || []).map(fill), y0 = pic ? 380 : 390 - lines.length * (lines.length > 3 ? 42 : 34); put(fill(s.big), 96, y0, pic ? 92 : 150, L.ink, true, wide); const M = lines.length > 3 ? 62 : 76; lines.forEach((t, k) => put(t, 104, y0 + 112 + k * M * 1.2, M, L.soft, false, wide));
    if (pic) { g.save(); g.translate(1130, 392); g.rotate(0.02); g.fillStyle = '#eef6fb'; g.fillRect(-378, -245, 756, 520); g.drawImage(base, -360, -227, 720, 450); g.restore(); } q.t.needsUpdate = true; lab.slide(q.t, 0.6);
  }
  function next() { if (!cards) return; if (slidesAt < cards.length - 1) { slidesAt++; slideT = 0; paint(cards[slidesAt]); sounds.play('next slide', { at: P3([0, 1.6, -19.8]) }); } }

  // ── pictures through the skin ── home as it is seen from here, and the island as it is seen from there; and one of all you have built, from outside, for the big screen
  const eye = new THREE.PerspectiveCamera(60, 1.75, 0.1, 400), pics = {}; let owed = [];
  function shoot(name, w, h) { const T = pics[name] ||= new THREE.WebGLRenderTarget(w, h, { samples: 0 }); T.texture.colorSpace = THREE.SRGBColorSpace; const was = renderer.getRenderTarget(); eye.aspect = w / h; eye.updateProjectionMatrix(); eye.updateMatrixWorld(); world.visible = false; const s = G.signs.group.visible; G.signs.group.visible = false; renderer.setRenderTarget(T); renderer.clear(); renderer.render(scene, eye); renderer.setRenderTarget(was); world.visible = true; G.signs.group.visible = s; return T; }
  function read(T) { const w = T.width, h = T.height, px = new Uint8Array(w * h * 4), c = document.createElement('canvas'); renderer.readRenderTargetPixels(T, 0, 0, w, h, px); c.width = w; c.height = h; const g = c.getContext('2d'), I = g.createImageData(w, h); for (let y = 0; y < h; y++) I.data.set(px.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4); for (let i = 3; i < I.data.length; i += 4) I.data[i] = 255; g.putImageData(I, 0, 0); return c; }
  // (what stands outside, seen from a little way off, up in the air: the lab and everything round it)
  function outside() { let c = [0, 0], n = 0; for (const p of isle.near(G.lab.x, G.lab.z, 45).pieces || []) { c[0] += p.x; c[1] += p.z; n++; } const L = G.lab, out = n ? Math.atan2(c[0] / n - L.x, c[1] / n - L.z) : L.heading, d = 27, x = L.x + Math.sin(out + 0.5) * d, z = L.z + Math.cos(out + 0.5) * d; eye.fov = 52; eye.near = 0.3; eye.far = isle.far; eye.position.set(x, Math.max(isle.heightAt(x, z) + 7.5, L.y + 8), z); eye.lookAt(L.x + Math.sin(out) * 6, L.y + 1.4, L.z + Math.cos(out) * 6); eye.updateMatrixWorld(); isle.show(true); lab.look(eye); base = read(shoot('base', 720, 450)); }
  function draw() { const f = owed.shift(); if (f) f(); }

  // ── through it ──
  const across = () => { const [x, z] = G.planOf(me.pos); return { x, z, zAt: made ? made.film.zAt(clamp(x, -5.9, 5.9), 1.1) : -12.5 }; };
  function go() { busy = { t: 0, to: on ? 'isle' : 'home', x: across().x }; sounds.play('charge', { k: 0.35 }); if (!on) gatherCrowd(); G.saved(); }
  function swap() {
    const to = busy.to, x = clamp(Math.abs(across().x) < 1.35 ? (across().x < 0 ? -1.6 : 1.6) : across().x, -4.6, 4.6), z = made.film.zAt(x, 1.1), s = Math.sign(x) || 1; on = to === 'home'; S.home = on; lab.setAfter(!on);
    const set = (P, a, b) => { const q = P3([a, 0, b]); P.pos.copy(q); P.drawnY = q.y; }; if (on) { set(me, x, z - 0.55); set(partner, x + s * 0.75, z - 0.2); lab.keepShut('conf', true); arrive(); } else { set(me, x, z + 0.6); set(partner, x + s * 0.7, z + 0.35); lab.openDoor('machine', true); lab.openDoor('conf', true); leave(); }
    made.film.set({ k: 1, picture: (on ? pics.isle : pics.home)?.texture || null }); G.saved();
  }
  function arrive() { S.trips++; for (const s of crowd) { s.c.root.visible = true; } if (S.trips === 1 || !cards) { cards = welcome({ days: Math.max(1, carry.needs.day), pets: names(), picture: !!base }); slidesAt = -1; next(); } else { slidesAt = cards.length - 1; paint(cards[slidesAt]); } }
  function leave() { for (const s of crowd) s.c.root.visible = false; lab.slide(null); }
  const names = () => { const T = G.of.tame, L = T?.pets?.() || T?.list?.() || []; try { return [...L].map((a) => a.name || a.kind).filter(Boolean); } catch { return []; } };

  const M = {
    get inside() { return on; }, get busy() { return !!busy; }, get cards() { return cards; }, get at() { return slidesAt; }, crowd, next, draw, make, pics, get base() { return base; }, prepare: gatherCrowd,
    grow(k) { const m = make(); reach = B.r * 0.2 + ss(k) * 30; lit = 1; light = Math.max(light, clamp(k * 2)); m.F.set({ r: reach, k: light }); m.film.set({ k: clamp((reach - B.r + 0.4) / 1.5) * light, picture: pics.home?.texture || null }); },
    open(fresh) { make(); S.way = true; lit = 1; reach = 40; if (!fresh) light = 0.4; lab.openDoor('conf', true); lab.openDoor('machine', true); if (fresh) owed.push(outside); },
    // the islanders' save while at home: they are put back before the skin, on the island's side of it
    back() { const x = 2.2, z = make().film.zAt(x, 1.1); for (const [P, a, b] of [[me, x, z + 0.9], [partner, x + 0.7, z + 0.7]]) { const q = P3([a, 0, b]); P.pos.copy(q); P.drawnY = q.y; } S.home = false; },
    before(dt, o) { if (!busy) return null; return { ...o, move: { x: 0, y: 1, mag: 0.5 }, run: false, yaw: heading(busy.to === 'home' ? Math.PI : 0) }; },
    mate(dt) { if (busy) return { to: null, v: 0, face: heading(busy.to === 'home' ? Math.PI : 0), look: null }; if (!on) return null; const [x, z] = G.planOf(me.pos), s = Math.sign(x) || 1, q = P3([clamp(x + (Math.abs(x) > 4 ? -s : s) * 0.95, -5.4, 5.4), 0, clamp(z + 0.35, -18.6, -13)]), d = Math.hypot(q.x - partner.pos.x, q.z - partner.pos.z); return { to: d > 0.5 ? [q.x, q.z] : null, v: d > 0.5 ? Math.min(1.9, 0.4 + d) : 0, face: heading(Math.PI + 0.1), look: at([0, 1.7, -19.5]) }; },
    step(dt) {
      if (S.way && !made) M.open(false); if (!made) { return; } const { x, z, zAt } = across(), d = Math.abs(z - zAt), room = Math.hypot(me.pos.x - G.lab.x, me.pos.z - G.lab.z) < 60; if (lit && !busy) light += ((on ? 1 : 0.42) - light) * (1 - Math.exp(-dt * 0.7));
      made.F.set({ r: on ? 0 : reach, k: room ? light : 0 }); if (S.way || on) made.film.set({ k: room ? clamp(light * 2.2) : 0, picture: (on ? pics.isle : pics.home)?.texture || null, push: busy ? ss(busy.t / 0.4) * 0.8 : 0.25 * clamp(1 - d / 2.5) });
      if (S.way && !busy && was && Math.abs(x) < 5.95 && Math.abs(me.pos.y - G.lab.y) < 0.6) { const side = on ? -1 : 1; if ((on ? z > zAt - 0.42 : z < zAt + 0.42) && (was[1] - zAt) * side > 0.3) go(); if (!on && d < 6) gatherCrowd(); } was = busy ? null : [x, z];
      if (S.way && room && !on) sounds.keep('home way', 'lab hums', { at: V.copy(P3([x > 0 ? 2.2 : -2.2, 1.4, -12.2])), k: 0.5 });
      if (busy) { busy.t += dt; veil = busy.done ? 1 - ss((busy.t - busy.done) / 0.9) : ss(busy.t / 0.38); if (!busy.done && busy.t > 0.42) { swap(); busy.done = busy.t; } if (busy.done && busy.t - busy.done > 0.9) { busy = null; veil = 0; if (!on && !pics.homeSeen) pics.homeSeen = true; } } over.material.uniforms.uK.value = veil; over.material.uniforms.uT.value += dt; over.visible = veil > 0.002;
      if (on) { const E = people.headOf(me, V).clone(); for (const s of crowd) person(s, dt, E); if (!busy || busy.done) { slideT += dt; if (slidesAt >= 0 && slidesAt < cards.length - 1 && slideT > R.slide) next(); if (slideT > 1.2 && !pics.home) { pics.home = false; owed.push(() => { const z = -12.4; eye.fov = 64; eye.near = 0.1; eye.far = 60; eye.position.copy(P3([1.4, 1.55, z + 1.4])); eye.lookAt(P3([0.4, 1.5, -19])); eye.updateMatrixWorld(); delete pics.home; lab.look(eye); shoot('home', 1024, 420); }); } } }
    },
    veiled: () => veil > 0.002,
  };
  if (S.home) M.back(); return M;
}
