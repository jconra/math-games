// Room to sleep: on an island somebody walks about on (one with a clearing), whatever lies down to sleep first goes to a place where its neck and tail are not in the next one's side.
import test from 'node:test'; import assert from 'node:assert/strict'; import { fileURLToPath } from 'node:url';
import { loadLand } from '../island.js?v=34'; import { makeSim } from '../sim.js?v=49'; import { TPD } from '../world.js?v=37'; import { REST } from '../animals.js?v=40'; import { overlap } from '../physics.js?v=36'; import { LANDING } from '../../dino/clearing.js?v=2';
const L = await loadLand('dino-island-seed7', fileURLToPath(new URL('../lands', import.meta.url)));
// (each from its nose to the tip of its tail, about half as thick as its body)
const thick = (a) => 0.55 * a.bodyR, half = (a) => 0.46 * a.len - thick(a), into = (a, b) => overlap(a.x, a.y, a.h, half(a), thick(a), b.x, b.y, b.h, half(b), thick(b)) > 0;
test('a herd asleep does not lie in each other, and sleeps no less for it', () => {
  let asleep = 0, all = 0, bad = 0; for (const seed of [1, 2, 3]) { const C = LANDING[0], sim = makeSim({ seed, world: { clearing: { x: C.x, z: C.z, r: 12.5 } } }, { land: L }); for (let d = 0; d < 4; d++) for (const h of [0.6, 0.75, 0.9]) { sim.runTo(Math.round((d + h) * TPD)); const S = sim.animals.filter((a) => a.alive && !a.flies && a.m > 100), Z = S.filter((a) => a.state === REST); all += S.length; asleep += Z.length; for (let i = 0; i < Z.length; i++) for (let j = i + 1; j < Z.length; j++) if (Math.hypot(Z[i].x - Z[j].x, Z[i].y - Z[j].y) < (Z[i].len + Z[j].len) / 2 && into(Z[i], Z[j])) bad++; } }
  assert.ok(asleep / all > 0.6, `${asleep} of ${all}`); assert.ok(bad <= asleep * 0.003, `${bad} pairs of ${asleep}`);
});
