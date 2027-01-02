// YOUR PARTNER, ASKED FOR HELP: come up to them and press E, or O from anywhere, and a small sheet of light stands beside them with what can be asked (ordersheet.js). They answer aloud and go, and do it with their own hands
// until told otherwise (jobs.js). The one who leads, by the titles you picked, says now and then what would be sensible next (next.js), and goes ahead a little way if you come. And small things nobody asks for: some of a full pack
// put away for you, berries when you are hungry. One of systems.js's.
//   O.leads(dt, others) -> true      main.js partnerStep: they are at something of their own this frame, and were walked for it; false: they follow you as ever
//   O.doing  the words under their name over their head; O.speaks: they are shown however near they are      O.flat  how much their legs lie on a slope (gather.js flat)
//   O.ask(id, what)   as if it was pressed on the sheet: 'come' | 'wait' | 'gather', 'wood' | 'build' | 'watch'        O.now  the order they have, or null
//   O.calls(what, { at, text, say }) for others (danger, weather): your partner calls something out, by its recorded name: shown over them for a moment, whatever they are at
//   O.tell()  "What should I do?" asked: they say it in whole sentences, and lead the way if there is one (advise.js)      O.next()  what is sensible now (next.js), for whoever wants it        in the save: { order, pack, job }
// ORDERS ARE ONLY AS LONG AS YOU SAY: 'come' ends any of them. Told in the lab, they begin once they can get out of the door.
import * as THREE from 'three';
import { count, bestTool, room, add } from '../../labs/holo-ui/logic.js?v=9';
import { UNIT, spotOf } from '../../labs/holo-ui/unit.js?v=1';
import { PAGES } from '../../labs/holo-ui/holo.js?v=10';
import { RULES } from './rules.js?v=13';
import { ORDERS as R, rankOf, isDark } from './rules_orders.js?v=8';
import { DANGER } from './rules_danger.js?v=11';
import { lentOut, inTheWayOf, huntersAt, led, pour, hurtOf, onBody } from './jobrules.js?v=13';
import { makeMateWork } from './matework.js?v=20';
import { makeJobs } from './jobs.js?v=19';
import { makeSheet } from './ordersheet.js?v=18';
import { askTrips, wanted } from './ordersum.js?v=12';
import { next, makeHints, BUILDS } from './next.js?v=10';
import { advise, about } from './advise.js?v=1';
import { barsFor } from './cablesum.js?v=5';
import { handy } from './plans.js?v=13';
import { inIt } from './batch.js?v=13';
import { takeOut, wants, meantFor, makeOut } from './stores.js?v=12';
import { wrap, tooThick } from './reach.js?v=22';

