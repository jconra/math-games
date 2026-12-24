// Where the ball landed (node --test labs/wormhole/tests/*.test.mjs). world.js needs three.js, so it is read, not run
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PLAN, radiusAt } from '../plan.js';
const s = readFileSync(new URL('../world.js', import.meta.url), 'utf8');

test('the lip of soil is thin: nobody trips on it, it stands on the ball\'s own edge, and it is there only after, on the ground', () => {
  const [, high, wide, flat] = s.match(/LIP = \{ high: ([\d.]+), wide: ([\d.]+), flat: ([\d.]+) \}/).map(Number); assert.ok(high >= 0.03 && high * 1.2 <= 0.1, '' + high); assert.ok(wide <= 0.6 && flat <= 2.5);
  const edgeOf = new Function('S', 'return ' + s.match(/edgeOf = \(S\) => ([^;]+);/)[1]); for (const S of [PLAN.sphere, { r: 9, y: 6 }, { r: 8, y: 7.9 }]) assert.ok(Math.abs(edgeOf(S) - radiusAt(S, 0)) < 1e-9); assert.equal(edgeOf({ r: 5, y: 7 }), 0);
  assert.match(s, /lip\.visible = after && !lifted && edgeOf/);
});
