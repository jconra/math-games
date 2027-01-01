// SIT DOWN, wherever you stand (the game's maker, 2027-01-01: "Is there a way to sit down?"): X, and X again or walking on gets you up. By the campfire you turn to it, and in the evening your partner sits down there too (campfire.js).
// What is in your hand is put by while you sit. Anything that wants you (a hunter's blow, a page, an animal to ride) has you on your feet at once. systems.js has it as `sit`: G.of.sit.on
import { makeSeat } from './seat.js?v=1';

const DOWN = 1.3, UP = 0.9, EYES = 0.82, ss = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
const still = { x: 0, y: 0, mag: 0 };
export async function make(G) {
  const { me, gather, carry, input } = G, seat = makeSeat(me); let J = null;
  const wet = () => G.isle.waterDepthAt(me.pos.x, me.pos.z) > 0.05 && !G.indoors(me.pos), taken = () => !!(G.of.danger?.busy || G.of.tame?.mount?.on || G.of.canoe?.on || G.of.home?.room?.inside);
  function down() { if (J || gather.busy || carry.open || carry.beam.busy || G.base.open || !G.may() || taken() || wet() || me.speed > 1.2 || me.moves.bed || me.moves.hold) return; const f = G.of.stations?.all('fire').find((b) => b.data.on && Math.hypot(b.x - me.pos.x, b.z - me.pos.z) < 4); J = { k: 0, t: 0, leave: false, tool: carry.S?.hand || null, face: f ? Math.atan2(f.x - me.pos.x, f.z - me.pos.z) : me.heading }; if (J.tool) carry.hold(null); }
  function off() { if (!J) return; const tool = J.tool; J = null; seat.up(); me.up = 0; if (tool) carry.hold(tool); }
  G.keys.add('X', 'sit down');
  gather.more.push({
    busy: false, here() {}, mate: () => null, update() {},
    before(dt, o, push) { if (!J) return null; if (push || taken() || carry.open || G.base.open) J.leave = true; J.t += dt; const turned = Math.abs(Math.atan2(Math.sin(J.face - me.heading), Math.cos(J.face - me.heading))) < 0.2; if (J.leave) J.k -= dt / UP; else if (turned || J.k > 0 || J.t > 2) J.k = Math.min(1, J.k + dt / DOWN); if (taken() || (J.leave && J.k <= 0)) { off(); return null; } seat.pose(J.face, ss(J.k), J.t); me.up = -EYES * ss(J.k); return { ...o, move: still, run: false, yaw: J.face, face: turned ? null : J.face }; },
  });
  return { get on() { return !!J; }, keys() { if (!input.tap('KeyX')) return; if (J) J.leave = true; else down(); }, aside() { off(); return false; } };
}
