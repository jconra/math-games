// BUILDING, ON FOOT: walk up to the light of a planned fence with wood on you and the game's one sign says Build. With the math on a card asks one thing about this very fence
// (fencesum.js); with it off a ring fills while the key is held. Then the logs leave the storage bar one piece's worth at a time, fly over as light, and the posts and rails go up along
// the line from where you stand, as far as the wood goes. What is still light is still to build. A gate that stands has the same sign: Open, Shut. And your partner: clear of it, watching;
// through the gate by themselves (through.js).
//   const B = makeBuild({ plans, isle, carry, gather, sounds, me, partner, view, ways, camera, scene, lab, indoors, grade, redraw, saved })
//   gather.js asks it (gather.more): B.here(p, out) what is here to use, B.sign(t, S), B.use(t), B.before(dt, out, push), B.mate(dt), B.busy        B.update(dt) each frame on foot; B.stop()
// THE SUM is plans.js's: a piece costs what the fence's own sum goes up by, so the wood that goes is the wood the plan said, to the log.
import * as THREE from 'three';
import { count, take as takeOut } from '../../labs/holo-ui/logic.js?v=7';
import { ItemView } from '../../labs/holo-ui/items.js?v=4';
import { inside } from '../../labs/dino/walk.js?v=3';
import { RULES } from './rules.js?v=8';
import { sideOf } from './reach.js?v=8';
import { SPRINT } from './people.js?v=7';
import { ask as askOf } from './fencesum.js?v=4';
import { beside } from './pens.js?v=1';
import { makeThrough } from './through.js?v=1';
import './fencepics.js?v=1';

// a piece's own moments (labs/dino/fencework.js: a post is down 0.3 s after it is asked for, the rails after it, the topmost last), seconds; FLY: a log's way over to it; CLEAR: how far off its line everyone
// stands, metres; WAITS: how long it waits for an animal to walk off it
const POSTS = 0.28, RAILS = [0.56, 0.7, 0.84], LEAF = [0.62, 0.78, 0.98], FLY = 0.42, CLEAR = 0.75, WAITS = 9, LOOKS = 0.6, WHY = { tree: 'A tree is in the way', boulder: 'A boulder is in the way', water: 'Too deep for a post', cliff: 'Too steep for a fence', lab: 'The lab is in the way' };
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), long = (p) => Math.hypot(p.b[0] - p.a[0], p.b[1] - p.a[1]), mid = (p) => [(p.a[0] + p.b[0]) / 2, (p.a[1] + p.b[1]) / 2];
const shape = (p, r = 0.08) => { const [x, z] = mid(p); return { x, z, r, heading: Math.atan2(p.b[0] - p.a[0], p.b[1] - p.a[1]), half: long(p) / 2 }; };

