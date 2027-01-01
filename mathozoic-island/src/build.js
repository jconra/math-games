// BUILDING, ON FOOT: walk up to the light of a planned fence with wood on you (or big stones, for a wall of them) and the game's one sign says Build. With the math on a card asks one thing about this very fence
// (fencesum.js); with it off a ring fills while the key is held. Then the logs leave the storage bar one piece's worth at a time, fly over as light, and stand up one after another along
// the line from where you stand, as far as the wood goes; and where it ends the same sign says how many more it takes. What is still light is still to build. A piece that stands and is to be
// of stone is made so where it stands, and its logs come back to you. A gate that stands has the same sign: Open, Shut (gates.js: it never shuts through anybody). And your partner: clear of it,
// watching; through the gate by themselves (through.js).
//   const B = makeBuild({ plans, isle, carry, gather, sounds, me, partner, view, ways, camera, scene, lab, indoors, grade, redraw, saved })
//   gather.js asks it (gather.more): B.here(p, out) what is here to use, B.sign(t, S), B.use(t), B.before(dt, out, push), B.mate(dt), B.busy        B.update(dt) each frame on foot; B.stop()
// THE SUM is plans.js's: a piece costs what the fence's own sum goes up by, so the wood that goes is the wood the plan said, to the log.
// THE WOOD is what you carry, and after it what lies in the crates near that piece, as for everything else you build (stores.js; stations.js hands its own over, B.stores = ...; before that only what you carry counts).
import * as THREE from 'three';
import { add } from '../../labs/holo-ui/logic.js?v=9';
import { ItemView } from '../../labs/holo-ui/items.js?v=6';
import { inside, still, things } from '../../labs/dino/walk.js?v=6';
import { RULES } from './rules.js?v=13';
import { sideOf } from './reach.js?v=20';
import { SPRINT } from './people.js?v=18';
import { ask as askOf, lacksOf } from './fencesum.js?v=19';
import { beside } from './pens.js?v=2';
import { makeThrough } from './through.js?v=3';
import { makeGates } from './gates.js?v=1';
import { handy } from './plans.js?v=12';
import { makeStores } from './stores.js?v=11';
import { WORTH } from './rules_things.js?v=11';
import { LOOKS as MADE, LOGS, COURSES } from '../../labs/dino/fence.js?v=7';
import './fencepics.js?v=8';
import './goodslook.js?v=17';

// a piece's own moments (labs/dino/fencework.js: a post is down 0.3 s after it is asked for, the rails after it, the topmost last), seconds; FLY: a log's way over to it; CLEAR: how far off its line everyone
// stands, metres; WAITS: how long it waits for an animal to walk off it
const POSTS = 0.28, RAILS = [0.56, 0.7, 0.84], LEAF = [0.62, 0.78, 0.98], FLY = 0.42, CLEAR = 0.8, WAITS = 9, LOOKS = 0.6, WHY = { tree: 'A tree is in the way', boulder: 'A boulder is in the way', water: 'Too deep for a post', cliff: 'Too steep for a fence', lab: 'The lab is in the way', building: 'A building is in the way' };
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), long = (p) => Math.hypot(p.b[0] - p.a[0], p.b[1] - p.a[1]), mid = (p) => [(p.a[0] + p.b[0]) / 2, (p.a[1] + p.b[1]) / 2];
const halfOf = (p) => MADE[p.to || p.look]?.half || 0.12, shape = (p, r = 0.08) => { const [x, z] = mid(p); return { x, z, r, heading: Math.atan2(p.b[0] - p.a[0], p.b[1] - p.a[1]), half: long(p) / 2 }; };

