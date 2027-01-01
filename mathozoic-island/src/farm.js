// THE GARDEN: berry bushes and fruit trees by the lab, planted by hand. One of systems.js's. The game's maker: "We might even want to have the option of planting trees near the base to provide food";
// "I like the idea of being able to farm berries or something that they like."
// From above they are placed as light like any building (stations.js; near one that is there the next goes to its place in the row by itself). On foot at the lights the sign says "Plant the bushes": one question for
// all of them that stand together, and you go from one light to the next, kneel, press the berries into the earth, and a shoot comes up under your hand. Walking off stops it: the other lights stay, their question
// answered. Or with no plan at all: with the berries for a bush on you, standing still on open ground by the base, "Plant a bush"; and at one that grows, "Plant one beside it".
// What is planted is one of the island's own plants from then on (labs/dino/planted.js: it grows by the island's clock, is saved with the island, bears, is picked and bears again); its sign says how long it takes.
//   const F = await make(G)      F.job, F.patch(b) the lights planted together with b      F.begin(list) begins there      rules: rules_farm.js, rules_things.js (bush, sapling), labs/dino/gather.js DAYS
//   ?planted=bush:4:21:0.5,tree:9:24:3    stands there from the start, planted so many of the island's days ago (right of the lab's middle, out from it, as ?built)
import * as THREE from 'three';
import { STAND } from '../../pi-nebula/src/player.js';
import { Maker, BUILD } from '../../labs/holo-ui/items.js?v=6';
import { inside, BODY } from '../../labs/dino/walk.js?v=6';
import { BUILDINGS } from './rules_things.js?v=12';
import { FARM as R } from './rules_farm.js?v=1';
import { askPlanting, shapeOf, plantOne } from './farmsum.js?v=12';
import { real } from './kinds.js?v=6';
import { makeBend } from './bend.js?v=3';
import { turnTo } from './people.js?v=18';
import { word } from './say.js?v=12';

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), NONE = { x: 0, y: 0, mag: 0 }, WHAT = { bush: 'bush', sapling: 'tree' }, KIND = { bush: 'bush', tree: 'sapling' }, NAME = { bush: 'Berry bush', tree: 'Fruit tree' };
// (how long it still takes, as people say it)
export const inTime = (days) => { const m = Math.max(1, Math.round(days * R.minutes)); if (m < 10) return m + (m === 1 ? ' minute' : ' minutes'); if (m < 55) return Math.round(m / 5) * 5 + ' minutes'; const h = Math.max(1, Math.round(m / 60)); return h + (h === 1 ? ' hour' : ' hours'); };

