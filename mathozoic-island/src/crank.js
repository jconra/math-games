// THE HAND CRANK (power.js joins it): the game's maker's own generator (assets/built/crank.glb: every triangle as he made it, its handle a piece of its own so that it turns) bolted on a stand of the
// boards it takes. "Wind it": you walk to its handle, both hands on the grip, and turn it with whole arms (winding.js); its lamp brightens as it fills. Wound, it makes 1 for some minutes, the handle
// creeping back as it runs down. What is left is saved with the building (b.data.left, seconds).
//   const C = makeCrank(G, P, S)      G: systems.js's; P: power.js; S: stations.js      C.makes(b) -> { makes, note }      C.wind(b) begins it, C.stop()      C.step(dt)      C.job
//   FOR WHOEVER GIVES YOUR PARTNER ORDERS: C.keep(true) and they keep it wound from now on, whenever it is under half and they are near it (C.keeps: is that so; it is in the save); C.keep(false) and
//   they let go. C.spot(b) -> { x, z, heading } where one stands to wind it, C.low() the crank that needs it most, or null: to walk them there from far off
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Maker, CELL as C, T, lash } from '../../labs/holo-ui/items.js?v=6';
import { real, plank, round } from './kinds.js?v=3';
import { BUILDINGS } from './rules_things.js?v=5';
import { POWER } from './rules_power.js?v=1';
import { makeLamp } from './powerlamp.js?v=1';
import { makeWinding } from './winding.js?v=1';
import { FULL, dark, ran, sunOf, wound } from './powersum.js?v=4';

// (his model at this size; its axle and the middle of its grip in his own units, the angle the grip stands at as he made it)
const K = 0.95, AXLE = [0.2, 0.4395, -0.0055], GRIP = [0.418, 0.328, -0.1525], ROUND = Math.hypot(GRIP[1], GRIP[2]) * K, A0 = Math.atan2(GRIP[1], GRIP[2]), THICK = 0.043, SIT = 0.17, STAND = [GRIP[0] * K, SIT + 0.56], TAU = Math.PI * 2, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), NONE = { x: 0, y: 0, mag: 0 };
const R = POWER.crank, UP = R.axle - AXLE[1] * K;
let file = null; const load = () => (file ||= new GLTFLoader().loadAsync(new URL('../assets/built/crank.glb?v=1', import.meta.url).href).then((g) => { const M = {}; g.scene.updateMatrixWorld(true); g.scene.traverse((o) => { if (!o.isMesh) return; const h = /handle/.test(o.name) || /handle/.test(o.parent?.name || ''); o.geometry.userData.kept = true; o.material.roughness = 0.75; if (o.material.map) o.material.map.anisotropy = 4; M[h ? 'handle' : 'body'] = o; }); return (file.M = M); }));

