// WHAT STOPS A WALKER, indoors and out: the lab's walls, doors and furniture (pi-nebula/src/walls.js, as the station's), the trunks and
// the animals, the boulders and their pieces, trees lying felled and stumps (labs/dino/walk.js: a stump lets you round it), water deeper
// than the waist and ground too steep. Plain arithmetic, no page (tests/stops.test.mjs).
//   const W = makeWays({ walls, land, indoors })   land(): the island, or null while the lab is still in its yard: { near(x, z, r), waterDepthAt, heightAt }; indoors(x, z): is that the lab's own floor?
//   W: the walls as they are, but W.move(pos, dx, dz, r) meets the things outside too, and W.reach(from, dir, len) (a camera's line)
//   stops at an animal and at a boulder; W.behind(x, z): the shapes of those; W.ground(x, z): the land's height; W.wading(x, z): how deep the water stands (m); W.clear(ax, az, bx, bz): could someone walk straight there
import { step, things, inside, BODY, STUMP } from '../../labs/dino/walk.js?v=6';
// head: heights over the feet a head is felt at, and its half width; aside: how far to the side a way round something small is looked for, nearest first; apart: middles, metres, that two people keep between them (squeeze: pushed at for `pushed` seconds; your partner past you in a doorway: `slips`, after `lets`; leading the way, after `circles` of trying to get round you, and at last by `thin`: you in the very middle of a doorway);
// indoors: the highest step up on the lab's own floor, metres (the walls' own: pi-nebula/src/walls.js BODY.stepUp); waist: metres of water that stop you; slow: how much of your pace is left at that depth; steep: metres up for each metre along
export const OUT = { indoors: 0.36, waist: 1.0, slow: 0.45, steep: 1.15, bank: 2, stride: 0.3, brush: 0.05, round: 4, tall: 0.45, apart: 0.84, squeeze: 0.5, pushed: 1.4, circles: 2.6, lets: 0.4, slips: 0.34, thin: 0.3, aside: [0.12, 0.24, 0.36, 0.48, 0.6, 0.72], head: [1.56, 1.7], brow: 0.16 };
export const paceIn = (depth) => 1 - (1 - OUT.slow) * Math.max(0, Math.min(1, (depth - 0.08) / (OUT.waist - 0.08)));
// may a step end here? from, to: [x, z]; both read off the land
export function mayStand(land, x0, z0, x, z) {
  const h0 = land.heightAt(x0, z0), h1 = land.heightAt(x, z), l = Math.hypot(x - x0, z - z0), deep = land.waterDepthAt(x, z);
  if (deep > OUT.waist && deep > land.waterDepthAt(x0, z0) - 1e-6) return false;       // (someone too deep already may always go back to the shallows)
  // (on the open ground the slope is felt over a stride ahead, whatever the length of this step: so it is the same bank for a walker, a runner and
  // whoever comes after them on their tracks, at any number of pictures a second. land.ground: the ground itself, where a floor may lie over it)
  const G = land.ground || land.heightAt, g0 = land.ground ? G(x0, z0) : h0; if (land.ground && (Math.abs(g0 - h0) > 0.05 || Math.abs(G(x, z) - h1) > 0.05)) return h1 - h0 <= l * OUT.steep + 0.02;
  if (l < 1e-6) return true; const b = Math.max(l, OUT.stride), k = b / l; return G(x0 + (x - x0) * k, z0 + (z - z0) * k) - g0 <= b * OUT.bank;
}
// how far a line goes before a thing stops it: s { x, z, r, heading, half, top (its height, the world's; left out: as high as you like) }
export function lineTo(s, from, dir, len) {
  const flat = Math.hypot(dir.x, dir.z); if (flat < 1e-4) return len;
  if (inside(s, from.x, from.z, 0)[0] > 0) return len;                               // (a head brushing it: not counted)
  const n = Math.ceil(len / 0.1); for (let i = 1; i <= n; i++) { const t = len * i / n; if (s.top != null && from.y + dir.y * t > s.top) continue; if (inside(s, from.x + dir.x * t, from.z + dir.z * t, 0.12)[0] > 0) return len * (i - 1) / n; }
  return len;
}
// ALONG SOMETHING SMOOTH: a step from (x, z) that would end inside `poly` (a shape with no hollows, its corners in order) goes along its edge instead: [dx, dz]. Someone
// inside it already is let out, never further in
export function alongside(poly, x, z, dx, dz) {
  const into = (px, pz) => { let best = null; for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length], ex = b[0] - a[0], ez = b[1] - a[1], l = Math.hypot(ex, ez) || 1, d = (ex * (pz - a[1]) - ez * (px - a[0])) / l; if (!best || d < best.d) best = { d, nx: ez / l, nz: -ex / l }; } return best; };
  const to = into(x + dx, z + dz); if (!(to.d > 0)) return [dx, dz]; const was = into(x, z);
  if (was.d > 0.02) { const k = Math.min(0, dx * was.nx + dz * was.nz), out = Math.min(was.d, Math.hypot(dx, dz) * 0.7); return [dx + was.nx * (out - k), dz + was.nz * (out - k)]; } return [dx + to.nx * to.d, dz + to.nz * to.d];
}
// THE FACES OF ANIMALS: a head, and the neck behind it, is as solid as the body, where it is just now; one high over your head you walk under, and one laid on the ground you step over. -> bars, as walk.js's
export const FACE = { low: 0.35, high: 1.75, in: 0.03, lets: 0.8 };
export const facesOf = (animals) => animals.flatMap((a) => (a.air < 2 ? a.front || [] : []).filter((f) => f.from < a.y + FACE.high && f.top > a.y + FACE.low).map((f) => ({ x: f.x, z: f.z, r: f.r, heading: f.heading, half: f.half, top: f.top, face: true, beast: a.id })));
// a step from (x0, z0) to (x, z) past them: held at one, or along its cheek. A head moves by itself: whoever it has come over is let out of it with their own steps, softly, and never gets further in
export function pastFaces(faces, x0, z0, x, z, r = BODY) {
  if (!faces.length) return [x, z]; const go = Math.hypot(x - x0, z - z0); let px = x, pz = z;
  for (let q = 0; q < 5; q++) { let moved = false; for (const s of faces) { const [m, ux, uz] = inside(s, px, pz, r); if (m <= 1e-6) continue; const [was, vx, vz] = inside(s, x0, z0, r); if (was <= FACE.in) { px += ux * m; pz += uz * m; moved = true; } else { const on = (px - x0) * vx + (pz - z0) * vz, out = Math.min(was, go * FACE.lets); if (on < out - 1e-6) { px += vx * (out - on); pz += vz * (out - on); moved = true; } } } if (!moved) break; }
  const l = Math.hypot(px - x0, pz - z0), most = go * 1.2 + FACE.in; if (l > most) { px = x0 + (px - x0) * most / l; pz = z0 + (pz - z0) * most / l; }
  const deeper = (ax, az) => faces.some((s) => { const m = inside(s, ax, az, r)[0]; return m > FACE.in + 0.01 && m > inside(s, x0, z0, r)[0] + 1e-6; }); if (!deeper(px, pz)) return [px, pz];
  // (one on either side of somebody: let out of the one they would be pushed into the other. Then whatever of their own step takes them no deeper into any is theirs)
  let dx = x - x0, dz = z - z0; for (let q = 0; q < 3; q++) for (const s of faces) { const [m, ux, uz] = inside(s, x0, z0, r), k = dx * ux + dz * uz; if (m > 0 && k < 0) { dx -= ux * k; dz -= uz * k; } }
  return deeper(x0 + dx, z0 + dz) ? [x0, z0] : [x0 + dx, z0 + dz];
}
export function makeWays({ walls, land, indoors = () => false }) {
  // (what is near, asked once a frame for each place it is asked of)
  let kept = []; const near = (L, x, z, more = 0) => { for (const k of kept) if (k.more === more && Math.hypot(k.x - x, k.z - z) < 1.5) return k; const n = L.near(x, z, OUT.round + 3 + more), own = W.skip ? n.animals.filter((a) => a.id === W.skip) : [], ridden = own.length ? { solid: things({ animals: own }), faces: facesOf(own) } : null; n.animals = n.animals.filter((a) => a.id !== W.skip && (!a.led || a.roped)); /* (the one you ride: mount.js; a baby at your heels gets out of your way by itself: heel.js. One on a rope is as solid as any: lead.js) */ const s = things(n); n.animals.filter((a) => a.air < 2).forEach((a, i) => { s[n.trunks.length + i].top = a.y + Math.max(0.3, a.long * OUT.tall); s[n.trunks.length + i].beast = a.id; }); for (const f of W.stands) s.push(...f(x, z)); const faces = facesOf(n.animals).concat(W.also ? W.also() : []), k = { x, z, more, ridden, solid: s, faces, shapes: faces.length ? s.concat(faces) : s, sight: s.slice(n.trunks.length).filter((q) => !q.low), view: s.slice(n.trunks.length + n.animals.filter((a) => a.air < 2).length).filter((q) => !q.low) }; kept.push(k); return k; };
  const W = Object.create(walls); W.stands = [];
  // THE HEAD: the walls are felt up to a person's shoulders (pi-nebula/src/walls.js BODY.heights); a bar at the height of the eyes stops them too
  const head = (x, y, z) => { for (const h of OUT.head) { if (walls.solidAt(x, y + h, z)) return false; for (let i = 0; i < 6; i++) if (walls.solidAt(x + Math.cos(i * 1.047) * OUT.brow, y + h, z + Math.sin(i * 1.047) * OUT.brow)) return false; } return true; };
  const ducks = (pos, x0, y0, z0, dx, dz, r, doorsOpen) => { if ((pos.x === x0 && pos.z === z0) || head(pos.x, pos.y, pos.z) || !head(x0, y0, z0)) return; for (const [a, b] of [[dx, 0], [0, dz]]) { pos.set(x0, y0, z0); if (Math.abs(a) + Math.abs(b) < 1e-6) continue; walls.move(pos, a, b, r, doorsOpen); if (head(pos.x, pos.y, pos.z)) return; } pos.set(x0, y0, z0); };
  W.newFrame = () => { kept = []; };
  // PEOPLE KEEP THEIR DISTANCE: `bodies`, the places of those who do (you and your partner): no step of one brings their middles nearer than an arm's
  // length, on the level or on a bank: they go round each other, or stand. Someone pushed at for a while without giving way is squeezed past, so
  // that nobody can shut another in. W.tight: they are in the small room with its one door, where you may be standing right in their way: held up by
  // you there, your partner squeezes past you too, and you past them sooner. W.leads: your partner is leading the way and you stand in it: they go round you by one side, then the
  // other, as you do round them (with no side of their own they stepped left and right by turns before you, at a bend, and stood there as long as you did), and squeeze past at last
  W.tight = false; W.leads = false; let sec = 0; const mate = { held: 0, by: false, thin: false, idle: 0, side: 0, turned: 0, pushed: 0 };
  W.bodies = []; let pushed = 0, squeeze = false, idle = 0, side = 0, turned = 0; W.tick = (dt) => { sec = dt; mate.idle += dt; if (mate.idle > 0.4) mate.held = mate.side = mate.turned = mate.pushed = 0; else mate.pushed += dt; if (mate.by && (!(W.tight || W.leads) || mate.idle > 0.5 || (W.bodies.length > 1 && Math.hypot(W.bodies[0].x - W.bodies[1].x, W.bodies[0].z - W.bodies[1].z) >= OUT.apart + 0.05))) mate.by = mate.thin = false; idle += dt; if (idle > 0.4) { pushed = 0; side = 0; turned = 0; } if (squeeze && (idle > 0.5 || (W.bodies.length > 1 && Math.hypot(W.bodies[0].x - W.bodies[1].x, W.bodies[0].z - W.bodies[1].z) >= OUT.apart + 0.2))) squeeze = false; };
  const kindly = (pos, x0, y0, z0, r, doorsOpen) => {
    const fits = (x, z) => { const L = land(), f = walls.floorAt(x, z, y0 + 0.5, 1.3); return f != null && walls.free(x, f, z, r, doorsOpen) && (!L || (may(L, y0, x0, z0, x, z) && !near(L, x, z).shapes.some((s) => inside(s, x, z, BODY)[0] > 0.02))) ? f : null; };
    for (const o of W.bodies) {
      if (o === pos || Math.abs(o.y - pos.y) > 1.7 || !W.bodies.includes(pos)) continue; const you = pos === W.bodies[0], least = you ? (squeeze ? OUT.squeeze : OUT.apart) : mate.by ? (mate.thin ? OUT.thin : OUT.slips) : OUT.apart, d1 = Math.hypot(pos.x - o.x, pos.z - o.z), d0 = Math.hypot(x0 - o.x, z0 - o.z); if (d1 >= least || d1 >= d0 - 1e-6) continue;
      // (round them: along the circle that far about them, the way the step already leans; someone walking straight at them, to a side of their own)
      const go = Math.hypot(pos.x - x0, pos.z - z0), R = Math.min(least, d0), a0 = Math.atan2(x0 - o.x, z0 - o.z), da = Math.atan2(Math.sin(Math.atan2(pos.x - o.x, pos.z - o.z) - a0), Math.cos(Math.atan2(pos.x - o.x, pos.z - o.z) - a0)), s = (you ? side : W.leads && mate.side) || Math.sign(da) || 1, a = a0 + s * go * 0.8 / R, x = o.x + Math.sin(a) * R, z = o.z + Math.cos(a) * R, f = fits(x, z);
      if (f != null) pos.set(x, f, z); else pos.set(x0, y0, z0);
      // (you: one side, then the other; let by at last if neither can be gone and you go on pushing)
      if (you) { idle = 0; side = s; pushed += sec; if (W.tight && pushed > OUT.lets) squeeze = true; if (f == null) { side = -s; if (++turned > 2 && pushed > OUT.pushed) squeeze = true; } }
      else if (W.tight || W.leads) { mate.idle = 0; if (Math.hypot(pos.x - x0, pos.z - z0) < go * 0.3) mate.held += sec; if (W.tight && mate.held > OUT.lets) mate.by = true; if (W.leads) { mate.side = s; if (f == null) { mate.side = -s; mate.turned++; } if (mate.pushed > (mate.turned > 2 && !mate.by ? OUT.pushed : OUT.circles)) { if (mate.by) { mate.side = -s; mate.thin = true; } mate.by = true; mate.pushed = 0; } } }
    }
  };
  // HELD BY SOMETHING SMALL (a chair, a corner of a table): someone walking straight at it is let round its nearer side, as anyone would step round
  // it. Never along a wall: there must be room to go on ahead within a step to the side
  const roundIt = (pos, x0, y0, z0, dx, dz, r, doorsOpen) => {
    const l = Math.hypot(dx, dz); if (l < 0.004 || Math.hypot(pos.x - x0, pos.z - z0) > l * 0.35) return; const ux = dx / l, uz = dz / l;
    for (const off of OUT.aside) for (const s of [1, -1]) {
      const ax = x0 - uz * s * off, az = z0 + ux * s * off; if (![[0, 0.5], [0, 1], [0.3, 1], [0.62, 1]].every(([on, k]) => head(x0 + ux * on - uz * s * off * k, y0, z0 + uz * on + ux * s * off * k)) && head(x0, y0, z0)) continue;
      if (!walls.free(ax, y0, az, r, doorsOpen) || !walls.free((x0 + ax) / 2, y0, (z0 + az) / 2, r, doorsOpen) || !walls.free(ax + ux * 0.3, y0, az + uz * 0.3, r, doorsOpen) || !walls.free(ax + ux * 0.62, y0, az + uz * 0.62, r, doorsOpen)) continue;
      pos.set(x0, y0, z0); walls.move(pos, -uz * s * l * 0.8, ux * s * l * 0.8, r, doorsOpen); ducks(pos, x0, y0, z0, -uz * s * l * 0.8, ux * s * l * 0.8, r, doorsOpen); return;
    }
  };
  // (W.round: the table with its chairs as one smooth shape in the world, chairs.js aroundTable: you go along it, never in between two chairs. Only before the experiment: null after it)
  W.also = null;          // (what else of the page's own is solid out there, as faces are: () -> [...]; the scary start, taken.js)
  W.round = null; W.apart = () => (squeeze ? OUT.squeeze : OUT.apart);
  W.near = (x, z) => { const L = land(); return L ? near(L, x, z).shapes : []; };
  W.wading = (x, z) => { const L = land(); return L ? Math.max(0, L.waterDepthAt(x, z)) : 0; };
  // (W.deck: the floors of a page's own, up in the air (lookout.js, bridge.js), each { move(pos, dx, dz) -> metres gone, or null: they are not on it; at(P) -> its height under someone, or null; over(x, z), if it has it: its height at a
  // place, or null }. Said again it is one more; asked, all of them are one: whoever stands on none is on the ground. null: there is none)
  const floorsOf = (decks) => { const firstOf = (what, ...a) => { for (const d of decks) { const v = d[what]?.(...a); if (v != null) return v; } return null; }; return { decks, move: (pos, dx, dz) => firstOf('move', pos, dx, dz), at: (P) => firstOf('at', P), over: (x, z) => firstOf('over', x, z) }; }; let floors = null;
  // (W.stands: what a page itself has standing that is walked round (bridge.js, its posts): each (x, z) -> shapes there, with an id)
  Object.defineProperty(W, 'deck', { get: () => floors, set: (d) => { if (!d) floors = null; else if (d !== floors && !floors?.decks.includes(d)) floors = floorsOf([...(floors?.decks || []), d]); } });          // (a new list each time: whoever took what was there and asks it in turn (canoe.js) never comes round to its own)
  W.move = (pos, dx, dz, r, doorsOpen) => {
    const up = W.deck?.move(pos, dx, dz); if (up != null) return up;
    const L = land(), x0 = pos.x, z0 = pos.z, y0 = pos.y; if (!L && W.round && pos === W.bodies[0]) [dx, dz] = alongside(W.round, x0, z0, dx, dz); if (!L) { walls.move(pos, dx, dz, r, doorsOpen); ducks(pos, x0, y0, z0, dx, dz, r, doorsOpen); roundIt(pos, x0, y0, z0, dx, dz, r, doorsOpen); const got = Math.hypot(pos.x - x0, pos.z - z0); kindly(pos, x0, y0, z0, r, doorsOpen); return Math.min(got, Math.hypot(pos.x - x0, pos.z - z0)); }
    const k = paceIn(L.waterDepthAt(x0, z0)); dx *= k; dz *= k;
    const N = near(L, x0, z0), too = pos === W.bodies[1] && N.ridden, /* (the animal you ride stops your partner, though not you) */ [x, z] = pastFaces(too ? [...N.faces, ...too.faces] : N.faces, x0, z0, ...step(x0, z0, dx, dz, too ? [...N.solid, ...too.solid] : N.solid)), fl = walls.floorAt(x0, z0, y0 + 0.5, 1.3), onFloor = fl != null && Math.abs(fl - y0) < 0.15;
    // (the whole step; if water or a slope stops it, its two halves one at a time, so a walker slides along a bank)
    for (const [ax, az] of [[x - x0, z - z0], [x - x0, 0], [0, z - z0]]) {
      if (Math.abs(ax) + Math.abs(az) < 1e-7) continue;
      let got = walls.move(pos, ax, az, r, doorsOpen); ducks(pos, x0, y0, z0, ax, az, r, doorsOpen);
      // (on the lab's own floor, walking on: round a chair, or off the jamb and in at a door, as before there was a land outside)
      if (onFloor && ax === x - x0 && az === z - z0) { roundIt(pos, x0, y0, z0, ax, az, r, doorsOpen); got = Math.max(got, Math.hypot(pos.x - x0, pos.z - z0)); }
      if (may(L, y0, x0, z0, pos.x, pos.z)) { kindly(pos, x0, y0, z0, r, doorsOpen); return Math.min(got, Math.hypot(pos.x - x0, pos.z - z0)); }
      pos.set(x0, y0, z0);
    }
    return 0;
  };
  // (from the lab's own floor to the lab's own floor a step up is a step up, as it was in the yard: the pipes and the cables that lie across the machine room are walked over. Asked as a bank is, a rise of 10 cm in one step
  // was too steep, and nobody got round to the radio desk (tests/todesk.test.mjs). From the ground onto a floor, and on the ground, it is the land's rule)
  const may = (L, y, x0, z0, x, z) => { if (!indoors(x0, z0) || !indoors(x, z)) return mayStand(outsideOf(L, walls, y), x0, z0, x, z); const a = walls.floorAt(x0, z0, y + 0.6, 1.6), b = walls.floorAt(x, z, y + 0.6, 1.6); return a != null && b != null && b - a <= OUT.indoors; };
  // (indoors the lab's floor is what is stood on, not the land under it)
  const outsideOf = (L, w, y) => ({ waterDepthAt: L.waterDepthAt, heightAt: (x, z) => w.floorAt(x, z, y + 0.6, 1.6) ?? L.heightAt(x, z), ground: L.heightAt });
  // (walls and doors by themselves: the view weighs trunks and people its own way, behind.js)
  W.wallsOnly = (from, dir, len) => walls.reach(from, dir, len);
  // (never a trunk: the island takes one that stands between you and the view away whole, labs/dino/sight.js; and over a stump one sees)
  W.behind = (x, z, more = 0) => { const L = land(); return L ? near(L, x, z, more)[L.past ? 'view' : 'sight'] : []; };          // (more: metres farther round, for a view that stands farther back: riding)
  // (nor an animal: one between you and the view is seen through, and the view only does not stand in one, by its body as it is drawn: labs/dino/seethrough.js)
  W.past = (head, dir, want) => land()?.past?.(head, dir, want) ?? want; W.beyond = (head, dir, want) => land()?.beyond?.(head, dir, want) ?? want;          // (beyond: your own, close at your back: from its far side)
  W.ground = (x, z) => { const L = land(); return L ? L.heightAt(x, z) : -Infinity; };
  W.reach = (from, dir, len) => { let t = walls.reach(from, dir, len); const L = land(); if (!L) return t; for (const s of near(L, from.x, from.z).sight) t = Math.min(t, lineTo(s, from, dir, t)); return t; };
  // (a stump is as wide here as it is drawn, though your own feet get by with less: who looks for a way goes round it, not through its edge)
  const rooted = (s, x, z) => s.r / STUMP + BODY - Math.hypot(x - s.x, z - s.z);
  // could someone walk straight from a to b? (brushing past is walking: who goes round a trunk by hand touches it, and whoever comes after goes the same way.) felt every 30 cm at the height of the floor there. y: how high the feet are at a (left out: on
  // the ground; inside the lab it must be given, for the highest floor there is the roof)
  W.clear = (ax, az, bx, bz, y = null) => {
    const L = land(), l = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(l / 0.3)); if (l > 14) return false;
    let f = y ?? (L ? L.heightAt(ax, az) : walls.floorAt(ax, az, Infinity, Infinity)), px = ax, pz = az; const shapes = L ? near(L, ax, az).shapes : [];
    for (let i = 1; i <= n; i++) {
      const x = ax + (bx - ax) * i / n, z = az + (bz - az) * i / n, up = W.deck?.over(x, z); if (up != null && Math.abs(up - (f ?? 0)) < 0.9) { f = up; px = x; pz = z; continue; } const g = walls.floorAt(x, z, (f ?? 0) + 0.7, 1.6);
      if (g == null || !walls.free(x, g, z)) return false; f = g;
      if (L) { if (L.waterDepthAt(x, z) > OUT.waist * 0.8 || !may(L, g, px, pz, x, z)) return false; if (shapes.some((s) => inside(s, x, z, BODY)[0] > OUT.brush || (s.low && !s.id && rooted(s, x, z) > Math.max(OUT.brush, rooted(s, ax, az))))) return false; }
      px = x; pz = z;
    }
    return true;
  };
  return W;
}
// the nearest spot to (x, z) where someone can stand (a saved game: an animal may have come to stand where you were): ok(x, z) says; or null
export function spotNear(x, z, ok, far = 8) { if (ok(x, z)) return [x, z]; for (let r = 0.4; r <= far; r += 0.4) for (let k = 0, n = Math.ceil(r * 8); k < n; k++) { const a = k / n * Math.PI * 2, p = [x + Math.sin(a) * r, z + Math.cos(a) * r]; if (ok(...p)) return p; } return null; }
// (y: the lab's floor there, if it is indoors. Never on a chair or a desk: the seat of one is a floor too, and there is room over it)
export const roomFor = (W, land, y = null) => (x, z) => { const f = y ?? land.heightAt(x, z), on = W.floorAt(x, z, f + 0.6, 1.6) ?? f; return (y == null || Math.abs(on - y) < 0.2) && land.waterDepthAt(x, z) < OUT.waist * 0.9 && !W.near(x, z).some((s) => inside(s, x, z, BODY + 0.05)[0] > 0) && W.free(x, on, z); };
