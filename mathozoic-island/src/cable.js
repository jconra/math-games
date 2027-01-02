// THE COPPER CABLE (power.js joins it). DECIDED 2026-12-28, in the words of the game's maker: "a cable ... from the wheel to the lab. It could just be on the ground. I think it would be cool if you need a certain amount of copper
// to go a certain distance." Whatever makes power further from the lab's wall than POWER.cable.near is joined by a cable that lies on the ground (cableway.js: round trees and buildings, over stones), a copper bar to so many
// metres of it (POWER.cable.each). Till then it turns and gives nothing (power.js asks joined(b)), and its sign says how far it is and how much copper. One press at it, one question (cablesum.js), and the cable runs out along
// its whole way from the wheel to the lab; the power is there when it arrives. NOTHING BREAKS IT. PAID AND WRITTEN DOWN IN ONE: b.data.cable = { p: its way, n: bars, m: metres }; taken down, the bars come back.
// A SAVED GAME FROM BEFORE THERE WERE CABLES: what stands in it is joined already, for nothing (n: 0), and gets its cable to look at.
//   const C = makeCable(G, P, S)      C.stands(kind, lead) for each kind that makes power      lead(b) -> { from: V3 on the thing itself, foot: [x, z] where it touches the ground }; left out: its own edge
//   C.settle(): once, when what was saved stands      C.joined(b)    C.none(b): what it gives till then, and why (power.js)    C.away(b)    C.wired(spec): a kind's own spec with what comes back and goes with it      C.step(dt), C.above(dt), C.more, C.stop(), C.job
import * as THREE from 'three';
import { sideOf } from './reach.js?v=22';
import { headingOf } from '../../labs/dino/footprint.js?v=3';
import { POWER } from './rules_power.js?v=2';
import { BUILDINGS } from './rules_things.js?v=12';
import { makeFlare } from './lights.js?v=9';
import { seeks, lies, LOW } from './cableway.js?v=1';
import { barsFor, askCable } from './cablesum.js?v=5';

const R = POWER.cable, NONE = { x: 0, y: 0, mag: 0 }, SIDES = 7, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), V3 = (x, y, z) => new THREE.Vector3(x, y, z), some = (n) => `${n} copper ${n === 1 ? 'bar' : 'bars'}`;
export const signOf = (o, ready, math) => (!ready ? `Needs ${some(o.n)}\n${o.m} metres to the lab` : math ? `Lay cable to the lab\n${o.m} metres, ${R.each} to a bar` : `Lay cable to the lab\n${o.m} metres, ${some(o.n)}`);

// ---- how it looks ---- wires wound round each other: a tube round its line, its stripes going round it; never thinner than a line of the screen, drawn as far as it has run
const mat = { m: null, u: { uThin: { value: 0 } } };
function copper() {
  if (mat.m) return mat.m; const n = 32, D = new Uint8Array(n * n * 4); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const t = ((i + j) / n * 3) % 1, k = 0.3 + 0.7 * Math.sin(Math.PI * t) ** 0.8, w = Math.max(0, Math.sin(Math.PI * t)) ** 8; D.set([176 * k + 34 * w, 98 * k + 34 * w, 62 * k + 30 * w, 255], (j * n + i) * 4); }
  const T = new THREE.DataTexture(D, n, n); T.wrapS = T.wrapT = THREE.RepeatWrapping; T.colorSpace = THREE.SRGBColorSpace; T.generateMipmaps = true; T.minFilter = THREE.LinearMipmapLinearFilter; T.magFilter = THREE.LinearFilter; T.anisotropy = 4; T.needsUpdate = true;
  const m = mat.m = new THREE.MeshStandardMaterial({ map: T, roughness: 0.42, metalness: 0.35 }); m.onBeforeCompile = (s) => { s.uniforms.uThin = mat.u.uThin; s.vertexShader = 'uniform float uThin;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n  { float far = -(modelViewMatrix * vec4(position, 1.0)).z; transformed += objectNormal * max(0.0, uThin * far - ${R.thick.toFixed(3)}); }`); }; m.customProgramCacheKey = () => 'copper-cable'; return m;
}
export function tube(L, r = R.thick) {
  const n = L.length, P = new Float32Array(n * (SIDES + 1) * 3), N = new Float32Array(P.length), U = new Float32Array(n * (SIDES + 1) * 2), I = new (n * (SIDES + 1) > 65535 ? Uint32Array : Uint16Array)((n - 1) * SIDES * 6), at = [0]; let d = 0;
  for (let i = 0; i < n; i++) { if (i) at.push(d += Math.hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1], L[i][2] - L[i - 1][2])); const a = L[Math.max(0, i - 1)], b = L[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 1, t = [(b[0] - a[0]) / l, (b[1] - a[1]) / l, (b[2] - a[2]) / l], f = Math.hypot(t[0], t[2]), s = f > 1e-4 ? [t[2] / f, 0, -t[0] / f] : [1, 0, 0], u = [t[1] * s[2] - t[2] * s[1], t[2] * s[0] - t[0] * s[2], t[0] * s[1] - t[1] * s[0]];
    for (let k = 0; k <= SIDES; k++) { const w = k / SIDES * 2 * Math.PI, c = Math.cos(w), q = Math.sin(w), j = i * (SIDES + 1) + k; for (let x = 0; x < 3; x++) { N[j * 3 + x] = s[x] * c + u[x] * q; P[j * 3 + x] = L[i][x] + N[j * 3 + x] * r; } U[j * 2] = k / SIDES; U[j * 2 + 1] = d / 0.26; } }
  for (let i = 0, o = 0; i < n - 1; i++) for (let k = 0; k < SIDES; k++) { const a = i * (SIDES + 1) + k, b = a + SIDES + 1; I.set([a, a + 1, b, a + 1, b + 1, b], o); o += 6; } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setIndex(new THREE.BufferAttribute(I, 1)); g.computeBoundingSphere(); g.boundingSphere.radius += 0.3; return { g, at, long: d };
}