export async function make(G) {
  const S = G.of.stations, { isle, me, view, ways, input, carry, gather, lab } = G, P = isle.planted, ask = gather.ask, floor = (x, z) => isle.heightAt(x, z), play = (n, at) => G.sounds.play(n, at ? { at } : {}), bend = makeBend(me, floor), V = new THREE.Vector3(); let J = null, still = 0, ring = 0, over = 0, hum = null;
  const hush = () => { hum?.h?.stop?.(0.05); hum = null; }, door = [lab.x + lab.out[0] * 16, lab.z + lab.out[1] * 16];
  if (!S || !P) return {};

  // ── what can be placed from above ── its light is the grown plant's own size; the ground has to be earth, and a tree needs room round it
  const model = (id, k) => () => { const m = new Maker(); BUILD[id](m); const o = real(m); o.geometry.scale(...k); o.geometry.computeBoundingSphere(); return o; };
  function can(what, q, not) {
    const why = P.can(q.x, q.z); if (why) return why; const trees = [...P.near(q.x, q.z, R.tree), ...[...S.recs.values()].filter((b) => WHAT[b.kind] && !b.built && b.id !== not).map((b) => ({ what: WHAT[b.kind], x: b.x, z: b.z }))];
    for (const p of trees) { const need = what === 'tree' && p.what === 'tree' ? R.tree : what === 'tree' || p.what === 'tree' ? 2 : 1.45; if (Math.hypot(p.x - q.x, p.z - q.z) < need - 0.01) return p.what === 'tree' ? 'Too near the other tree' : 'Too near the other bush'; } return null;
  }
  // (near one that is there or planned, the next place in its row: along it or across it, one step off)
  function beside(what, p, not = null) {
    const step = what === 'tree' ? R.tree : R.row, L = [...P.near(p.x, p.z, step * 1.7), ...[...S.recs.values()].filter((b) => !b.built && b !== S.placing.held)].filter((b) => (b.what || WHAT[b.kind]) === what && b.id !== not); let best = null, least = step * 0.75;
    for (const b of L) for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = b.x + i * step, z = b.z + j * step, d = Math.hypot(x - p.x, z - p.z); if (d < least && !L.some((o) => Math.hypot(o.x - x, o.z - z) < step * 0.8)) { least = d; best = { x, z, turn: 0 }; } } return best;
  }
  for (const [id, what] of Object.entries(WHAT)) S.kind(id, { own: true, tall: what === 'tree' ? 5 : 1.4, seat: 'middle', model: model(id, what === 'tree' ? [3, 3.3, 3] : [0.95, 1.5, 0.95]), can: (q, not) => can(what, q, not), snaps: (p) => beside(what, { x: p[0], z: p[1] }) });

  // ── what is planted together, and what for ──
  const of = (what) => BUILDINGS[KIND[what]].of, spots = (L) => L.map((q) => [q.x, q.z]);
  function patch(b) { const out = [b], all = [...S.recs.values()].filter((q) => q.kind === b.kind && !q.built && q !== b), far = R.one[WHAT[b.kind]]; for (let i = 0; i < out.length; i++) for (let k = all.length; k--;) if (Math.hypot(all[k].x - out[i].x, all[k].z - out[i].z) < far) out.push(all.splice(k, 1)[0]); return out; }
  const enough = (what, at) => Math.min(99, ...Object.entries(of(what)).map(([id, n]) => Math.floor(S.stores.have(id, at) / n)));
  // (round them the short way, the nearest first)
  function route(L) { const left = [...L], out = []; let x = me.pos.x, z = me.pos.z; while (left.length) { left.sort((a, b) => Math.hypot(b.x - x, b.z - z) - Math.hypot(a.x - x, a.z - z)); const q = left.pop(); out.push(q); x = q.x; z = q.z; } return out; }
  const eater = () => { const L = isle.tame?.offers?.(me.pos.x, me.pos.z, 60)?.filter((o) => o.tame && o.day > 0) || []; return L.length ? { name: L[0].name, day: L[0].day } : null; }, dealt = new Map();
  function begin(L) {
    if (J || !L.length || carry.beam?.busy) return false; const what = L[0].what || WHAT[L[0].kind], at = [L[0].x, L[0].z], n = Math.min(L.length, enough(what, at)); if (n < 1) return false; const list = route(L).slice(0, n), first = list[0], paid = list.every((b) => b.paid); J = { list, i: 0, what, state: 'ask', t: 0 }; const foot = new THREE.Vector3(first.x, floor(first.x, first.z), first.z);
    if (gather.math && !paid) {
      const key = what + list.map((b) => b.id || 'by hand').sort().join() + n; if (!dealt.has(key)) dealt.set(key, askPlanting({ what, n, ...(n === L.length ? shapeOf(spots(L), R.row) : {}), each: of(what), have: S.stores.have('berries', at), gives: R.gives[what], eats: eater() }, { grade: G.grade(), turns: G.turns })); const q = J.q = dealt.get(key); play('card opens');
      ask.open({ at: foot, up: 1.35, wide: 0.5, who: () => (view.own ? null : me.pos), to: { x: me.pos.x, z: me.pos.z }, q, pick: (i, how) => play(how.right ? 'right' : 'wrong'), left: () => { play('card shuts'); if (J && J.q === q) J = null; }, done: () => { play('card shuts'); if (!J || J.q !== q) return; dealt.delete(key); for (const b of list) if (b.id) b.paid = true; G.saved(); go(); } });
    } else if (gather.math || !L[0].hold) go(); else { J.state = 'hold'; ring = 0; ask.count({ at: foot, wide: 0, ringUp: () => (view.own ? 1.3 : 1.9) }); ask.fill(0, { ticks: 12, number: null, word: '' }); hum = play('ring fills'); }
    return true;
  }
  const go = () => { if (!J) return; J.state = 'go'; J.t = 0; J.to = placeBy(J.list[J.i]); };
  function stop() { if (!J) return; const j = J; J = null; if (j.state === 'ask') ask.shut(); if (j.state === 'hold') { ask.ringOff(); hush(); } if (bend.on) bend.stop(); }
  // where you stand for it: on the side you come from, clear of what stands there
  function placeBy(q, far = R.stand) {
    const own = Math.atan2(me.pos.x - q.x, me.pos.z - q.z), shapes = ways.near(q.x, q.z), good = (x, z) => shapes.every((s) => inside(s, x, z, BODY)[0] <= 0) && isle.waterDepthAt(x, z) < 0.3; for (const a of [0, 0.4, -0.4, 0.8, -0.8, 1.3, -1.3, 1.9, -1.9, 2.5, -2.5, 3.14]) { const x = q.x + Math.sin(own + a) * far, z = q.z + Math.cos(own + a) * far; if (good(x, z)) return [x, z, wrap(own + a + Math.PI)]; }
    return [q.x + Math.sin(own) * far, q.z + Math.cos(own) * far, wrap(own + Math.PI)];
  }

  // ── the hand in the earth ── the berries go in as it first touches the ground; the second time the shoot is there
  function pressed(said) {
    if (!J) return; const q = J.list[J.i], hand = me.c.bones.WristL.getWorldPosition(new THREE.Vector3());
    if (J.state === 'fruit') { if (said === 'dip' && !J.got) { J.got = true; const f = P.pick(q.id), n = R.gives.tree; play('picked', hand); if (f) { const { left } = carry.take('fig', n, f.places.length ? f.places : [[q.x, q.y + 1.4, q.z]], { spread: [0.06, 0.06, 0.06], secs: 1.7 }); if (left > 0) carry.ground.put('fig', left, q.x + (me.pos.x - q.x) * 0.6, q.z + (me.pos.z - q.z) * 0.6); } G.saved(); } if (said === 'done') J = null; return; }
    // (the shoot comes up under your hand from the first touch on; the second only firms the earth. Walk off in between, or shut the page: it is planted and paid for)
    if (said === 'dip' && !J.put) {
      const got = plantOne({ put: () => P.put(J.what, q.x, q.z), spend: () => S.spend(of(J.what), [q.x, q.z]), undo: (id) => P.take(id) }); if (!got) { stop(); return; } J.put = got.id; if (q.kind) S.spent(q); G.saved(); play('picked', hand); S.fly(got.from, () => new THREE.Vector3(q.x + (Math.random() - 0.5) * 0.14, floor(q.x, q.z) + 0.05, q.z + (Math.random() - 0.5) * 0.14)); return;
    } if (said === 'dip') play('part laid', hand);
    if (said === 'done') { if (J.put && ++J.i < J.list.length && enough(J.what, [q.x, q.z]) > 0) { J.put = null; go(); } else J = null; }
  }

  // ── on foot ──
  const near = (x, z, r) => P.near(x, z, r), T0 = { bush: 'bushes', tree: 'trees' };
  function openGround() {
    if (still < R.still || still > R.still + R.says || me.speed > 0.1 || G.indoors(me.pos) || enough('bush', [me.pos.x, me.pos.z]) < 1) return null; const home = Math.hypot(me.pos.x - door[0], me.pos.z - door[1]) < R.by; if (!home && !S.yard?.(me.pos.x, me.pos.z)) return null;
    const yaw = view.yaw, x = me.pos.x + Math.sin(yaw) * 0.95, z = me.pos.z + Math.cos(yaw) * 0.95; return S.can('bush', x, z, 0).ok ? { x, z } : null;
  }
  const more = {
    get busy() { return !!J; }, get lifted() { return bend.on; }, get arms() { return bend.on; }, use, before, mate, stop,
    here(p, out) {
      if (J) return; let any = false; for (const b of S.recs.values()) { const what = WHAT[b.kind]; if (!what || b.built || !b.K || Math.hypot(b.x - p.x, b.z - p.z) > 4) continue; any = true; const ready = enough(what, [b.x, b.z]) > 0; out.push({ kind: 'plant', id: b.id, x: b.x, z: b.z, r: 0.4, reach: 1.6, last: ready ? 0.05 : 1.3, use: true, hold: !gather.math && ready, by: more, b, what, ready }); }
      for (const q of near(p.x, p.z, 2.6)) {
        any = true; if (q.down) continue; if (q.what === 'tree' && q.ripe >= 1) { out.push({ kind: 'fruit', id: q.id, x: q.x, z: q.z, r: 0.3, reach: 1.5, last: -0.1, use: true, by: more, q, what: 'tree' }); continue; } if (q.what === 'bush' && q.ripe >= 1) continue;
        const next = enough(q.what, [q.x, q.z]) > 0 ? besideOf(q) : null; out.push({ kind: 'grows', id: q.id, x: q.x, z: q.z, r: q.what === 'bush' ? 0.3 : 0.2, reach: 1.5, last: 1.1, use: true, hold: !gather.math && !!next, by: more, q, what: q.what, next });
      }
      if (any) return; const o = openGround(); if (o) out.push({ kind: 'sow', id: 'sow', x: o.x, z: o.z, r: 0.25, reach: 1.6, last: 2.6, use: true, hold: !gather.math, by: more, what: 'bush', next: o });
    },
    sign(t, Q) {
      const b = t.b || t.q || t, h = (y) => new THREE.Vector3(b.x, floor(b.x, b.z) + y, b.z); Q.aside = 14; const verb = (text) => { if (gather.math) return text; if (input.touch) { Q.key = 'Hold'; return text; } return 'Hold to ' + text[0].toLowerCase() + text.slice(1); };
      if (t.kind === 'plant') { Q.at = h(1.1); const n = patch(t.b).length; if (t.ready) Q.text = verb(n > 1 ? `Plant the ${T0[t.what]}` : `Plant the ${t.what}`); else { const L = Object.entries(S.stores.lacks(of(t.what), [b.x, b.z])).map(([id, m]) => m + ' ' + word(id, m)); Q.text = NAME[t.what] + '\nneeds ' + L.join(' and '); Q.dull = true; } return Q; }
      if (t.kind === 'fruit') { Q.at = h(1.35); const full = carry.fits('fig', 1) === 0; Q.text = full ? 'Full: drop something first' : 'Pick the figs'; return Q; }
      if (t.kind === 'sow') { Q.at = h(0.6); Q.text = verb('Plant a bush'); return Q; }
      const q = t.q, name = NAME[q.what] + '\n' + (q.what === 'bush' ? 'Berries' : 'Figs') + ' in ' + inTime(q.days); Q.at = h(clamp(q.height * q.grown + 0.45, 0.7, 1.5)); Q.text = t.next ? verb('Plant one beside it') + '\n' + (q.what === 'bush' ? 'Berries' : 'Figs') + ' in ' + inTime(q.days) : name; Q.dull = !t.next; return Q;
    },
  };
  // (the place beside it for one more: on toward where you look, else any)
  function besideOf(q) { const step = q.what === 'tree' ? R.tree : R.row, L = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([i, j]) => ({ x: q.x + i * step, z: q.z + j * step })).sort((a, b) => Math.hypot(a.x - me.pos.x, a.z - me.pos.z) - Math.hypot(b.x - me.pos.x, b.z - me.pos.z)); return L.find((p) => S.can(KIND[q.what], p.x, p.z, 0).ok) || null; }
  function use(t) {
    if (t.kind === 'plant') { if (t.ready) begin(patch(t.b).map((b) => Object.assign(b, { hold: !gather.math }))); return; } if (t.kind === 'fruit') { if (carry.fits('fig', 1) === 0) { carry.room(); return; } J = { list: [t.q], i: 0, what: 'tree', state: 'walk', t: 0, to: placeBy(t.q, 0.75) }; return; }
    if (t.next) begin([{ x: t.next.x, z: t.next.z, what: t.what, hold: !gather.math }]);
  }
  function before(dt, o, push) {
    if (bend.on) { const said = bend.update(dt); if (said) pressed(said); if (bend.on) { if (push || carry.open) { bend.stop(); J = null; } if (J?.to) me.heading = turnTo(me.heading, J.to[2], 5 * dt); return { ...o, move: NONE, run: false, clip: STAND }; } }
    if (!J) return null; if (J.state === 'ask') { if (push || carry.open) { stop(); return o; } return ask.isOpen ? { ...o, move: NONE, run: false } : ((J = null), o); }
    if (J.state === 'hold') { const h = gather.held; if (push || carry.open || (!h && ring <= 0)) { stop(); return o; } if (h) hum ||= play('ring fills') || { h: null }; else hush(); ring = clamp(ring + (h ? dt / R.hold : -dt * 1.6)); ask.fill(ring, { ticks: 12, number: null, word: '' }); if (ring >= 1) { hush(); play('ring full'); over = 0.35; go(); } return { ...o, move: NONE, run: false }; }
    if (push || carry.open || (J.t += dt) > 14) { stop(); return o; } const [x, z, yaw] = J.to, dx = x - me.pos.x, dz = z - me.pos.z, d = Math.hypot(dx, dz), q = J.list[J.i];
    look(dt, q); if (d > 0.09 && !(d < 0.4 && J.t > 6)) { J.stood = 0; return { ...o, move: { x: 0, y: 1, mag: clamp((0.22 + d * 2.4) / 2, 0.11, 0.75) }, run: false, yaw: Math.atan2(dx, dz) }; }
    const off = Math.abs(wrap(yaw - me.heading)); J.stood = me.speed < 0.15 ? (J.stood || 0) + dt : 0; if (J.stood > 0.22 && off < 0.12 && !me.turning?.on) down(q); return { ...o, move: NONE, run: false, yaw, face: J.stood > 0.2 && off > 0.1 ? yaw : null };
  }
  function down(q) { if (J.state === 'walk') { J.state = 'fruit'; const y = floor(q.x, q.z) + 1.15; bend.start('pick', { x: q.x + Math.sin(J.to[2] + Math.PI) * 0.24, y, z: q.z + Math.cos(J.to[2] + Math.PI) * 0.24 }, { times: 2 }); return; } J.state = 'press'; bend.start('pick', { x: q.x + Math.sin(J.to[2] + Math.PI) * 0.12, y: floor(q.x, q.z) + 0.07, z: q.z + Math.cos(J.to[2] + Math.PI) * 0.12 }, { times: R.presses }); }
  // (the view goes round by itself, slowly, unless you look about yourself)
  function look(dt, q) { if (performance.now() - input.lookedAt < 1400) return; const k = 1 - Math.exp(-dt * 1.5), d = wrap(Math.atan2(q.x - me.pos.x, q.z - me.pos.z) - view.yaw); if (view.own) { view.yaw += d * k; view.pitch += (-0.75 - view.pitch) * k; } else if (Math.abs(d) > 0.9) view.yaw += (d - Math.sign(d) * 0.9) * k; }
  // your partner: clear of the row, watching
  const seen = new Map(); function mate() { if (!J || J.state === 'ask' || J.state === 'hold') return null; const q = J.list[J.i]; if (!q) return null; let b = q.kind ? q : seen.get(q); if (!b) { b = { x: q.x, z: q.z, turn: 0, w: 1.5, d: 1.5, tall: 1, to: (x, y, z, v = V) => v.set(q.x + x, floor(q.x, q.z) + y, q.z + z).clone() }; seen.clear(); seen.set(q, b); } return S.watch(b); }

  gather.more.push(more); if (G.address?.get('bed') === 'B') P.beds?.(true);          // (?bed=B, to choose by: one strip of dug earth under the whole row)
  for (const t of (G.address?.get('planted') || '').split(',').filter(Boolean)) { const [what, r, f, age] = t.split(':'), x = lab.x + lab.out[0] * +f - lab.out[1] * +r, z = lab.z + lab.out[1] * +f + lab.out[0] * +r, id = P.put(what, x, z); if (id && +age) P.age(id, +age); }
  // (P: the question put away, off your knees; what is in the ground stays, the other lights too)
  const aside = () => { const had = !!J || bend.on; stop(); if (bend.on) bend.stop(); return had; };
  return { get job() { return J; }, aside, patch, begin, stop, bend, more, beside, step(dt) { still = me.speed < 0.1 && !J && !gather.job ? still + dt : 0; if (over > 0 && (over -= dt) <= 0) ask.ringOff(); } };
}