const NONE = { x: 0, y: 0, mag: 0 }, DIGITS = [1, 2, 3, 4, 5, 6, 7], len = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const RISES = (DANGER.mate.kneels.up || 0.8) + 0.1;
const OK = { wood: 'lets gather wood', stone: 'lets gather stone', stick: 'okay', berries: 'lets pick berries', ore: 'lets gather ore' };
export async function make(G) {
  const { scene, camera, canvas, input, me, partner, people, view, carry, gather, sounds, isle, base, signs, lab } = G, had = G.had || {}, at = new THREE.Vector3(), V = new THREE.Vector3(), name = () => people.name || partner.name || 'Your partner', titles = RULES.who.titles, above = Math.sign(rankOf(titles[partner.id]) - rankOf(titles[me.id])), S = () => G.of.stations, play = (n, o) => sounds.play(n, o);
  let row = null, says = null, order = null, asking = null, ahead = null, called = null, t = 0, size = { W: 1, H: 1 }, helped = 20, soon = [], carrying = null, away = false, turns = false, rises = 0;
  const say = (line, o = {}) => { const r = sounds.say?.(line, { at: () => people.headOf(partner, at) }); if (r || o.text) { says = { line, text: o.text || null, t: o.text ? o.secs || R.hints.shows : r?.secs || 1.5 }; } return r; };
  const M = makeMateWork(G), J = makeJobs(G, { M, R, say, done: over }), H = makeSheet({ camera, name: name(), way: G.address?.get?.('ask') || 'A' }), hints = makeHints({ R: R.hints });

  // ── what can be asked, now ──
  const owns = (tool) => !!bestTool(carry.inv, tool) || (S()?.boxes() || []).some((c) => bestTool(c.box, tool)), planned = () => base.plans.all().some((p) => !p.off && (!p.built || p.to)), light = () => [...(S()?.recs.values() || [])].some((b) => !b.built && b.K);
  function cells(sub = null) {
    if (sub === 'gather') return [...R.gathers.filter((g) => g.id !== 'ore' || G.of.ore).map((g) => ({ id: 'gather:' + g.id, word: g.word, item: g.shows, dull: g.tool && !owns(g.tool) ? `needs ${g.tool === 'axe' ? 'an axe' : 'a pick'}` : g.id === 'ore' && !G.of.ore.found.size ? 'none found yet' : '' })), { id: 'back', word: 'Back', draws: 'back' }];
    const list = R.asks.map(([id, word]) => ({ id, word: id === 'build' && J.mendable && !planned() && !light() ? 'Mend the wall' : word, draws: id, dull: id === 'build' && !planned() && !light() && !J.mendable ? 'nothing planned' : id === 'come' && !order ? 'with you now' : '' })), B = G.of.armour;
    if (B?.theirs?.size) list.push({ id: 'armor', word: 'Armor back', item: [...B.theirs][0], dull: len([me.pos.x, me.pos.z], [partner.pos.x, partner.pos.z]) > 3 ? 'come closer' : B.room() ? '' : 'pack is full' }); return list;          // (what they wear of the dinosaur armour, taken back: armour.js)
  }
  function open(sub = null) { if (!may()) return; row = sub; H.show(cells(sub), sub === 'gather' ? 'Gather what?' : name()); play('card opens'); }
  const shut = (quiet = false) => { if (!H.open) return; H.show(null); row = null; if (!quiet) play('card shuts'); }, may = () => (!G.may || G.may()) && !carry.open && !gather.job && !gather.ask.isOpen && !asking && !base.open && !G.craft?.up && !(G.of.stations?.busy) && !G.of.home?.room?.inside /* (at home nobody is sent anywhere) */;
  function press(id) {
    const c = H.cells?.find((q) => q.id === id); if (!c || c.dull) return; if (id === 'back') { row = null; H.show(cells(), name()); play('switch'); return; } if (id === 'gather') { row = 'gather'; H.show(cells('gather'), 'Gather what?'); play('switch'); return; }
    shut(true); play('switch'); if (id === 'what') { tell(); return; } if (id === 'armor') { G.of.armour.back(); return; } const [k, what] = id.split(':'); ask(k, what);
  }

  // ── asked ── a question first where a number belongs to it (the math on), then they say so and go
  const needs = (g) => { let n = 0; const all = base.plans.need?.() || null, id = g.of[0]; if (id === 'wood') n += all?.left?.of ? all.left.of.wood || 0 : all?.left?.logs || 0; if (id === 'stone') n += 3 * (all?.left?.of?.rock || 0); for (const b of S()?.recs.values() || []) if (!b.built && b.K) for (const [k, m] of Object.entries(wants(b.K.of, b.put))) if (g.of.includes(k)) n += m; const have = (S()?.crates(J.front) || []).reduce((s, c) => s + count(c.box, id), 0); return Math.max(0, n - have); };
  function ask(k, what = null) {
    ahead = null; const g = k === 'gather' ? R.gathers.find((q) => q.id === what) : null; if (k === 'gather' && (!g || (g.tool && !owns(g.tool)))) { say('we need tools', { text: 'We need tools.' }); return false; }
    if (!g || !gather.math) return begin(k, g, null); const need = needs(g), load = R.load[g.id] || 10, want = wanted({ need, load, most: R.most[g.id] || load * 4 }, G.grade()), q = askTrips({ name: name(), id: g.id, need: need >= want && need ? 'The base needs' : 'You want', want, load }, { grade: G.grade(), turns: G.turns }), [ax, az] = view.ahead(), foot = new THREE.Vector3(me.pos.x + ax * 1.5, 0, me.pos.z + az * 1.5); foot.y = G.indoors(me.pos) ? me.pos.y : isle.heightAt(foot.x, foot.z);
    asking = { k, g, want, q }; play('card opens'); gather.ask.open({ at: foot, up: 1.35, wide: 0.7, who: () => (view.own ? null : me.pos), to: { x: me.pos.x, z: me.pos.z }, q, pick: (i, how) => play(how.right ? 'right' : 'wrong'), left: () => { play('card shuts'); if (asking?.q === q) asking = null; }, done: () => { play('card shuts'); if (asking?.q !== q) return; const w = asking; asking = null; begin(w.k, w.g, w.want); } }); return true;
  }
  function begin(k, g, want) {
    hints.quiet(); const far = len([me.pos.x, me.pos.z], [partner.pos.x, partner.pos.z]) > 25; if (k === 'come') { J.stop(); order = null; answer(far ? 'on my way' : 'okay'); G.saved(); return true; }
    order = { k, what: g?.id || null }; J.start(k === 'gather' ? 'gather' : k, { of: g, want, at: k === 'wait' ? [partner.pos.x, partner.pos.z] : null }); answer(k === 'gather' ? OK[g.id] : k === 'build' ? 'lets build' : k === 'watch' ? 'ill keep watch' : 'okay'); G.saved(); return true;
  }
  // (another line may be in the air: they say theirs as soon as it is over)
  const answer = (line, text = null) => { soon = soon.filter((q) => !q.answer); if (!say(line, { text })) soon.push({ t: 0.4, answer: true, tries: 6, f: () => !!say(line, { text }) }); };
  // the job is over by itself: said, and they come back to you; asked for more than there was, they say why
  function over(how) { const was = order; order = null; if (was?.own) { helped = R.helps.every; G.saved(); return; } if (how === 'enough') answer('we have what we need'); else if (how === 'built') answer(was?.k === 'build' && base.plans.all().some((p) => p.built) ? 'the fence is done' : 'done'); else if (how === 'short') answer('we dont have enough', 'Not enough to build with.'); else if (how === 'full') answer('we have what we need', 'The crates are full.'); else if (how === 'none') answer('sorry', 'None left near here.'); G.saved(); }

  // ── the one sign, near them ── looked at, and you not walking by: the last thing the key is for. While you carry armor for them it is that (armour.js); they are asked with O, or a tap on them, all the same
  const armor = () => !!G.of.armour?.gives?.().length;
  const more = {
    get busy() { return !!asking; }, use() { if (armor()) G.of.armour.give(); else open(); }, mate: () => null, update() {},
    here(p, out) {
      // (the tree they are at is not offered to you)
      const id = J.job?.thing?.id; if (id && J.job.thing.kind !== 'heap') for (let i = out.length; i--;) if (out[i].id === id && out[i].kind !== 'heap') out.splice(i, 1);
      if (asking || H.open || !may() || me.speed > 0.35 || M.busy) return; const dx = partner.pos.x - me.pos.x, dz = partner.pos.z - me.pos.z, d = Math.hypot(dx, dz); if (d > 1.9 || Math.abs(partner.pos.y - me.pos.y) > 1.2 || Math.abs(wrap(Math.atan2(dx, dz) - view.yaw)) > 0.75) return;
      out.push({ kind: 'mate', id: 'mate', x: partner.pos.x, z: partner.pos.z, r: 0.25, reach: 1.7, last: 1.1, use: true, by: more });
    },
    sign(t, T) { T.at = V.set(partner.pos.x, partner.drawnY + 1.25, partner.pos.z).clone(); T.text = armor() ? 'Give the armor' : name(); T.aside = 16; return T; },
    before(dt, o, push) { if (!asking) return null; if (push || carry.open) { gather.ask.shut(); asking = null; return o; } if (gather.ask.isOpen) return { ...o, move: NONE, run: false }; asking = null; return o; },
  };
  gather.more.push(more);

  // ── the pointer ── a press on the sheet, or on the marker over them (that is how a thumb asks from anywhere); before input.js has it
  const sheetIs = () => { const [x, y, w, h] = H.box(); return [x + w / 2 - size.W / 2, size.H / 2 - y - h / 2, w / 2, h / 2]; }; PAGES.set('orders', () => (H.open ? sheetIs() : null));          // (its place from the screen's middle)
  const where = (e) => { const b = canvas.getBoundingClientRect(); size = { W: b.width / UNIT.k, H: b.height / UNIT.k }; return spotOf(e, canvas); }, ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  function onMarker(x, y, pad) { const { W, H: T } = size; for (const P of [signs.over.label, signs.over.away]) { if (!P.group.visible) continue; ndc.set(x / W * 2 - 1, 1 - y / T * 2); ray.setFromCamera(ndc, camera); const m = P.meet(ray); if (m && m.x > -pad && m.y > -pad && m.x < P.w + pad && m.y < P.h + pad) return true; } return false; }
  // (a thumb asks by the marker, or by a tap on your partner themselves: there is no key O on a phone, and beside you they have no sign. Hurt, and near: that helps them up)
  const HEAD = new THREE.Vector3(), FEET = new THREE.Vector3(); let tapped = null; const onThem = (x, y) => { FEET.copy(partner.pos).setY(partner.drawnY).project(camera); HEAD.copy(partner.pos).setY(partner.drawnY + (hurtOf(G.of) ? 1.3 : 1.85)).project(camera); return camera.position.distanceTo(partner.pos) < R.taps.far && onBody(x, y, FEET, HEAD, size); };
  const asks = () => { if (hurtOf(G.of)) { if (len([me.pos.x, me.pos.z], [partner.pos.x, partner.pos.z]) < R.taps.help) G.of.danger.help(); return; } open(); };
  canvas.addEventListener('pointerup', (e) => { const q = tapped; tapped = null; if (!q || q.id !== e.pointerId || performance.now() - q.t > R.taps.ms || H.open || !may()) return; const [x, y] = where(e); if (Math.hypot(x - q.x, y - q.y) < R.taps.px && onThem(x, y)) { e.stopImmediatePropagation(); asks(); } }, true);
  canvas.addEventListener('pointerdown', (e) => { if (carry.open || base.open) return; const [x, y] = where(e), touch = e.pointerType === 'touch', eat = () => { e.stopImmediatePropagation(); e.preventDefault(); if (touch) input.touch = true; }; if (H.open) { if (H.over(x, y, size.W, size.H)) { eat(); const id = H.hit(x, y, size.W, size.H, touch ? 5 : 0); if (id) press(id); } else shut(); return; } tapped = null; if (onMarker(x, y, touch ? 16 : 4) && may()) { eat(); asks(); } else if (touch && !signs.hit?.(camera, x, y, size.W, size.H, 10)) tapped = { id: e.pointerId, x, y, t: performance.now() }; }, true);
  canvas.addEventListener('pointermove', (e) => { if (!H.open || e.pointerType === 'touch') return; const [x, y] = where(e), id = H.hit(x, y, size.W, size.H); H.hot(id); hovering = !!id; canvas.style.cursor = id ? 'pointer' : ''; }); let hovering = false;

  // ── what is so just now, for the next sensible thing ──
  const friendly = () => G.scare?.() === 'friendly';
  function facts() {
    const s = S(), has = (id) => count(carry.inv, id) + (s?.boxes() || []).reduce((n, c) => n + count(c.box, id), 0), P = base.plans.all().filter((p) => !p.off), up = P.filter((p) => p.built).length, stands = (k) => !!s?.all(k).length;
    // (what melts in a smelter and what lies ready in it is yours as well: with two bars in it they led on to the same iron again)
    const melts = (id) => (s?.all('smelter') || []).reduce((n, b) => n + inIt(b.data, id, 'smelter'), 0);
    const F = { get mark() { const A = advise(F, world(F)); return A ? [A.id, ...A.lines, [...(s?.recs.values() || [])].filter((b) => b.built).length, up].join('|') : ''; }, axe: owns('axe'), pick: owns('pick'), wood: has('wood'), get trees() { return !!trees(0); }, digs: !!bestTool(carry.inv, 'pick'), parts: has('stone') >= 1 && has('stick') >= 1 && has('vine') >= 2, crate: stands('crate'), bench: stands('bench'), smelter: stands('smelter'), planned: P.length > 0, fence: P.length ? up / P.length : 0, ring: base.plans.runs.some((q) => q.closed && q.pieces.length && q.pieces.every((p) => p.built || p.off)),
      saw: G.of.saw?.got ?? true, ore: has('ore'), iron: has('iron') + melts('iron'), copper: has('copper') + melts('copper'), power: G.of.power?.made?.() ?? s?.power?.() ?? 0, radio: !!G.of.home?.power?.running?.(), message: !!G.of.home?.S?.sent, calls: !!G.of.home?.calls, read: !!G.of.home?.S?.read, asked: !!G.of.home?.asks, way: !!G.of.home?.S?.way, get friends() { return (isle.tame?.list?.() || []).filter((m) => m.tame).length; }, incubator: stands('incubator'), egg: !!s?.all('incubator').some((b) => b.data?.egg) || Object.keys(G.of.eggs?.kin || {}).length > 0, get lacks() { const L = base.plans.need?.().left.of || {}, id = ['wood', 'rock', 'iron'].find((q) => (L[q] || 0) > handy(q, has)); return id ? { rock: 'stone' }[id] || id : null; }, fabricator: (s?.power?.() ?? 0) >= 3, drink: carry.vital.drink, food: carry.vital.food, berries: count(carry.inv, 'berries'), hour: isle.sunHour ?? isle.hour, dark: isDark(isle.sunHour ?? isle.hour), friendly: friendly(), far: len([me.pos.x, me.pos.z], J.front) }; return F;
  }
  // ── what to do, said so that it can be done ── (advise.js) asked, and when you seem to be stuck
  function world(f) {
    const s = S(), c = G.of.power?.cable, bare = ['wheel', 'goodwheel'].flatMap((k) => s?.all(k) || []).find((b) => c && c.away(b) && !c.laid(b)), lights = [...(s?.recs.values() || [])].filter((b) => !b.built && b.K);
    return { has: (id) => count(carry.inv, id) + (s?.boxes() || []).reduce((n, q) => n + count(q.box, id), 0), stands: (k) => (k === 'hand' ? true : k === 'fabricator' ? f.fabricator : !!s?.all(k).length), owns, saw: f.saw, left: (k) => { const b = lights.find((q) => q.kind === k); return b ? wants(b.K.of, b.put) : null; }, cable: bare ? { n: bare.cab?.way?.n || barsFor(Math.max(1, len([bare.x, bare.z], [lab.x, lab.z]) - lab.r)) } : null, made: f.power };
  }
  const told = new Set(); let toldAt = -1e9;
  function tell() {
    if (t - toldAt > R.hints.again) told.clear(); toldAt = t; const f = facts(), W = world(f), now = (q) => !!(q.can && !q.can(f)), but = (q) => told.has(about(q.id)) || now(q);
    let A = advise(f, W, { but, again: told.size > 0 }); if (!A && told.size) { told.clear(); A = advise(f, W, { but: now }); } hints.quiet(); ahead = null; if (!A) { answer('okay', "We've done it all.\nDo what you like."); return null; } told.add(A.what); says2(A, true); return A;
  }
  // (all of it in words over them, as long as it takes to read; the way is led by one who leads, and by anybody you asked; not out of the lab, and not away from an order)
  function says2(A, leads) {
    const text = A.lines.join('\n'), last = A.lines[A.lines.length - 1]; says = null; answer(A.line, text); if (says) says.t = 3 + 2.5 * A.lines.length; if (BUILDS.has(A.id) || A.what === 'bench') S()?.tells?.();
    if (!leads || order || J.job || G.indoors(me.pos)) return; const W = A.go === 'desk' ? deskWay() : null, to = W ? W.to : A.go ? placeFor(A.go) : null;
    if (to) ahead = { ...W, to, close: A.go === 'water' ? 0.8 : A.go === 'nest' || (A.go === 'friend' && count(carry.inv, 'berries') >= 5) ? 6 : 2.6, text: last, t: -1.5, idle: -3, near: len([me.pos.x, me.pos.z], to), most: 180 + len([me.pos.x, me.pos.z], to) };
  }
  // (the trees near you that the best axe you have on you goes through, the nearest first)
  const trees = (from) => { const axe = bestTool(carry.inv, 'axe'), x = me.pos.x, z = me.pos.z, off = (q) => Math.hypot(q.x - x, q.z - z); if (!axe) return null; for (const r of [45, R.hints.wood]) { const q = isle.near(x, z, r).trunks.filter((q) => q.wood && !q.young && off(q) >= from && off(q) < r && !tooThick({ kind: 'tree', r: q.r }, axe)).sort((a, b) => off(a) - off(b))[0]; if (q) return [q.x, q.z]; } return null; };
  // where they go ahead to: the water, a tree, the plan, the base, an animal that eats from the hand (or berries for it), a nest; or null
  function placeFor(go) {
    const p = [me.pos.x, me.pos.z]; if (go === 'base') return len(p, J.front) > 8 ? J.front : null; if (go === 'fence') { const n = base.plans.next(p, 200); if (n) { const q = n.piece; return [(q.a[0] + q.b[0]) / 2, (q.a[1] + q.b[1]) / 2]; } return null; }
    if (go === 'water') { for (let r = 6; r <= 90; r += 7) for (let k = 0, n = Math.ceil(r * 0.7); k < n; k++) { const a = k / n * 6.2832, w = carry.waterAt?.(p[0] + Math.sin(a) * r, p[1] + Math.cos(a) * r, 0); if (!w || !w.fresh) continue; for (let d = 0; d < r; d += 0.5) { const x = p[0] + Math.sin(a) * d, z = p[1] + Math.cos(a) * d; if (carry.waterAt(x, z, 0)?.fresh) return [x - Math.sin(a) * 0.5, z - Math.cos(a) * 0.5]; } return [w.x, w.z]; } return null; }
    if (go === 'trees') return trees(6); if (go === 'ore') { if (!bestTool(carry.inv, 'pick')) return null; const L = (isle.sites || []).map((q) => isle.site(q.id)).filter((q) => q && q.left > 0 && q.ore === 'iron').map((q) => [q.x + Math.sin(q.heading) * 2.5, q.z + Math.cos(q.heading) * 2.5]).sort((a, b) => len(a, p) - len(b, p))[0]; return L && len(L, p) < R.hints.ore && len(L, p) > 6 ? L : null; }
    if (go === 'nest') { const n = (isle.nests?.all || []).filter((q) => isle.nests.of(q.id)?.may).map((q) => [q.x, q.z]).sort((a, b) => len(a, p) - len(b, p))[0]; return n && len(n, p) < R.hints.ore && len(n, p) > 9 ? n : null; }
    if (go === 'friend') { if (count(carry.inv, 'berries') < 5) return placeFor('bush'); const o = (isle.tame?.offers?.(p[0], p[1], R.hints.wood) || []).find((q) => q.may && !q.tame && q.eats !== 'meat' && len([q.x, q.z], p) > 9); return o ? [o.x, o.z] : null; }
    const N = isle.near(p[0], p[1], 45), L = go === 'bush' ? N.bushes.filter((q) => q.berries) : go === 'loose' ? (N.loose || []).filter((q) => q.kind === 'stone') : []; let best = null, least = 1e9; for (const q of L) { const d = len([q.x, q.z], p); if (d > 6 && d < least) { least = d; best = q; } } return best && [best.x, best.z];
  }
  // to the radio desk: round the lab to an end of the hall behind it, the nearer one if there is a way there, and down it to the machine room's door; null: you are there
  function deskWay() { const [a, b] = G.of.home?.waysIn?.() || [], p = [me.pos.x, me.pos.z]; if (!a || len(a[1], p) < 7 || len(b[1], p) < 7) return null; const via = ([end, by], or = null) => ({ to: end, then: by, or, in: 'Down this hall.', done: G.of.home.doorOpen ? 'In here.' : 'Behind this door.' }); return via(a, via(b)); }
  // a few steps ahead, and waiting till you come: as long as you do
  // (not while something hunts at the base: looked at twice a second)
  let hunts = false, huntsAt = -1; const hunters = () => { if (t >= huntsAt) { huntsAt = t + 0.5; hunts = huntersAt(G.of); } return hunts; };
  function going(dt, others) {
    if (hunters() || me.pos.y < -50) { ahead = null; J.going.stop(); return false; }
    const A = ahead, y = [me.pos.x, me.pos.z], p = [partner.pos.x, partner.pos.z], how = led(A, { yours: len(y, A.to), left: len(p, A.to), apart: len(y, p), both: me.speed > 0.6 && partner.speed > 0.6, hands: gather.busy }, dt, R.hints);
    // (at the end of the hall: down it, and at its door they say that this is it)
    if (how === 'there' && A.then) { Object.assign(A, { to: A.then, then: null, hall: true, text: A.in, close: 2, near: len(y, A.then), t: 0, idle: 0 }); J.going.stop(); return true; }
    if (how !== 'waits' && how !== 'goes') { if (how === 'there' && A.done) called = { text: A.done, t: 5 }; if (how !== 'hands') ahead = null; J.going.stop(); return false; }
    if (how === 'waits') { const w = Math.atan2(y[0] - p[0], y[1] - p[1]); J.idle(dt, others, Math.abs(wrap(w - partner.heading)) > 0.9 ? w : null); return true; }
    const v = Math.max(1.5, Math.min(3.6, me.speed + 0.3)); if (A.hall) { const d = len(p, A.to) > 0.3; G.people.walk(dt, partner, d ? A.to : null, d ? v : 0, { face: null, others }); G.people.heed(partner, null); return true; }
    if (J.go(dt, others, A.to, { near: A.close - 0.2, v }) === 'lost') { if (A.or) { Object.assign(A, A.or, { or: null, near: len(y, A.or.to), t: 0, idle: 0 }); return true; } ahead = null; return false; } return true;
  }

  // ── small help nobody asked for ── a full pack: some of it over to them as light, to the crate, and back; hungry: berries
  const RAWS = ['wood', 'stone', 'rock', 'ore', 'copperore'], own = makeOut(RAWS);
  function helps(dt) {
    const box = S()?.crate, open1 = !!box?.up; own.step(open1 && !box.at?.guest, (id) => count(carry.inv, id));
    if ((helped -= dt) > 0 || away || open1 || order || ahead || carrying || G.indoors(me.pos) || gather.busy || carry.beam.busy || len([me.pos.x, me.pos.z], [partner.pos.x, partner.pos.z]) > 6) return; helped = 1.5; const s = S();
    if (carry.vital.food < R.helps.hungry && !count(carry.inv, 'berries') && count(J.pack, 'berries') && carry.fits('berries', 1)) { const n = carry.fits('berries', Math.min(R.helps.hands, count(J.pack, 'berries'))); takeOut(J.pack, 'berries', n); say('lets eat', { text: 'Have some berries.' }); carry.take('berries', n, [partner.c.bones.WristR.getWorldPosition(new THREE.Vector3()).toArray()], { spread: [0.1, 0.05, 0.1] }); helped = R.helps.every; G.saved(); return; }
    // (what they still have on them from a job that is over: to a crate that is near, else to you)
    const over1 = J.pack.slots.find((q) => q && q.id !== 'berries'); if (over1) { const c = J.crateFor(over1.id, 1), to = c && len([c.b.x, c.b.z], [me.pos.x, me.pos.z]) < R.helps.crate && J.beside(c.b); if (to) carrying = { c, to, id: over1.id, n: Math.min(over1.n, room(c.box, over1.id)), t: 0 }; else if (carry.fits(over1.id, over1.n) >= over1.n) { const { id, n } = over1; takeOut(J.pack, id, n); carry.take(id, n, [partner.c.bones.WristR.getWorldPosition(new THREE.Vector3()).toArray()], { spread: [0.2, 0.1, 0.2] }); G.saved(); } else helped = R.helps.every; return; }
    // (a piece of the wall was clawed at, and nothing is asked of them: they mend it, the ones near you, while you are about)
    if (!hunters() && !isDark(isle.sunHour ?? isle.hour) && J.mendNear([me.pos.x, me.pos.z], R.helps.mends)) { order = { k: 'build', own: true }; J.start('build', { at: [me.pos.x, me.pos.z], mends: R.helps.mends }); return; }
    // (what is raw and heaviest of it, as much as they can carry: but not what something you have planned still wants. Ten logs for a water wheel, and half of them went back to the crate four times over)
    if (carry.fits('wood', 2) > 1) return; const meant = meantFor([...(s?.recs?.values() || [])], base.plans.need?.().left.of), raw = RAWS.map((id) => [id, count(carry.inv, id) - Math.max(meant[id] || 0, own.out[id] || 0)]).sort((a, b) => b[1] - a[1])[0]; if (!raw || raw[1] < 6) return; const c = s && J.crateFor(raw[0], 1); if (!c || len([c.b.x, c.b.z], [me.pos.x, me.pos.z]) > R.helps.crate) return; const to = J.beside(c.b); if (!to) return;
    const n = Math.min(R.load[raw[0]] || 8, Math.ceil(raw[1] / 2), room(c.box, raw[0])); if (n < 2) return; takeOut(carry.inv, raw[0], n); carry.A.changed(); add(J.pack, raw[0], n); s.fly([{ id: raw[0], n, from: null }], () => partner.c.bones.WristR.getWorldPosition(new THREE.Vector3())); say('ill put it away', { text: "I'll put it away" }); carrying = { c, to, id: raw[0], n, t: 1.1 }; G.saved();
  }
  function carries(dt, others) {
    const C = carrying; if (C.done == null && !J.crates().includes(C.c)) { carrying = null; helped = 2; J.going.stop(); return false; } if (C.t > 0) { C.t -= dt; J.idle(dt, others, Math.atan2(me.pos.x - partner.pos.x, me.pos.z - partner.pos.z)); return true; } if (C.done != null) { J.idle(dt, others); if ((C.done -= dt) <= 0) { carrying = null; helped = 4; J.going.stop(); } return true; }
    const w = J.go(dt, others, C.to, { near: 0.25, v: 1.9, face: Math.atan2(C.c.b.x - partner.pos.x, C.c.b.z - partner.pos.z) }); if (w === 'lost') { carrying = null; helped = R.helps.every; return false; } if (w === 'there') { C.n = pour(J.pack, C.c.box, C.id, C.n); if (!C.n) { carrying = null; helped = 4; return true; } S().changed(C.c); C.done = 0.3 + S().fly([{ id: C.id, n: C.n, from: partner.c.bones.WristR.getWorldPosition(new THREE.Vector3()) }], () => C.c.b.to((Math.random() - 0.5) * 0.4, 0.75, 0), { each: (_, __, q) => play(C.id === 'wood' ? 'log set' : 'stone laid', { at: q }) }); G.saved(); } return true;
  }

  // they are not to be had for a while: the two of you go home and back together; you are down, or asleep, and they are by you; they are hurt, and sit till you help them up. What they were at is let go of at once (the axe
  // lowered, what was on its way kept), and gone on with after that
  function lent(dt) {
    if (G.of.danger?.mate?.down) rises = RISES; else if (rises > 0) rises -= dt; if (!lentOut(G.of) && !(rises > 0)) { away = false; return false; }
    if (!away) { away = true; J.breaks(); carrying = ahead = null; turns = false; if (hurtOf(G.of)) { says = called = null; soon.length = 0; } } return true;
  }
  // told to wait, or on watch, just where a building is to rise or on the line of the piece you put up: they are walked off it as if they had nothing to do (stations.js and build.js mate), and stay there
  function inTheWay() {
    const k = J.job?.kind; if ((k !== 'wait' && k !== 'watch') || J.running) return false; const s = S(), w = base.build?.job; return inTheWayOf([partner.pos.x, partner.pos.z], { piece: w && !['ask', 'hold'].includes(w.state) ? w.piece : null, rising: [...(s?.recs.values() || [])].filter((b) => !b.built && b.K && s.full(b)) });
  }

  const O = {
    M, jobs: J, sheet: H, hints, tell, ask, open, shut, facts, next: () => next(facts()), get now() { return order; }, get asking() { return asking; }, rank: above, get flat() { return M.flat; }, get busy() { return H.open; },
    // (P: the sheet folds, a question is put away unanswered; what they are at goes on)
    aside() { const some = H.open || !!asking; if (H.open) shut(true); if (asking) { gather.ask.shut(); asking = null; } return some; },
    // (over their head: what they say, while they say it in words; else what they are doing)
    get doing() { return hurtOf(G.of) ? R.doing.hurt : says?.text || called?.text || ahead?.text || (order ? J.doing : carrying ? 'Putting it away' : ''); }, get speaks() { return hurtOf(G.of) || !!says?.text || !!called?.text || !!ahead; }, get works() { return !!order || !!carrying || !!ahead; },
    calls(what, { text = null, secs = 4 } = {}) { const r = say(what); if (text) called = { text, t: secs }; return !!r; },
    keys() {
      M.keys(); const free = document.activeElement?.tagName !== 'INPUT'; if (free && input.tap('KeyO')) { if (H.open) shut(); else open(); } if (!H.open) return; carry.numbers = false; if (carry.open || base.open || gather.job) { shut(true); return; }
      for (const d of DIGITS) if (input.tap('Digit' + d) || input.tap('Numpad' + d)) { const c = H.cells?.[d - 1]; if (c) press(c.id); return; } if (input.tap('Escape')) { if (row) { row = null; H.show(cells(), name()); } else shut(); } else if (input.tap('KeyE') || input.tap('Enter')) shut();
    },
    leads(dt, others) { if (order?.own && len([me.pos.x, me.pos.z], [partner.pos.x, partner.pos.z]) > R.helps.mends * 2) { order = null; J.stop(); helped = R.helps.every; } if (G.of.canoe?.aboard) return false; /* (they are in the canoe with you) */
      // (on the way home or back, and there: the two of you go together, home.js)
      if (lent(dt)) return false;
      // (asked something: they stand, turn to you and look at you till it is said; a swing under way is finished first, and nobody stands to talk while they run from something)
      if ((H.open || asking) && !M.busy && !J.running && len([me.pos.x, me.pos.z], [partner.pos.x, partner.pos.z]) < R.talks) { const w = Math.atan2(me.pos.x - partner.pos.x, me.pos.z - partner.pos.z); if (Math.abs(wrap(w - partner.heading)) > 0.5) turns = true; else if (Math.abs(wrap(w - partner.heading)) < 0.08) turns = false; J.idle(dt, others, turns ? w : null, true); return true; } turns = false;
      // (up on the lookout and wanted for something else: down its ladder first)
      if (J.job?.kind !== 'watch' && (order || J.job || carrying || ahead)) { const g = G.of.defence?.lookout?.down(dt); if (g) { G.people.walk(dt, partner, g.to, g.v, { face: g.face, others }); G.people.heed(partner, null); return true; } }
      if (!G.of.defence?.lookout?.up(partner) && inTheWay()) { J.moved(); return false; }          // (up there they stand in nobody's way)
      if (order || J.job) return J.step(dt, others); if (M.busy) return M.step(dt, others); if (carrying) return carries(dt, others); if (ahead && G.may()) return going(dt, others); return false;
    },
    step(dt) {
      t += dt; lent(0); M.late(dt); J.tick(dt); for (let i = soon.length; i--;) { const q = soon[i]; if ((q.t -= dt) > 0) continue; if (q.f() || --q.tries <= 0) soon.splice(i, 1); else q.t = 0.5; } if (says && (says.t -= dt) <= 0) says = null; if (called && (called.t -= dt) <= 0) called = null;
      if (H.open || H.panel.group.visible) { if (H.open) carry.numbers = false; const W = innerWidth / UNIT.k, T = innerHeight / UNIT.k; size = { W, H: T }; H.update(dt, { W, H: T, at: V.set(partner.pos.x, partner.drawnY + 1.86, partner.pos.z), touch: input.touch, tall: W < 700 }); if (H.open) carry.hung.push(sheetIs()); /* (no line of light is written across it: it waits, or is said at the foot: carry.js) */ if (H.open && !G.may()) shut(true); if (!H.open && hovering) { hovering = false; canvas.style.cursor = ''; } }
      if (!G.may()) return; helps(dt); const hold = !!(away || gather.busy || H.open || asking || carry.open || order || carrying || ahead || hunters() || sounds.saying || len([me.pos.x, me.pos.z], [partner.pos.x, partner.pos.z]) > 14), h = hints.step(dt, facts, { above, busy: hold || G.indoors(me.pos), hold });
      if (h) { const f = facts(), A = advise(f, world(f), { id: h.id }); if (A) says2(A, above > 0); else say(h.line, { text: h.text }); }
    },
    draw(r) { H.draw(r); },
    plain: () => { const q = J.plain(); if (order?.own) delete q.job; return { ...(order && !order.own ? { order } : {}), ...q }; },
  };
  // (what was saved: what they carry, the logs of a tree that was going over, and the order they were at, gone on with where it was)
  if (Array.isArray(had.lying)) for (const q of had.lying) if (q && q.n > 0) carry.ground.put(q.id, q.n, q.x, q.z);
  if (had.pack) for (const [id, n] of had.pack) try { add(J.pack, id, n); } catch (_) { /* a thing this build does not know */ }
  if (had.order && had.job) { const g = had.job.of ? R.gathers.find((q) => q.id === had.job.of) : null; order = had.order; J.start(had.job.kind, { of: g, want: had.job.want, at: had.job.at, n: had.job.n, left: had.job.left || [], hid: !!had.job.hid }); }
  return O;
}