export function makeCrank(G, P, S) {
  const { me, view, input, carry, sounds, isle, gather } = G, V = new THREE.Vector3(), W3 = new THREE.Vector3(), X = new THREE.Vector3(); let J = null, W = null;
  const left = (b) => clamp(b.data.left || 0, 0, FULL), kind = BUILDINGS.crank, minutes = (s) => Math.max(1, Math.round(s / 60)), mins = (s) => { const n = minutes(s); return n + (n === 1 ? ' minute' : ' minutes'); };
  const copy = (o) => { const m = new THREE.Mesh(o.geometry, o.material); m.applyMatrix4(o.matrixWorld); m.castShadow = m.receiveShadow = true; return m; };
  function model(foot) {
    const g = new THREE.Group(), his = new THREE.Group(), body = copy(file.M.body), arm = new THREE.Group(), h = copy(file.M.handle); his.scale.setScalar(K); his.position.set(0, UP, SIT); arm.position.set(...AXLE); arm.add(h); h.position.set(h.position.x, h.position.y, h.position.z); his.add(body, arm);
    // the stand: four round legs down to the ground, two rails, three split boards on them, rope at the corners
    const m = new Maker(), s = foot.seed, y = UP - 0.028, low = (x, z) => foot.ground(x, z) - 0.2, L = [[-0.42, -0.1], [0.2, -0.1], [-0.42, 0.42], [0.2, 0.42]]; for (const [i, [x, z]] of L.entries()) { round(m, new THREE.Vector3(x * 1.12, low(x * 1.12, z + (z > 0.1 ? 0.03 : -0.04)), z + (z > 0.1 ? 0.03 : -0.04)), new THREE.Vector3(x, y - 0.03, z), 0.05, 0.043, s + i, { ends: [false, false] }); }
    for (const x of [-0.42, 0.2]) { round(m, new THREE.Vector3(x, y - 0.065, -0.24), new THREE.Vector3(x, y - 0.06, 0.52), 0.036, 0.033, s + 9 + x); for (const z of [-0.1, 0.42]) { m.at(T(x, y - 0.075, z)); m.lathe([[0.055, -0.045], [0.063, -0.015], [0.057, 0.005], [0.062, 0.03], [0.054, 0.045]], 9, C.cord, { u: 5, v: 1, eu: 9, ev: 2 }); m.end(); } }
    for (const [i, z] of [-0.1, 0.155, 0.41].entries()) plank(m, -0.11, y, z, 0.86 + 0.03 * (i % 2), 0.24, 0.046, s + 20 + i); round(m, new THREE.Vector3(-0.46, 0.2, 0.45), new THREE.Vector3(0.24, UP - 0.16, 0.44), 0.026, 0.024, s + 31);
    const l = makeLamp({ r: 0.045 }); l.group.position.set(-0.33, UP + 0.9 * K * 0.86, SIT + 0.03); g.add(real(m), his, l.group); g.userData.crank = { arm, lamp: l }; return g;
  }
  const arm = (b) => b.obj?.userData.crank, angle = (b) => (b.turned ??= 0);
  // the grip's middle in the world, just now
  function gripAt(b, v) { const a = A0 + angle(b); return b.to(GRIP[0] * K, UP + AXLE[1] * K + Math.sin(a) * ROUND, SIT + AXLE[2] * K + Math.cos(a) * ROUND, v); }
  const spot = (b) => { const p = b.to(STAND[0], 0, STAND[1], new THREE.Vector3()); return { x: p.x, z: p.z, heading: wrap(b.turn * Math.PI / 2 + Math.PI) }; };
  const winder = () => (W ||= makeWinding(me, carry.grip, (x, z) => isle.heightAt(x, z)));
  function wind(b) { if (J || left(b) > FULL - 5) return false; J = { b, state: 'go', t: 0, tool: carry.S?.hand || null }; if (J.tool) carry.hold(null); return true; }
  function stop() { if (!J) return; const j = J; J = null; W?.stop(); gather.ask.ringOff?.(); G.saved(); if (j.tool) after = [0.5, j.tool]; }
  let after = null;
  // YOUR PARTNER AT IT, once asked: walked to its handle, their hands closed on it as yours (their hands are measured from another of the same person, never seen, as carry.js measures yours)
  let keeps = !!P.had?.keeps, J2 = null, W2 = null, measuring = null;
  function measured() { return (measuring ||= (async () => { const [{ makeCrew }, { recipeOf }, { Grip }] = await Promise.all([import('../../pi-nebula/kit/crew.js'), import('./cast.js?v=5'), import('../../labs/holo-ui/grip.js?v=5')]), two = G.people.two.partner, bare = await makeCrew(G.people.lib, recipeOf(two.id, two), { far: true }), m = G.partner, kept = []; for (const [k, q] of Object.entries(m.c.bones)) { const from = bare.bones[k]; if (!q || !from) continue; kept.push([q, q.position.clone(), q.quaternion.clone()]); q.position.copy(from.position); q.quaternion.copy(from.quaternion); }
    const g = new Grip(m.c, { ground: (x, z) => isle.heightAt(x, z), tools: new THREE.Group() }); for (const [q, p, r] of kept) { q.position.copy(p); q.quaternion.copy(r); } m.c.root.updateMatrixWorld(true); bare.dispose(); W2 = makeWinding(m, g, (x, z) => isle.heightAt(x, z)); })().catch((e) => { console.error(e); keeps = false; })); }
  // (the ways off from it that are open: back from it, or back and to a side, the nearest to where they are now)
  let off = null; const ROOM = 0.95; function apart(b, p) { const s = spot(b); let best = null, least = 9; for (const a of [0, 0.7, -0.7, 1.25, -1.25]) { const h = s.heading + Math.PI + a, x = Math.sin(h), z = Math.cos(h), d = Math.hypot(s.x + x * ROOM - p.x, s.z + z * ROOM - p.z) + (J && J.b === b && !a ? 0.5 : 0); if (d < least) { least = d; best = [x, z]; } } return best; }
  function mate(dt) {
    const m = G.partner; if (J2 && (!keeps || (J && J.b === J2.b) || S.recs.get(J2.b.id) !== J2.b)) { W2?.stop(); J2 = null; } if (W2?.on && !J2) return { to: null, v: 0, face: m.heading, look: null };
    // (whoever does not wind it keeps a body's width off the handle's side, and off you while you do: a step back, and never in a walk of their own)
    if (!J2 && m.speed < 0.6) for (const b of S.all('crank')) { const s = spot(b), dx = m.pos.x - s.x, dz = m.pos.z - s.z, d = Math.hypot(dx, dz), mine = J && J.b === b, want = mine ? ROOM + 0.35 : ROOM; if (d > want + (off === b ? 0.12 : 0)) { if (off === b) off = null; continue; } off = b; const w = apart(b, m.pos), n = want + 0.3; if (w) return { to: [s.x + w[0] * n, s.z + w[1] * n], v: 0.9, face: Math.atan2(s.x - m.pos.x, s.z - m.pos.z), look: null }; }
    if (!J2) { if (!keeps) return null; const b = C1.low(); if (!b || (J && J.b === b) || Math.hypot(b.x - m.pos.x, b.z - m.pos.z) > 25) return null; measured(); J2 = { b, state: 'go', speed: 0 }; }
    const s = spot(J2.b), d = Math.hypot(s.x - m.pos.x, s.z - m.pos.z); if (J2.state === 'go') { if (d < 0.06 && Math.abs(wrap(s.heading - m.heading)) < 0.08 && m.speed < 0.1 && W2) { J2.state = 'wind'; W2.begin(); } return { to: d > 0.05 ? [s.x, s.z] : null, v: Math.min(1.9, 0.2 + d * 1.6), face: s.heading, look: null }; }
    return { to: null, v: 0, face: s.heading, look: null };
  }
  function mateStep(dt) {
    if (!W2 || !W2.on) return; const b = J2 ? J2.b : mateAt; mateAt = b; if (!b) return; if (J2 && W2.held) { J2.speed = Math.min(1, J2.speed + dt / 0.5); b.turned = wrap(angle(b) + dt * TAU / R.turn * J2.speed); if (fill(b, dt * J2.speed * FULL / R.wind)) { W2.stop(); J2 = null; G.saved(); } if (arm(b)) arm(b).arm.rotation.x = -b.turned; }
    const a = A0 + angle(b); W2.before(dt, { u: Math.cos(a), v: Math.sin(a) }, b.to(-0.1, 1.0, SIT, new THREE.Vector3()));
  } let mateAt = null;
  // (a turn of the handle: seconds put in; what is over full is not lost, it is simply full)
  function fill(b, secs) { b.data.left = wound(left(b), secs); return b.data.left >= FULL; }
  const C1 = {
    get job() { return J; }, get winding() { return W; }, get mateWinding() { return W2; }, get keeps() { return keeps; }, keep(on) { keeps = !!on; if (keeps) measured(); G.saved(); }, plain: () => (keeps ? { keeps } : null), wind, stop, spot, gripAt, fill: (b, secs) => fill(b, secs * FULL / R.wind), low: () => S.all('crank').sort((a, b) => left(a) - left(b)).find((b) => left(b) < FULL * 0.5) || null,
    makes: (b) => (left(b) > 0 ? { makes: kind.makes, note: mins(left(b)) + ' left' } : { makes: 0, note: 'Needs winding' }),
    // while you are at it: walked to the place, turned to it, and kept there; a push, or E again, lets go
    // (the number keys take no tool into the hands that hold the handle)
    more: { get busy() { return !!J; }, here() {}, mate, before(dt, o, push) {
      if (!J) return null; if (push || carry.open || input.tap('KeyE') || input.tap('Escape')) { stop(); return o; } carry.numbers = false; const s = spot(J.b), dx = s.x - me.pos.x, dz = s.z - me.pos.z, d = Math.hypot(dx, dz); J.t += dt;
      if (!view.own && performance.now() - input.lookedAt > 1400) view.yaw += wrap(s.heading - (G.camera.aspect < 0.9 ? -0.4 : 0.95) - view.yaw) * (1 - Math.exp(-dt * 2)); else if (view.own) { view.yaw += wrap(s.heading - view.yaw) * (1 - Math.exp(-dt * 5)); view.pitch += (-0.42 - view.pitch) * (1 - Math.exp(-dt * 4)); }
      if (J.state === 'go') { if (d > 0.05 && J.t < 4) return { ...o, move: { x: 0, y: 1, mag: clamp((0.22 + d * 2.4) / 2, 0.11, 0.7) }, run: false, yaw: Math.atan2(dx, dz) }; const ok = Math.abs(wrap(s.heading - me.heading)) < 0.06 && !me.turning?.on && me.speed < 0.1; if (ok) { J.state = 'wind'; J.t = 0; winder().begin(); if (gather.ask.count) gather.ask.count({ at: J.b.to(0, 0, 0, new THREE.Vector3()), wide: 0, ringUp: () => (view.own ? 1.3 : 1.9) }); } return { ...o, move: NONE, run: false, yaw: s.heading, face: ok ? null : s.heading }; }
      return { ...o, move: NONE, run: false };
    } },
    kind: { tall: 1.45, load, model, reach: 1.5, use: (b) => (J ? stop() : wind(b)), at(b) { arm(b).lamp.set(0, true); }, gone(b) { if (J && J.b === b) stop(); },
      sign(b, T) { if (J) return false; const s = left(b); if (s > FULL - 5) { T.text = kind.name + '\nWound up: ' + mins(s); T.dull = true; } else T.text = 'Wind it' + (s > 0 ? '\n' + mins(s) + ' left' : ''); return T; },
      step(b, dt) {
        const k = arm(b), mine = (J && J.b === b && J.state === 'wind') || (J2 && J2.b === b && J2.state === 'wind'), s = left(b); if (!k) return; const full = s / FULL;
        if (!mine && s > 0) b.turned = angle(b) + dt * R.slack * TAU; k.arm.rotation.x = -(angle(b)); k.lamp.set(s > 0 ? 0.35 + 0.65 * full : 0); k.lamp.step(dt, dark(sunOf(isle), isle.weather?.open ?? 1));
        if ((s > 0 || mine) && Math.hypot(b.x - me.pos.x, b.z - me.pos.z) < POWER.sounds && mine && (W?.held || W2?.held)) sounds.keep?.(b.id, 'crank', { at: b.to(0, 0.9, 0.1, V).clone(), k: 0.8 });
      } },
    // each frame, wherever you are: it runs down; and your hands on the handle
    step(dt) {
      for (const b of S.all('crank')) if (b.data.left > 0 && !(J && J.b === b && J.state === 'wind') && !(J2 && J2.b === b && J2.state === 'wind')) { b.data.left = ran(b.data.left, dt); if (!b.data.left) { delete b.data.left; G.saved(); } }
      if (after && (after[0] -= dt) <= 0) { const id = after[1]; after = null; if (!J && !carry.S?.hand) carry.hold(id); }
      mateStep(dt); if (!W || !W.on) return; const b = J && J.b || C1.last; C1.last = b; if (!b) return; if (J && J.state === 'wind' && W.held) { J.speed = Math.min(1, (J.speed || 0) + dt / 0.5); b.turned = wrap(angle(b) + dt * TAU / R.turn * J.speed); if (fill(b, dt * J.speed * FULL / R.wind)) { G.sounds.play('switch', { at: b.to(-0.3, 1.2, 0.2).clone() }); stop(); } const n = Math.round(left(b) / 60); gather.ask.fill?.(left(b) / FULL, { ticks: R.minutes, number: n, word: n === 1 ? 'minute' : 'minutes' }); if (arm(b)) arm(b).arm.rotation.x = -b.turned; }
      const a = A0 + angle(b); W.before(dt, { u: Math.cos(a), v: Math.sin(a) }, b.to(-0.1, 1.0, SIT, W3)); hands = b;
    },
    // (after everybody has been drawn: the arms go on last)
    late(dt) { if (W2?.on && mateAt) { X.set(Math.cos(mateAt.turn * Math.PI / 2), 0, -Math.sin(mateAt.turn * Math.PI / 2)); W2.after(dt, gripAt(mateAt, V), X, THICK); } if (!hands || !W || !W.on) return; X.set(Math.cos(hands.turn * Math.PI / 2), 0, -Math.sin(hands.turn * Math.PI / 2)); W.after(dt, gripAt(hands, V), X, THICK); if (!W.on) hands = null; },
  };
  let hands = null; return C1;
}