export function makeBuild({ scene, camera, plans, isle, carry, gather, sounds, me, partner, view, ways, input, lab, indoors, grade, redraw, floor, name = null, saved = () => {} }) {
  let stores = makeStores({ yours: carry.inv }); const R = RULES.plan, have = (id, p) => handy(id, (q) => stores.have(q, mid(p))), dealt = new Map(), soon = [], V = new THREE.Vector3(), up = (x, z, h) => new THREE.Vector3(x, floor(x, z) + h, z), play = (n, x, z, h = 0.6) => sounds.play(n, { at: up(x, z, h) }), swung = new Map(); let J = null, looked = 0, seated = null, ring = 0, over = 0, ran = null;
  const wet = (x, z) => isle.waterDepthAt(x, z) > 0.9, out = [lab.x + lab.out[0] * 14.6, lab.z + lab.out[1] * 14.6], shapesBy = (a, b) => { const r = Math.hypot(a[0] - b[0], a[1] - b[1]) / 2 + 8, N = isle.near((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, r); return [...still(N), ...things({ animals: N.animals.filter((q) => !q.led || q.roped) })]; };
  const gates = makeGates({ isle: () => isle, people: () => [[me.pos.x, me.pos.z, 0.35], [partner.pos.x, partner.pos.z, 0.35]], played: (n, p) => swing(p.id, n, ...mid(p)), changed: () => { plans.look(); saved(); } });
  const T = makeThrough({ gates, isle: () => isle, plans, partner, target: () => (indoors(me.pos) ? out : [me.pos.x, me.pos.z]), shapes: shapesBy, lab: { x: lab.x, z: lab.z, r: lab.r - 0.2 }, wet, top: SPRINT });
  // (a gate turned round in the middle of its swing: the sound of the swing that was is cut off, or its knock would come with nothing shutting)
  function swing(id, n, x, z) { sounds.stop(swung.get(id)); swung.set(id, play(n, x, z, 0.9)); }

  // ── what is here ──
  function here(p, list) {
    for (const Q of plans.runs) for (const q of Q.pieces) if (q.gate && q.built) { const s = shape(q), d = Math.hypot(s.x - p.x, s.z - p.z); if (d < 4) list.push({ kind: 'gate', id: 'gate' + q.id, ...s, half: Math.max(0, s.half - 0.35), reach: 1.8, last: -0.2, use: true, run: Q, piece: q, by: B }); }
    if (J) return; const n = plans.here([p.x, p.z], view.yaw, ran, R.reach); if (!n) { ran = null; return; } const q = n.piece, cost = plans.cost(n.run, q.n), beast = q.ok && taken(q), ready = q.ok && !beast && have(cost.id, q) >= cost.n; if ((ready && !n.away) || (ran && (ran.run !== n.run || Math.hypot(ran.x - p.x, ran.z - p.z) > 1.6))) ran = null;
    // (a line there is too little for is the last thing the key is for, but not where the wood has just come to its end: there it says what is missing, whatever else stands near)
    // (and the piece it came to an end at may be farther off than you reach: its words are then an arm's length before you, on the way to it; and with wood again it goes on from there)
    const spot = () => { const [x, z] = mid(q), a = Math.atan2(x - p.x, z - p.z), to = view.yaw + clamp(wrap(a - view.yaw), -0.6, 0.6); return { x: p.x + Math.sin(to) * 1.5, z: p.z + Math.cos(to) * 1.5, r: 0.1 }; };
    list.push({ kind: 'fence', beast, id: 'line' + plans.runs.indexOf(n.run), ...(n.away ? spot() : shape(q)), reach: R.reach, last: ready ? 0.15 : ran ? -1.5 : 1.6, use: true, hold: !gather.math && ready, run: n.run, piece: q, cost, ready, past: n.run.id && n.run.id + '.', by: B });
  }
  // (through your own eyes a sign at your own feet would be behind them: it is held an arm's length ahead)
  const ahead = (x, z, y) => { if (!view.own || Math.hypot(x - me.pos.x, z - me.pos.z) > 0.9) return up(x, z, y); return up(me.pos.x + Math.sin(view.yaw) * 1.3, me.pos.z + Math.cos(view.yaw) * 1.3, y); };
  // what is missing, said where the fence is: all that this fence still wants; or, while that is the very thing a question is going to ask, what the next piece takes
  const lacks = (t) => lacksOf(t.run, { cost: t.cost, bays: t.piece.bays, owes: plans.owes(t.run), have: have(t.cost.id, t.piece), grade: grade(), wood: have('wood', t.piece), math: gather.math });
  const WAITING = () => ({ you: 'Step clear of the gate', partner: `Waits for ${typeof name === 'function' ? name(partner) || 'your partner' : name || 'your partner'}`, animal: 'Waits for the animal' });
  function sign(t, S) {
    const [gap, ux, uz] = sideOf(t, me.pos.x, me.pos.z), d = Math.max(0, gap), x = me.pos.x + ux * d, z = me.pos.z + uz * d; if (t.kind === 'gate') { const now = isleOf(t), w = now && gates.waits(now.id); S.text = w ? WAITING()[w] : now && now.open ? 'Shut' : 'Open'; S.at = ahead(t.x, t.z, 1.35); return S; }
    const go = t.piece.to ? (t.piece.to === 'iron' ? 'Make it iron' : 'Make it stone') : 'Build'; S.at = ahead(x, z, 1.45); if (!t.piece.ok) { S.text = WHY[t.piece.why?.[0]] || 'No fence can stand here'; S.dull = true; } else if (t.beast) { S.text = 'An animal is in the way'; S.dull = true; } else if (!t.ready) { S.text = lacks(t); S.dull = true; } else if (gather.math) S.text = go; else if (input.touch) { S.key = 'Hold'; S.text = go; } else S.text = 'Hold to ' + go.toLowerCase(); return S;
  }
  const isleOf = (t) => isle.fence.run(t.piece.id.split('.')[0])?.pieces.find((q) => q.id === t.piece.id);
  function use(t) {
    if (t.kind === 'gate') { gates.use(t.piece, [me.pos.x, me.pos.z]); return; }
    if (J || !t.ready || carry.beam.busy) return; const Q = t.run, n = t.piece.n, foot = V.set(t.x, floor(t.x, t.z), t.z).clone(); J = { run: Q, piece: t.piece, state: 'ask', dir: way(t.piece), from: n, t: 0, wait: 0, n: 0 };
    // (each load is asked about what is still to build, and nothing of one fence twice: when there is nothing new to ask, it just goes up)
    const q = gather.math && !Q.paid ? dealt.get(Q) || askOf(Q, { grade: grade(), n, wood: have(t.cost.id, t.piece) }) : null; if (gather.math && !Q.paid && !q) Q.paid = true;
    if (q) {
      dealt.set(Q, q); J.q = q; sounds.play('card opens');
      gather.ask.open({ at: foot, up: 1.35, wide: 0.7, who: () => (view.own ? null : me.pos), to: { x: me.pos.x, z: me.pos.z }, q, pick: (i, how) => sounds.play(how.right ? 'right' : 'wrong'), left: () => { sounds.play('card shuts'); if (J && J.q === q) J = null; }, done: () => { sounds.play('card shuts'); if (!J || J.q !== q) return; dealt.delete(Q); Q.asked.push(q.key); Q.paid = true; saved(); work(); } });
    } else if (gather.math) work(); else { J.state = 'hold'; ring = 0; gather.ask.count({ at: foot, wide: 0, ringUp: () => (view.own ? 1.3 : 1.9) }); gather.ask.fill(0, { ticks: 12, number: null, word: '' }); hum = sounds.play('ring fills'); }
  }
  let hum = null; const hush = () => { hum?.h?.stop?.(0.05); hum = null; };
  // (which way along the line: on toward where you look)
  const way = (p) => { const [ax, az] = view.ahead(); return (p.b[0] - p.a[0]) * ax + (p.b[1] - p.a[1]) * az >= 0 ? 1 : -1; };
  function work() { J.state = 'work'; J.t = 0.12; J.watch = 0; }

  // ── one piece after another ──
  // (a big stone is wanted, and small ones will do: so many of them for each: rules_things.js WORTH)
  function spend(id, n, p) { const paid = stores.take({ [id]: n }, mid(p)) || []; for (const q of paid) if (q.from) stores.changed?.(q.from); else carry.beam.flash('−' + q.n + ' ' + q.id.replace('rock', 'big stones')); carry.A.changed(); return paid; }          // (what really went, and whose it was: [{ id, n, from: null | crate }]; small stones may have paid for a big one)
  const loads = new Map(); function newLoad(id) { const l = { v: new ItemView(id, { order: 67 }) }; l.v.group.visible = false; scene.add(l.v.group); loads.set(id, [...(loads.get(id) || []), l]); return l; } newLoad('wood'); newLoad('wood'); newLoad('wood');
  // (each from where it was: your hand, or the crate it lay in)
  function send(id, paid, to) { let k = 0; for (const q of paid) for (let i = Math.max(1, Math.round(q.n / (q.id === id ? 1 : WORTH[id]?.[q.id] || 1))); i--; k++) { const v = (loads.get(id) || []).find((l) => !l.on) || newLoad(id); v.on = true; v.t = -k * 0.09; v.from = q.from ? q.from.b.to(0, 0.8, 0) : carry.A.wristAt(new THREE.Vector3()).clone(); v.to = to; v.high = 0.55 + v.from.distanceTo(to) * 0.06; v.v.dim = 2; v.v.group.visible = false; } }
  function fly(dt) { for (const l of [...loads.values()].flat()) { if (!l.on) continue; l.t += dt; const k = l.t / FLY; if (k <= 0) continue; if (k >= 1) { l.on = false; l.v.group.visible = false; continue; } const e = k * k * (3 - 2 * k), g = l.v.group; g.visible = true; g.position.lerpVectors(l.from, l.to, e); g.position.y += Math.sin(k * Math.PI) * l.high; l.v.size = 0.25 + 0.55 * Math.sin(Math.min(1, k * 1.2) * Math.PI / 2); l.v.turn += dt * 5; l.v.update(dt, Math.min(1, k * 6) * Math.min(1, (1 - k) * 5)); } }
  // (who stands on its line: an animal is waited for; you and your partner step off it)
  const onLine = (p, x, z, r) => { const s = shape(p, Math.max(0.12, halfOf(p) - 0.04)); return inside(s, x, z, r)[0] > 0; };
  function taken(p) { const [x, z] = mid(p); return isle.near(x, z, 4).animals.some((a) => { if (a.air > 2) return false; const s = [Math.sin(a.heading) * a.half, Math.cos(a.heading) * a.half]; for (let i = -2; i <= 2; i++) if (onLine(p, a.x + s[0] * i / 2, a.z + s[1] * i / 2, a.wide / 2 + 0.15)) return true; return false; }); }
  // WHAT A PIECE SOUNDS LIKE as it goes up, [when, sound, how high] on the very moments its drawing has (labs/dino/fence.js LOGS, COURSES): a wall of logs a thud for each third of it, then its pole;
  // a gate its two posts and its leaves; stones a course at a time; a fence of rails as it always was. (A sound not made yet: the nearest there is)
  const heard = (n, or) => (sounds.secs?.(n) == null ? or : n), says = (p) => {
    const of = p.to || p.look, t = p.gate ? [[POSTS, 'post set', 0.5], ...LEAF.map((s, i) => [s, 'rail laid', 0.4 + 0.35 * i])] : of === 'palisade' ? [...[1, 2, 3].map((i) => [LOGS.first + (LOGS.last - LOGS.first) * i / 3 + LOGS.lands * 0.9, heard('log set', 'post set'), 0.3]), [LOGS.pole + LOGS.lands * 0.9, 'rail laid', 1.5]] : of === 'stone' ? [] : of === 'iron' ? [[POSTS, 'post set', 0.5], ...[0.35, 0.62, 0.95].map((s, i) => [s, heard('part laid', 'rail laid'), 0.4 + 0.6 * i])] : [[POSTS, 'post set', 0.5], ...RAILS.map((s, i) => [s, 'rail laid', 0.4 + 0.35 * i])];
    return of === 'stone' ? [...Array.from({ length: COURSES.n }, (_, i) => [COURSES.at(i) + COURSES.lands, heard('stone laid', 'post set'), 0.3 + 0.45 * i]), ...t] : t;
  };
  function put() {
    const Q = J.run, n = J.piece.n, p = J.piece, paid = J.paid || [], did = plans.build(Q, n), [x, z] = mid(p); J.paid = null; const comes = (id, k) => { const { left } = k > 0 ? carry.take(id, k, [[x, floor(x, z) + 1, z]], { spread: [1, 0.4, 1], secs: 0.5 }) : { left: 0 }; if (left) carry.ground.put(id, left, me.pos.x, me.pos.z); };
    // (not built: your partner has just set this very piece, or something has come to stand there. What was on its way comes back, and you go on with the next)
    if (did) { J.n++; for (const [t, name, h] of says(p)) soon.push([t, () => play(name, x, z, h)]); for (const id in did.back) comes(id, Math.floor(did.back[id] * R.back)); } else for (const q of paid) { const m = q.from ? add(q.from.box, q.id, q.n) : 0; if (m) stores.changed?.(q.from); if (q.n - m) comes(q.id, q.n - m); }
    redraw(); saved(); const last = J.at = p; const next = plans.after({ run: Q, piece: Q.pieces[n], dir: J.dir, from: J.from }); if (!next) { Q.paid = Q.paid && Q.pieces.some((q) => (!q.built && !q.off) || q.to); J.t = 0.7; J.state = 'last'; J.piece = last; return; } Object.assign(J, { dir: next.dir, from: next.from, piece: next.piece, t: Math.max(0.05, R.secs - FLY), wait: 0, state: 'work' });
  }
  function end() { J = null; }
  function step(dt) {
    J.t -= dt; J.watch += dt; if (J.state === 'last') { if (J.t <= 0) end(); return; } if (J.state === 'fly') { if (J.t <= 0) put(); return; } if (J.t > 0) return;
    const Q = J.run, q = J.piece = Q.pieces[J.piece.n], cost = plans.cost(Q, q.n); if (!q || (q.built && !q.to) || !q.ok) { end(); return; }
    // (the wood is at its end: the question was for what it built; the next load is another)
    if (have(cost.id, q) < cost.n) { Q.paid = false; ran = { run: Q, piece: q, x: me.pos.x, z: me.pos.z }; saved(); J.state = 'last'; J.t = 0.5; J.piece = J.at || q; return; }
    if (onLine(q, me.pos.x, me.pos.z, 0.42) || onLine(q, partner.pos.x, partner.pos.z, 0.42) || taken(q)) { J.wait += dt; if (J.wait > WAITS) end(); return; } const [x, z] = mid(q); J.paid = spend(cost.id, cost.n, q); send(cost.id, J.paid, up(x, z, 0.8)); J.state = 'fly'; J.t = FLY + (cost.n - 1) * 0.05;
  }

  // ── before you are walked ── at work you stand and turn to what goes up; a step off its line first, if you are on it. A push lets go: the piece under way is finished
  const NONE = { x: 0, y: 0, mag: 0 };
  function off(p, P, far) { const s = shape(p), [m, ux, uz] = inside(s, P.pos.x, P.pos.z, far + Math.max(0, halfOf(p) - 0.16)); return m > 0 ? [P.pos.x + ux * m, P.pos.z + uz * m] : null; }
  function before(dt, o, push) {
    if (!J) return null; if (J.state === 'ask') { if (push || carry.open) { gather.ask.shut(); J = null; return o; } if (gather.ask.isOpen) return { ...o, move: NONE, run: false }; if (J && J.state === 'ask') J = null; return o; }
    if (J.state === 'hold') { const h = gather.held; if (push || carry.open || (!h && ring <= 0)) { gather.ask.ringOff(); hush(); J = null; return o; } if (h) hum ||= sounds.play('ring fills') || { h: null }; else hush(); ring = clamp(ring + (h ? dt / R.hold : -dt * 1.6), 0, 1); gather.ask.fill(ring, { ticks: 12, number: null, word: '' }); if (ring >= 1) { hush(); sounds.play('ring full'); over = 0.35; work(); } return { ...o, move: NONE, run: false }; }
    if (push || carry.open) { if (J.state === 'fly') { put(); } J = null; return o; }
    const p = J.piece, s = J.state !== 'last' && off(p, me, CLEAR); if (s) { const dx = s[0] - me.pos.x, dz = s[1] - me.pos.z; return { ...o, move: { x: 0, y: 1, mag: 0.5 }, run: false, yaw: Math.atan2(dx, dz) }; }
    const [x, z] = mid(p), yaw = Math.atan2(x - me.pos.x, z - me.pos.z); look(dt, p, yaw); return { ...o, move: NONE, run: false, yaw, face: me.speed < 0.2 && Math.abs(wrap(yaw - me.heading)) > 0.3 ? yaw : me.turning?.on ? yaw : null };
  }
  // (the view goes round to it by itself, slowly, unless you look about yourself; and to where no trunk stands between it and you, or close before it)
  const SEES = [0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2]; let clearAt = 0, clearOff = 0, clearFor = 0;
  function clearest(yaw) {
    const N = isle.near(me.pos.x, me.pos.z, 7).trunks, D = Math.max(3, Math.hypot(camera.position.x - me.pos.x, camera.position.z - me.pos.z)); let best = 0, least = Infinity; for (const o of SEES) {
      const a = yaw + o, sx = Math.sin(a), cx = Math.cos(a); let c = Math.abs(o) * 0.8 + (Math.sign(o) !== Math.sign(clearOff) && clearOff ? 0.5 : 0); for (const t of N) { const x = t.x - me.pos.x, z = t.z - me.pos.z, along = -(x * sx + z * cx), across = Math.abs(x * cx - z * sx); if (along > -1.2 && along < D + 1.5) c += Math.max(0, 1 - Math.max(0, across - t.r - 0.35) / 0.5) * 3; } if (c < least) { least = c; best = o; } } return best;
  }
  function look(dt, p, yaw) {
    if (performance.now() - input.lookedAt < 1400) return; const k = 1 - Math.exp(-dt * 1.7); if (view.own) { view.yaw += wrap(yaw - view.yaw) * k; const [x, z] = mid(p); view.pitch += (clamp(Math.atan2(floor(x, z) + 0.9 - me.pos.y - 1.62, Math.hypot(x - me.pos.x, z - me.pos.z)), -0.9, 0.3) - view.pitch) * k; return; }
    if ((clearAt -= dt) <= 0) { clearAt = 0.4; clearFor = clearest(yaw); } clearOff += (clearFor - clearOff) * (1 - Math.exp(-dt * 2.2)); const d = wrap(yaw + clearOff - view.yaw), w = clearFor ? 0.12 : 0.35; if (Math.abs(d) > w) view.yaw += (d - Math.sign(d) * w) * k;
  }

  // ── your partner ── off the line, clear of you, where they see it; else through the gates to you
  let spot = null, spotFor = null;
  function mate(dt) {
    if (!J) { spot = spotFor = null; return T.step(dt); } T.forget(); const p = J.piece, c = mid(p), at = up(c[0], c[1], 0.8), face = Math.atan2(c[0] - partner.pos.x, c[1] - partner.pos.z); if (spotFor !== p) {
      spotFor = p; const line = J.run.pieces.filter((q) => !q.off && Math.hypot(mid(q)[0] - me.pos.x, mid(q)[1] - me.pos.z) < 14).map((q) => shape(q)), sh = ways.near(me.pos.x, me.pos.z), dir = Math.atan2(c[0] - me.pos.x, c[1] - me.pos.z), eye = view.own ? null : [camera.position.x, camera.position.z];
      const good = (x, z) => line.every((s) => inside(s, x, z, 0.9)[0] <= 0) && sh.every((s) => inside(s, x, z, 0.4)[0] <= 0) && Math.hypot(x - me.pos.x, z - me.pos.z) > 1.1 && !wet(x, z) && (!eye || apart(eye, [me.pos.x, me.pos.z], [x, z]) > 0.8) && sideAt(p, [x, z]) === sideAt(p, [me.pos.x, me.pos.z]);
      if (good(partner.pos.x, partner.pos.z) && Math.hypot(partner.pos.x - me.pos.x, partner.pos.z - me.pos.z) < 6) spot = null; else { let best = 1e9; spot = null; for (const a of [1.2, -1.2, 1.7, -1.7, 2.3, -2.3, 2.9]) for (const r of [1.5, 2.1, 2.8]) { const x = me.pos.x + Math.sin(dir + a) * r, z = me.pos.z + Math.cos(dir + a) * r; if (!good(x, z)) continue; const d = Math.hypot(x - partner.pos.x, z - partner.pos.z); if (d < best) { best = d; spot = [x, z]; } } }
    }
    if (spot) { const d = Math.hypot(spot[0] - partner.pos.x, spot[1] - partner.pos.z); if (d > 0.25) return { to: spot, v: Math.min(2.2, 0.5 + d * 1.3), face, look: d > 1 ? null : at }; } return { to: null, v: 0, face, look: at };
  }
  const sideAt = (p, q) => Math.sign((p.b[0] - p.a[0]) * (q[1] - p.a[1]) - (p.b[1] - p.a[1]) * (q[0] - p.a[0])), apart = (a, b, p) => { const ex = b[0] - a[0], ez = b[1] - a[1], t = clamp(((p[0] - a[0]) * ex + (p[1] - a[1]) * ez) / (ex * ex + ez * ez || 1), 0, 1); return Math.hypot(p[0] - a[0] - ex * t, p[1] - a[1] - ez * t); };

  const B = {
    here, sign, use, before, mate, through: T, gates, get ran() { return ran; }, get busy() { return !!J; }, get job() { return J; }, get stores() { return stores; }, set stores(s) { stores = s; },
    stop() { if (!J) return; if (J.state === 'ask') gather.ask.shut(); else if (J.state === 'hold') { gather.ask.ringOff(); hush(); } else if (J.state === 'fly') put(); J = null; },
    update(dt) {
      for (let i = soon.length; i--;) if ((soon[i][0] -= dt) <= 0) soon.splice(i, 1)[0][1](); fly(dt); gates.step(dt); if (over > 0 && (over -= dt) <= 0) gather.ask.ringOff(); if (J && (J.state === 'work' || J.state === 'fly' || J.state === 'last')) step(dt);
      // (what can stand where: looked at again now and then while you are by it, as trees go and grow; and the light put on the ground as it is drawn from here)
      if ((looked -= dt) > 0 || !plans.any) return; looked = LOOKS; const near = plans.runs.some((Q) => Q.pieces.some((p) => ((!p.built && !p.off) || p.to) && Math.hypot(p.a[0] - me.pos.x, p.a[1] - me.pos.z) < 30)); if (!near) return; const was = plans.runs.map((Q) => Q.pieces.map((p) => (p.ok ? 1 : 0)).join('')).join(); if (!J) plans.look(); const now = plans.runs.map((Q) => Q.pieces.map((p) => (p.ok ? 1 : 0)).join('')).join(); if (now !== was || !seated || Math.hypot(seated[0] - me.pos.x, seated[1] - me.pos.z) > 9) { seated = [me.pos.x, me.pos.z]; redraw(); }
    },
  };
  return B;
}
