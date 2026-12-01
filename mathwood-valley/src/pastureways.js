// THE PASTURE ANIMALS' WAYS (the farm's sheep and cows), as plain numbers (no three.js, no page), shared: Mathwood's own
// (src/farm.js's wanderer, the sheep pasture's flock in src/missions/sheep.js, the paddock's cows in src/farm.js) and Pi
// Nebula's flocks of sheep and herds of cows on its planets (pi-nebula/src/planet/herdsplan.js) read the very same.

// HOW ONE POTTERS IN ITS PASTURE (src/farm.js wanderStep): it stands (Idle) a while (its own `rest`, below), then walks
// to a spot `step` metres from where it is (tried `tries` times; none fit: it tries again in `retry` seconds) at its slow
// walk (the WalkSlow clip at its own pace: animals.json stride.WalkSlow), turning toward it `turn` of the way a second
// (at `slow` of its pace while it faces more than `wide` radians off), and stands again once within `there` metres of
// it, or short of another animal (nearer than `bump` of its room); its clips cross over `fade` seconds
export const WANDER = { step: [2, 7], tries: 8, retry: 2, turn: 2.5, wide: 1.2, slow: 0.4, there: 0.3, bump: 0.6, fade: 0.35 };
// THE SHEEP PASTURE'S FLOCK (src/missions/sheep.js): how many, how far apart they start (m), how long one stands (s)
export const SHEEP_FLOCK = { size: 6, apart: 3.2, rest: [3, 10] };
// each sheep's fleece: a colour laid over the file's own (a little over 1 brightens it)
export const FLEECE = [[1.2, 1.18, 1.12], [1.14, 1.1, 1.0], [1.22, 1.2, 1.16], [1.1, 1.06, 0.98], [1.18, 1.15, 1.06], [1.16, 1.14, 1.1]];
// THE PADDOCK'S COWS (src/farm.js): how long one stands (s), how far it keeps from the others (m)
export const PADDOCK = { rest: [5, 14], room: 3 };
