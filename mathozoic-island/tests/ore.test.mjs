// DIGGING ORE (src/ore.js), its plain sums: where you stand to a seam, the pick's own blow, the lumps, the question's words. The places themselves: labs/dino/tests/ore.test.mjs
import test from 'node:test'; import assert from 'node:assert/strict'; import { fileURLToPath } from 'node:url';
import '../src/held.js?v=1'; import { standAt } from '../src/stand.js?v=1'; import { hop, HOP } from '../src/hop.js?v=1'; import { ORE_RULES, askedOf } from '../src/rules_ore.js?v=1'; import { LIST } from '../src/systems.js?v=2'; import { toolFor, swingsBy, swingsWith } from '../src/reach.js?v=9';
import { WAYS, TOOLS, CUT, plan, poseAt, onAxe, standFor } from '../../labs/holo-ui/swing.js?v=2'; import { ITEMS, bestTool, add, store } from '../../labs/holo-ui/logic.js?v=7'; import { FROM, RECIPES } from '../src/rules_things.js';
import { inside, BODY } from '../../labs/dino/walk.js?v=4'; import { stoneSteps, footOf } from '../../labs/dino/rock.js?v=3'; import { drain } from '../../labs/dino/steps.js?v=2'; import { withSites, seamOf, workAt, ORES, HOLDS } from '../../labs/dino/ore.js?v=1';
import { loadLand } from '../../labs/ecosystem-rt/island.js?v=34'; import { deal } from '../../mathwood-valley/src/math/gathering.js?v=2';
const L = withSites(await loadLand('dino-island-seed7', fileURLToPath(new URL('../../labs/ecosystem-rt/lands', import.meta.url)))), foot = (x, z) => L.heightAt(x, z), all = drain(stoneSteps(L)).filter((s) => L.sites.some((q) => Math.hypot(q.x - s.x, q.z - s.z) < 16)).map((s) => ({ ...footOf(s, L), site: L.siteOf.has(s.n) }));

