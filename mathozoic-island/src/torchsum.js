// WHAT THE TORCH IN YOUR LEFT HAND DOES, second by second, and its few sums: plain, no page and nothing drawn (tests/torch.test.mjs). torch.js draws it by them; its numbers are rules_defence.js `torch`.
//   turn(s, now, dt)     s: startOf(); now: { want, may, busy, plant, quick, off (metres from it as it stands) } -> 'lit' | 'out' | 'set' | 'up' | null
import { DEFENCE } from './rules_defence.js?v=1';

const F = DEFENCE.torch, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

// ── what it does ── how: 'away', 'hand', 'set' (on its way into the ground), 'stands', 'take' (the hand goes to it, and up with it). g: how much of it there is (tools grow out of the fist), u: 0 in the hand to
// 1 in the ground, share: how much the left hand has hold of it, life: how much of its fire
export const startOf = () => ({ how: 'away', g: 0, u: 0, share: 0, life: 0 });
export function turn(s, now, dt) {
  const out = now.want && now.may; let say = null; const go = (how, w = null) => { s.how = how; say = w || say; };
  if (s.how === 'away') { if (s.g <= 0) { s.u = 0; s.share = 0; if (out && !now.busy) go('hand', 'lit'); } }
  else if (!out) go('away', 'out');
  else if (s.how === 'hand') { if (now.busy) now.plant ? go('set', 'set') : go('away', 'out'); }
  else if (s.how === 'set') { if (s.u >= 1) go('stands'); }
  else if (s.how === 'stands') { if (now.off > F.leaves || (!now.busy && now.off > F.near)) go('away', 'out'); else if (!now.busy && s.share <= 0) go('take'); }
  else if (s.how === 'take') { if (now.busy) go('set'); else if (now.off > F.leaves) go('away', 'out'); else if (s.u <= 0) go('hand', 'up'); }
  s.g = clamp(s.g + (s.how === 'away' ? -dt : dt) / F.grows);
  s.life = clamp(s.life + (s.how === 'away' ? -dt / F.out : s.g > 0.6 ? dt / F.catches : 0));
  if (s.how === 'hand') { s.share = Math.min(1, s.share + dt / F.reaches); s.u = Math.max(0, s.u - dt / F.takes); }
  else if (s.how === 'set') { s.u = Math.min(1, s.u + dt / (now.quick ? F.quick : F.sets)); if (now.quick) s.share = Math.max(0, s.share - dt / 0.12); }
  else if (s.how === 'stands') s.share = Math.max(0, s.share - dt / 0.18);
  else if (s.how === 'take') { s.share = Math.min(1, s.share + dt / F.reaches); if (s.share >= 1) s.u = Math.max(0, s.u - dt / F.takes); }
  else if (s.u <= 0) s.share = Math.min(s.share, s.g);
  else s.share = Math.max(0, s.share - dt / 0.18);
  return say;
}
// (how much light and flame are left in rain this hard, 0 to 1; and never quite still)
export const inRain = (wet) => ({ light: 1 - (1 - F.rain.light) * clamp(wet), flame: 1 - (1 - F.rain.flame) * clamp(wet) });
export const flicker = (t) => 1 + 0.06 * Math.sin(t * 9.1) + 0.05 * Math.sin(t * 5.3 + 1) + 0.045 * Math.sin(t * 14.7 + 2);
// where its flame is in your own eyes' picture, and where its stick leaves it, by how wide the picture is: { flame, hand } right, up and ahead, metres. Never nearer the middle than FROM of the way to the edge
export const EDGE = 0.8;
export function atEdge(tan, aspect) { const at = (x, y, z) => [x * tan * aspect * z, y * tan * z, z]; return { flame: at(-EDGE - 0.04 * clamp(aspect), -0.1, 0.95), hand: at(-1.04, -1.12, 0.52) }; }