export function makeBuild({ scene, camera, plans, isle, carry, gather, sounds, me, partner, view, ways, input, lab, indoors, grade, redraw, floor, saved = () => {} }) {
  const R = RULES.plan, wood = () => count(carry.inv, 'wood'), dealt = new Map(), soon = [], V = new THREE.Vector3(), up = (x, z, h) => new THREE.Vector3(x, floor(x, z) + h, z), play = (n, x, z, h = 0.6) => sounds.play(n, { at: up(x, z, h) }), swung = new Map(); let J = null, looked = 0, seated = null, ring = 0, over = 0;
  const wet = (x, z) => isle.waterDepthAt(x, z) > 0.9, out = [lab.x + lab.out[0] * 14.6, lab.z + lab.out[1] * 14.6], shapesBy = (a, b) => { const r = Math.hypot(a[0] - b[0], a[1] - b[1]) / 2 + 8, N = isle.near((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, r); return [...N.trunks, ...N.boulders, ...N.fallen]; };
  const T = makeThrough({ isle: () => isle, plans, partner, target: () => (indoors(me.pos) ? out : [me.pos.x, me.pos.z]), shapes: shapesBy, lab: { x: lab.x, z: lab.z, r: lab.r - 0.2 }, wet, top: SPRINT, played: (n, p) => swing(p.id, n, ...mid(p)) });
  // (a gate turned round in the middle of its swing: the sound of the swing that was is cut off, or its knock would come with nothing shutting)
  function swing(id, n, x, z) { sounds.stop(swung.get(id)); swung.set(id, play(n, x, z, 0.9)); }

  // ── what is here ──
  function here(p, list) {
    for (const Q of plans.runs) for (const q of Q.pieces) if (q.gate && q.built) { const s = shape(q), d = Math.hypot(s.x - p.x, s.z - p.z); if (d < 4) list.push({ kind: 'gate', id: 'gate' + q.id, ...s, half: Math.max(0, s.half - 0.35), reach: 1.8, last: -0.2, use: true, run: Q, piece: q, by: B }); }
    if (J) return; const n = plans.next([p.x, p.z], R.reach); if (!n) return; const q = n.piece, cost = plans.cost(n.run, q.n), beast = q.ok && taken(q), ready = q.ok && !beast && wood() >= cost; list.push({ kind: 'fence', beast, id: 'line' + plans.runs.indexOf(n.run), ...shape(q), reach: R.reach, last: ready ? 0.15 : 1.6, use: true, hold: !gather.math && ready, run: n.run, piece: q, cost, ready, by: B });
  }
  // (through your own eyes a sign at your own feet would be behind them: it is held an arm's length ahead)
  const ahead = (x, z, y) => { if (!view.own || Math.hypot(x - me.pos.x, z - me.pos.z) > 0.9) return up(x, z, y); return up(me.pos.x + Math.sin(view.yaw) * 1.3, me.pos.z + Math.cos(view.yaw) * 1.3, y); };
  function sign(t, S) {
    const [gap, ux, uz] = sideOf(t, me.pos.x, me.pos.z), d = Math.max(0, gap), x = me.pos.x + ux * d, z = me.pos.z + uz * d; if (t.kind === 'gate') { const now = isleOf(t); S.text = now && now.open ? 'Shut' : 'Open'; S.at = ahead(t.x, t.z, 1.35); return S; }
    S.at = ahead(x, z, 1.45); if (!t.piece.ok) { S.text = WHY[t.piece.why?.[0]] || 'No fence can stand here'; S.dull = true; } else if (t.beast) { S.text = 'An animal is in the way'; S.dull = true; } else if (!t.ready) { S.text = `A piece takes ${t.cost} ${t.cost === 1 ? 'log' : 'logs'}`; S.dull = true; } else if (gather.math) S.text = 'Build'; else if (input.touch) { S.key = 'Hold'; S.text = 'Build'; } else S.text = 'Hold to build'; return S;
  }
  const isleOf = (t) => isle.fence.run(t.piece.id.split('.')[0])?.pieces.find((q) => q.id === t.piece.id);
  function use(t) {
    if (t.kind === 'gate') { const now = isleOf(t); if (!now) return; if (now.open) isle.fence.shut(now.id); else isle.fence.open(now.id, [me.pos.x, me.pos.z]); swing(now.id, now.open ? 'gate shuts' : 'gate opens', t.x, t.z); plans.look(); saved(); return; }
    if (J || !t.ready || carry.beam.busy) return; const Q = t.run, n = t.piece.n, foot = V.set(t.x, floor(t.x, t.z), t.z).clone(); J = { run: Q, piece: t.piece, state: 'ask', dir: way(t.piece), from: n, t: 0, wait: 0, n: 0 };
    if (gather.math && !Q.paid) {
      const q = dealt.get(Q) || askOf(Q, { grade: grade(), n }); dealt.set(Q, q); J.q = q; sounds.play('card opens');
      gather.ask.open({ at: foot, up: 1.35, wide: 0.7, who: () => (view.own ? null : me.pos), to: { x: me.pos.x, z: me.pos.z }, q, pick: (i, how) => sounds.play(how.right ? 'right' : 'wrong'), left: () => { sounds.play('card shuts'); if (J && J.q === q) J = null; }, done: () => { sounds.play('card shuts'); if (!J || J.q !== q) return; dealt.delete(Q); Q.paid = true; saved(); work(); } });
    } else if (gather.math) work(); else { J.state = 'hold'; ring = 0; gather.ask.count({ at: foot, wide: 0, ringUp: () => (view.own ? 1.3 : 1.9) }); gather.ask.fill(0, { ticks: 12, number: null, word: '' }); hum = sounds.play('ring fills'); }
  }
  let hum = null; const hush = () => { hum?.h?.stop?.(0.05); hum = null; };
  // (which way along the line: on toward where you look)
  const way = (p) => { const [ax, az] = view.ahead(); return (p.b[0] - p.a[0]) * ax + (p.b[1] - p.a[1]) * az >= 0 ? 1 : -1; };
  function work() { J.state = 'work'; J.t = 0.12; J.watch = 0; }

  // ── one piece after another ──
  function spend(n) { let left = n; carry.inv.slots.forEach((q, i) => { if (left > 0 && q && q.id === 'wood') left -= takeOut(carry.inv, i, left)?.n || 0; }); carry.A.changed(); carry.beam.flash('−' + n + ' wood'); }
  const logs = [], newLog = () => { const l = { v: new ItemView('wood', { order: 67 }) }; l.v.group.visible = false; scene.add(l.v.group); logs.push(l); return l; }; newLog(); newLog(); function send(n, to) { for (let k = 0; k < n; k++) { const v = logs.find((l) => !l.on) || newLog(); v.on = true; v.t = -k * 0.09; v.from = carry.A.wristAt(new THREE.Vector3()).clone(); v.to = to; v.v.dim = 2; v.v.group.visible = false; } }
  function fly(dt) { for (const l of logs) { if (!l.on) continue; l.t += dt; const k = l.t / FLY; if (k <= 0) continue; if (k >= 1) { l.on = false; l.v.group.visible = false; continue; } const e = k * k * (3 - 2 * k), g = l.v.group; g.visible = true; g.position.lerpVectors(l.from, l.to, e); g.position.y += Math.sin(k * Math.PI) * 0.55; l.v.size = 0.25 + 0.55 * Math.sin(Math.min(1, k * 1.2) * Math.PI / 2); l.v.turn += dt * 5; l.v.update(dt, Math.min(1, k * 6) * Math.min(1, (1 - k) * 5)); } }
  // (who stands on its line: an animal is waited for; you and your partner step off it)
  const onLine = (p, x, z, r) => { const s = shape(p, 0.12); return inside(s, x, z, r)[0] > 0; };
  function taken(p) { const [x, z] = mid(p); return isle.near(x, z, 4).animals.some((a) => { if (a.air > 2) return false; const s = [Math.sin(a.heading) * a.half, Math.cos(a.heading) * a.half]; for (let i = -2; i <= 2; i++) if (onLine(p, a.x + s[0] * i / 2, a.z + s[1] * i / 2, a.wide / 2 + 0.15)) return true; return false; }); }
  function put() {
    const Q = J.run, n = J.piece.n, p = J.piece; if (!plans.build(Q, n)) { end(); return; } J.n++; const [x, z] = mid(p), S = [[POSTS, 'post set', p.a, 0.5], ...(p.gate ? LEAF : RAILS).map((t, i) => [t, 'rail laid', [x, z], 0.4 + 0.35 * i])]; for (const [t, name, at, h] of S) soon.push([t, () => play(name, at[0], at[1], h)]);
    redraw(); saved(); const last = J.at = p; const next = plans.after({ run: Q, piece: Q.pieces[n], dir: J.dir, from: J.from }); if (!next) { Q.paid = Q.paid && Q.pieces.some((q) => !q.built && !q.off); J.t = 0.7; J.state = 'last'; J.piece = last; return; } Object.assign(J, { dir: next.dir, from: next.from, piece: next.piece, t: Math.max(0.05, R.secs - FLY), wait: 0, state: 'work' });
  }
  function end() { J = null; }
  function step(dt) {
    J.t -= dt; J.watch += dt; if (J.state === 'last') { if (J.t <= 0) end(); return; } if (J.state === 'fly') { if (J.t <= 0) put(); return; } if (J.t > 0) return;
    const Q = J.run, q = J.piece = Q.pieces[J.piece.n], cost = plans.cost(Q, q.n); if (!q || q.built || !q.ok) { end(); return; }
    // (the wood is at its end: the question was for what it built; the next load is another)
    if (wood() < cost) { Q.paid = false; saved(); J.state = 'last'; J.t = 0.5; J.piece = J.at || q; return; }
    if (onLine(q, me.pos.x, me.pos.z, 0.42) || onLine(q, partner.pos.x, partner.pos.z, 0.42) || taken(q)) { J.wait += dt; if (J.wait > WAITS) end(); return; } const [x, z] = mid(q); spend(cost); send(cost, up(x, z, 0.8)); J.state = 'fly'; J.t = FLY + (cost - 1) * 0.05;
  }

  // ── before you are walked ── at work you stand and turn to what goes up; a step off its line first, if you are on it. A push lets go: the piece under way is finished
  const NONE = { x: 0, y: 0, mag: 0 };
  function off(p, P, far) { const s = shape(p), [m, ux, uz] = inside(s, P.pos.x, P.pos.z, far); return m > 0 ? [P.pos.x + ux * m, P.pos.z + uz * m] : null; }
  function before(dt, o, push) {
    if (!J) return null; if (J.state === 'ask') { if (push || carry.open) { gather.ask.shut(); J = null; return o; } if (gather.ask.isOpen) return { ...o, move: NONE, run: false }; if (J && J.state === 'ask') J = null; return o; }
    if (J.state === 'hold') { const h = gather.held; if (push || carry.open || (!h && ring <= 0)) { gather.ask.ringOff(); hush(); J = null; return o; } if (h) hum ||= sounds.play('ring fills') || { h: null }; else hush(); ring = clamp(ring + (h ? dt / R.hold : -dt * 1.6), 0, 1); gather.ask.fill(ring, { ticks: 12, number: null, word: '' }); if (ring >= 1) { hush(); sounds.play('ring full'); over = 0.35; work(); } return { ...o, move: NONE, run: false }; }
    if (push || carry.open) { if (J.state === 'fly') { put(); } J = null; return o; }
    const p = J.piece, s = J.state !== 'last' && off(p, me, CLEAR); if (s) { const dx = s[0] - me.pos.x, dz = s[1] - me.pos.z; return { ...o, move: { x: 0, y: 1, mag: 0.5 }, run: false, yaw: Math.atan2(dx, dz) }; }
    const [x, z] = mid(p), yaw = Math.atan2(x - me.pos.x, z - me.pos.z); look(dt, p, yaw); return { ...o, move: NONE, run: false, yaw, face: me.speed < 0.2 && Math.abs(wrap(yaw - me.heading)) > 0.3 ? yaw : me.turning?.on ? yaw : null };
  }
  // (the view goes round to it by itself, slowly, unless you look about yourself)
  function look(dt, p, yaw) { if (performance.now() - input.lookedAt < 1400) return; const k = 1 - Math.exp(-dt * 1.7), d = wrap(yaw - view.yaw); if (view.own || Math.abs(d) > 0.35) view.yaw += (view.own ? d : d - Math.sign(d) * 0.35) * k; if (view.own) { const [x, z] = mid(p); view.pitch += (clamp(Math.atan2(floor(x, z) + 0.7 - me.pos.y - 1.62, Math.hypot(x - me.pos.x, z - me.pos.z)), -0.9, 0.3) - view.pitch) * k; } }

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
    here, sign, use, before, mate, through: T, get busy() { return !!J; }, get job() { return J; },
    stop() { if (!J) return; if (J.state === 'ask') gather.ask.shut(); else if (J.state === 'hold') { gather.ask.ringOff(); hush(); } else if (J.state === 'fly') put(); J = null; },
    update(dt) {
      for (let i = soon.length; i--;) if ((soon[i][0] -= dt) <= 0) soon.splice(i, 1)[0][1](); fly(dt); if (over > 0 && (over -= dt) <= 0) gather.ask.ringOff(); if (J && (J.state === 'work' || J.state === 'fly' || J.state === 'last')) step(dt);
      // (what can stand where: looked at again now and then while you are by it, as trees go and grow; and the light put on the ground as it is drawn from here)
      if ((looked -= dt) > 0 || !plans.any) return; looked = LOOKS; const near = plans.runs.some((Q) => Q.pieces.some((p) => !p.built && !p.off && Math.hypot(p.a[0] - me.pos.x, p.a[1] - me.pos.z) < 30)); if (!near) return; const was = plans.runs.map((Q) => Q.pieces.map((p) => (p.ok ? 1 : 0)).join('')).join(); if (!J) plans.look(); const now = plans.runs.map((Q) => Q.pieces.map((p) => (p.ok ? 1 : 0)).join('')).join(); if (now !== was || !seated || Math.hypot(seated[0] - me.pos.x, seated[1] - me.pos.z) > 9) { seated = [me.pos.x, me.pos.z]; redraw(); }
    },
  };
  return B;
}