test('at every seam, however much of it is dug and whatever side you come from, there is a place to stand to it: clear of the rock, facing it, the blow at the height a pick is swung', () => {
  let tries = 0, worst = 0, wide = 0, off = []; for (const S of L.sites) { const W = seamOf(L, S), near = all.filter((q) => Math.hypot(q.x - S.x, q.z - S.z) < 14 && !(q.site && q.low)); for (const share of [0, 0.04, 0.3, 0.6, 0.9, 0.995]) { const w = workAt(S, W, share), clear = (x, z) => !near.some((q) => inside(q, x, z, BODY + 0.02)[0] > 0) && Math.abs(foot(x, z) - foot(w.x, w.z)) < 1.4;
    for (const [side, view] of [[0, 0], [0.8, 0.6], [-0.8, -0.6], [0, null]]) { tries++; const b = S.front + side, d = W.reach + 1.6, from = [w.x + Math.sin(b) * d, w.z + Math.cos(b) * d], T = standAt({ x: w.x, z: w.z, face: w.face, high: 1.3, foot, clear, from, view: view == null ? null : S.front + Math.PI + view, way: WAYS.pick, looks: S.front, at: w.y });
      if (!T) { off.push(`${S.id} ${share} ${side}`); continue; } const [x, z, yaw] = T.spot, g = foot(x, z), turn = Math.abs(Math.atan2(Math.sin(yaw - S.front - Math.PI), Math.cos(yaw - S.front - Math.PI))); assert.ok(clear(x, z)); assert.ok(turn < 1.0, `${S.id}: turned ${turn} from its face`); assert.ok(T.high - g > 0.25 && T.high - g < 1.35, `${S.id}: ${T.high - g}`); worst = Math.max(worst, Math.abs(T.high - w.y)); if (Math.abs(T.high - w.y) > 0.12) wide++; } } }
  assert.ok(worst < 0.3 && wide < tries * 0.05, `in the seam: ${wide} of ${tries} not, the worst ${worst.toFixed(2)} m off`);
  assert.ok(off.length <= tries * 0.03, `${off.length} of ${tries}: ${off.slice(0, 8)}`);
});
test('it takes a pick, not an axe; the best one is taken by itself; the iron one digs twice as much in half the blows', () => {
  assert.equal(toolFor({ kind: 'site' }), 'pick'); for (const id of Object.values(ORES).map((o) => o.gives)) { assert.equal(FROM[id].tool, 'pick'); assert.ok(ITEMS[id]); }
  const inv = store(100, 12); add(inv, 'pick', 1); add(inv, 'ironpick', 1); assert.equal(bestTool(inv, 'pick'), 'ironpick'); assert.equal(ORE_RULES.each.ironpick, 2 * ORE_RULES.each.pick); const n = swingsBy('site', 0); assert.equal(n, 6); assert.equal(swingsWith(n, 'pick'), 6); assert.equal(swingsWith(n, 'ironpick'), 3);
});
test('one place holds far more than all there is to make of its ore takes by hand in an afternoon', () => { const most = Math.max(...RECIPES.flatMap((r) => Object.entries(r.of).filter(([k]) => ['ore', 'copperore', 'sulfur'].includes(k)).map(([, n]) => n))); assert.ok(HOLDS >= 40 * most); });
test('the pick\'s blow: from over the shoulder down and forward, its point into the rock and nothing else of it, for the stone pick and the iron one', () => {
  for (const id of ['pick', 'ironpick']) for (const y of [0.45, CUT, 1.15]) {
    const tool = TOOLS[id], k = tool.k, P = plan(3, 5, WAYS.pick), at = (t, [x, h]) => onAxe(tool, poseAt(P, t, { tool, y }), [x * k, h * k]), s = P[1], tip = at(s.bite, tool.edge), e = poseAt(P, s.bite, { tool, y }).e, l = Math.hypot(e[0], e[2]), into = (p) => ((p[0] - tip[0]) * e[0] + (p[2] - tip[2]) * e[2]) / l + WAYS.pick.DEPTH;
    assert.ok(Math.abs(tip[1] - y) < 0.12, `${id}: the blow is at ${tip[1]}, not ${y}`); assert.ok(e[2] / l > 0.8, 'forward, not across'); let high = 0, deep = 0;
    for (let t = s.from; t <= s.bite; t += 0.01) { const q = at(t, tool.edge); high = Math.max(high, q[1]); deep = Math.max(deep, t < s.down ? -9 : into(q)); for (const p of [[tool.back, 0.35], [0, -0.5], [0, -0.2], [0, 0.1], [0, 0.45]]) assert.ok(into(at(t, p)) < 0.06, `${id} at ${y}: ${p} is ${into(at(t, p)).toFixed(2)} m in the rock`); }
    assert.ok(high > 1.5, `${id}: up to ${high.toFixed(2)} m`); assert.ok(high - tip[1] > 0.4);
  }
});
test('lumps knocked out lie before the rock when the light comes for them, on the ground and on nobody\'s boots', () => {
  const floor = (x, z) => 0.1 * z, boots = [{ x: 0.1, z: 1.0 }], from = [0, 0.8, 0.3]; for (const n of [4, 8]) { const H = Array.from({ length: n }, (_, i) => hop({ from, out: 0, i, n, size: 0.2, floor, boots })); let top = 0; for (let t = 0; t < HOP.lie; t += 1 / 60) for (const L of H) { L.step(1 / 60); top = Math.max(top, L.y); }
    for (const L of H) { assert.ok(Math.abs(L.y - floor(L.x, L.z) - 0.072) < 0.12, `down: ${L.y}`); assert.ok(L.z > from[2] - 0.1 && L.z < from[2] + 1.6, 'before it'); for (const b of boots) assert.ok(Math.hypot(L.x - b.x, L.z - b.z) > 0.33); } assert.ok(top > 0.82 && top < 1.3); assert.ok(new Set(H.map((L) => L.x.toFixed(2) + L.z.toFixed(2))).size === n, 'each by itself'); }
});
test('the question is asked of the ore that is there', () => {
  const player = { skills: {}, levels: {} }; for (const name of ['copper', 'sulfur', 'iron']) { const q = askedOf(deal(player, 'ore', { seed: 3 }), name), said = JSON.stringify([q.lines, q.help, q.slips]); assert.ok(said.includes(name)); if (name !== 'iron') assert.ok(!/\biron\b/.test(said), said); assert.ok(q.answers.includes(q.right)); }
});
test('it is one line in the list of systems', () => assert.equal(LIST.filter(([n]) => n === 'ore').length, 1));