export function makeCable(G, P, S) {
  const { isle, gather, me, view, carry, sounds, input, scene, camera } = G, lab = G.lab, leads = new Map(), all = () => [...leads.keys()].flatMap((k) => S.all(k)), at0 = (b) => [b.x, b.z], saved = () => S.saved(); let J = null, ring = 0, hum = null, over = 0, turn = 0, seek = null, bead = null;
  const away = (b) => Math.hypot(b.x - lab.x, b.z - lab.z) - lab.r > R.near, laid = (b) => !!b.data.cable, joined = (b) => !away(b) || (laid(b) && (!!b.cab?.free || !(b.cab?.run < 1)));
  // (from before there were cables: what stands is joined)
  function settle() { if (!P.had?.cable) for (const b of all()) if (away(b)) b.data.cable ||= { n: 0 }; }
  function stands(kind, lead = null) { leads.set(kind, lead); }
  // ---- where it goes ---- its first metres on the thing itself; then along the ground; its end at the lab's wall, not across its door
  function lead(b) { const f = leads.get(b.kind)?.(b); if (f) return f; const h = Math.atan2(lab.x - b.x, lab.z - b.z), r = Math.min(b.w, b.d) / 2; return { from: V3(b.x + Math.sin(h) * r * 0.7, b.y + 0.35, b.z + Math.cos(h) * r * 0.7), foot: [b.x + Math.sin(h) * (r + 0.35), b.z + Math.cos(h) * (r + 0.35)] }; }
  function wall(p) { let h = Math.atan2(p[0] - lab.x, p[1] - lab.z); const o = Math.atan2(lab.out[0], lab.out[1]), d = Math.atan2(Math.sin(h - o), Math.cos(h - o)); if (Math.abs(d) < 0.22) h = o + (d < 0 ? -0.22 : 0.22); return [lab.x + Math.sin(h) * (lab.r - 0.12), lab.z + Math.cos(h) * (lab.r - 0.12)]; }
  function* look(b) {
    const f = lead(b).foot, e = wall(f), x = (f[0] + e[0]) / 2, z = (f[1] + e[1]) / 2, n = isle.near(x, z, Math.hypot(f[0] - e[0], f[1] - e[1]) / 2 + 40); yield; const solids = [];
    for (const t of n.trunks || []) solids.push({ x: t.x, z: t.z, r: t.r }); for (const s of n.boulders || []) solids.push({ x: s.x, z: s.z, r: s.r, half: s.half || 0, heading: s.heading || 0, high: (s.top ?? s.y + s.height) - isle.heightAt(s.x, s.z) }); for (const s of [...(n.built || []), ...(n.nests || [])]) if (s.id !== b.id) solids.push({ x: s.x, z: s.z, r: s.r, half: s.half || 0, heading: s.heading || 0 });
    const w = yield* seeks({ ground: isle.heightAt, wet: isle.waterDepthAt, solids }, f, e), m = Math.max(1, Math.round(w.long)); return { p: w.pts, m, n: barsFor(m) };
  }
  // ---- it lies there, or runs out ----
  function hang(b, run) { const c = b.cab, L = lies(b.data.cable.p, isle.heightAt, R.thick), f = lead(b).from, a = L[0], first = []; for (let i = 0; i < 5; i++) { const t = i / 5; first.push([f.x + (a[0] - f.x) * t, f.y + (a[1] - f.y) * (1 - (1 - t) ** 2.2), f.z + (a[2] - f.z) * t]); } const T = tube([...first, ...L]); c.mesh = new THREE.Mesh(T.g, copper()); c.mesh.name = 'cable'; c.mesh.receiveShadow = true; c.line = [...first, ...L]; c.at = T.at; c.long = T.long; c.run = run; c.secs = Math.min(R.most, Math.max(1.5, T.long / R.speed)); scene.add(c.mesh); reach(c); }
  const reach = (c) => { const d = c.run * c.long; let i = 0; while (i < c.at.length - 1 && c.at[i + 1] <= d + 1e-6) i++; c.mesh.geometry.setDrawRange(0, i * SIDES * 6); return c.line[i]; };
  function gone(b) { const c = b.cab; b.cab = null; if (seek?.b === b) seek = null; if (J && J.b === b) end(); if (c?.mesh) { c.mesh.removeFromParent(); c.mesh.geometry.dispose(); } }
  const wired = (spec) => ({ ...spec, gone(b) { spec.gone?.(b); gone(b); }, empty(b) { const e = spec.empty?.(b); if (typeof e === 'string') return e; const n = b.data.cable?.n || 0; return n ? { ...(e || {}), copper: (e?.copper || 0) + n } : e; } });
  // (each frame, on foot and from above: one way looked for at a time, two thousandths of a second of it; and what is on its way goes on)
  function step(dt) {
    mat.u.uThin.value = 1.3 * Math.tan((camera.fov || 50) * Math.PI / 360) / Math.max(200, G.renderer.domElement.height); const L = all().filter((b) => b.obj && away(b)); bead?.set(0);          // (a saved game opens: its models stand some moments later, and only then is it known how high they sit and where the cable leaves them)
    for (const b of L) { const c = b.cab ||= { way: null, mesh: null, run: 1, d: 0 }; c.d = Math.hypot(b.x - me.pos.x, b.z - me.pos.z); if (!c.mesh && b.data.cable?.p) hang(b, 1); if (!laid(b) && c.way && c.d > 45) c.way = null;          // (gone a while: a tree may be down, a shed built)
      if (c.mesh) { if (c.run < 1) { c.run = Math.min(1, c.run + dt / c.secs); const p = reach(c); if (!c.quiet) { bead ||= (() => { const f = makeFlare([0.65, 0.85, 1], 0.9); scene.add(f.sprite); return f; })(); bead.sprite.position.set(p[0], p[1] + 0.05, p[2]); bead.set(0.9); if ((c.tick = (c.tick || 0) - dt) <= 0) { c.tick = 0.6; sounds.play('vine wound', { at: V3(...p) }); } } if (c.run >= 1) { P.soon?.(); if (!c.quiet) sounds.play('power on', { at: V3(...c.line[c.line.length - 1]) }); } } const s = c.mesh.geometry.boundingSphere; c.mesh.visible = s.center.distanceTo(camera.position) - s.radius < R.seen; } }
    if (!seek && isle.ready) { const b = L.filter((q) => !q.cab.mesh && !q.cab.way && (laid(q) || q.cab.d < 30)).sort((p, q) => p.cab.d - q.cab.d)[0]; if (b) seek = { b, g: look(b) }; }
    if (seek) { const t0 = performance.now(), { b, g } = seek; do { const q = g.next(); if (q.done) { seek = null; if (!laid(b)) b.cab.way = q.value; else { b.data.cable = { p: q.value.p, m: q.value.m, n: 0 }; hang(b, 0); b.cab.quiet = true; b.cab.free = true; saved(); } break; } } while (performance.now() - t0 < 2); }
    if (over > 0 && (over -= dt) <= 0) gather.ask.ringOff(); if (J?.state === 'work' && (J.t -= dt) <= 0) J = null;
  }

  // ---- one press at it ----
  const hush = () => { hum?.h?.stop?.(0.05); hum = null; }, end = () => { if (!J) return; if (J.state === 'ask') gather.ask.shut(); else if (J.state === 'hold') { gather.ask.ringOff(); hush(); } J = null; }, have = (b) => S.stores.have('copper', at0(b));
  function lay(b, w) { J = null; if (S.recs.get(b.id) !== b || laid(b) || !b.cab) return false; const paid = S.spend({ copper: w.n }, at0(b)); if (!paid) return false; J = { state: 'work', t: 0.7 }; b.data.cable = { p: w.p, n: w.n, m: w.m }; b.cab.way = null; b.cab.quiet = false; hang(b, 0); S.fly(paid, () => V3(...b.cab.line[0])); saved(); return true; }
  const more = {
    get busy() { return !!J; }, stop() { end(); }, mate: () => null, update() {},
    here(q, out) { if (J) return; for (const b of all()) { const w = b.cab?.way; if (!w || laid(b) || Math.hypot(b.x - q.x, b.z - q.z) > 7) continue; const ready = have(b) >= w.n, r = Math.min(b.w, b.d) / 2; out.push({ kind: 'cable', id: b.id, x: b.x, z: b.z, r, half: Math.max(b.w, b.d) / 2 - r, heading: headingOf(b) + (b.w > b.d ? Math.PI / 2 : 0), reach: R.reach, last: -0.4, use: true, hold: !gather.math && ready, by: more, b, w, ready }); } },
    sign(t, Q) { const [gap, ux, uz] = sideOf(t, me.pos.x, me.pos.z), d = Math.max(0, Math.min(1.6, gap)), x = me.pos.x + ux * d, z = me.pos.z + uz * d; Q.at = view.own && d < 0.9 ? V3(me.pos.x + Math.sin(view.yaw) * 1.3, me.pos.y + 1.4, me.pos.z + Math.cos(view.yaw) * 1.3) : V3(x, Math.max(me.pos.y, isle.heightAt(x, z)) + 1.4, z); Q.text = signOf(t.w, t.ready, gather.math); if (!t.ready) { Q.dull = true; return Q; } if (!gather.math && input.touch) Q.key = 'Hold'; return Q; },
    use(t) {
      if (J || carry.beam.busy) return; const { b, w } = t; if (laid(b) || have(b) < w.n) return; const [, ux, uz] = sideOf(t, me.pos.x, me.pos.z), at = V3(me.pos.x + ux * 0.9, me.pos.y, me.pos.z + uz * 0.9); J = { state: 'ask', b, w };
      if (gather.math) { const q = J.q = askCable({ metres: w.m, bars: w.n, have: have(b) }, { grade: G.grade(), turns: G.turns }); sounds.play('card opens'); gather.ask.open({ at, up: 1.35, wide: 0.5, who: () => (view.own ? null : me.pos), to: { x: me.pos.x, z: me.pos.z }, q, pick: (i, how) => sounds.play(how.right ? 'right' : 'wrong'), left: () => { sounds.play('card shuts'); if (J && J.q === q) J = null; }, done: () => { sounds.play('card shuts'); if (J && J.q === q) lay(b, w); } }); }
      else { J.state = 'hold'; ring = 0; gather.ask.count({ at, wide: 0, ringUp: () => (view.own ? 1.3 : 1.9) }); gather.ask.fill(0, { ticks: 12, number: null, word: '' }); hum = sounds.play('ring fills'); }
    },
    before(dt, o, push) {
      if (!J || J.state === 'work') return null;
      if (J.state === 'ask') { if (push || carry.open) { gather.ask.shut(); J = null; return o; } if (gather.ask.isOpen) return { ...o, move: NONE, run: false }; if (J?.state === 'ask') J = null; return o; }
      const h = gather.held; if (push || carry.open || (!h && ring <= 0)) { gather.ask.ringOff(); hush(); J = null; return o; } if (h) hum ||= sounds.play('ring fills') || { h: null }; else hush(); ring = clamp(ring + (h ? dt / R.ring : -dt * 1.6)); gather.ask.fill(ring, { ticks: 12, number: null, word: '' });
      if (ring >= 1) { hush(); sounds.play('ring full'); over = 0.35; lay(J.b, J.w); } return { ...o, move: NONE, run: false };
    },
  };
  gather.more.push(more);
  return { stands, joined, away, laid, wired, step, above: step, more, settle, plain: () => ({ cable: 1 }), stop: end, get job() { return J; }, none: (b) => ({ makes: 0, note: b.cab?.run < 1 ? 'Cable on its way' : 'No cable yet' }) };
}
