// HOW FAR ROUND THE EYE THE PLANTS ARE LAID OUT, AND WHERE THEY RISE (DINO VIEW 1). Plain JavaScript, no three.js (the
// tests walk it over the island headless); plants.js lays the plants out by it and the Flora Library's rise
// (labs/flora/lib/rise.js) grows each copy up from its root by its own distance from the eye.
//
// The rule (the game's maker's, standing for every project): a plant never switches on or off in view. So each kind of
// plant is laid out further than it can be drawn, and laid out again before the eye gets near that edge:
//   - grass: a tuft is whole to GRASS_RISE[0] of the grass's reach and sunk at GRASS_RISE[1] (metres from the eye), laid
//     out to GRASS_LAY of the reach, again when the eye has moved GRASS_STEP of it: since GRASS_LAY - GRASS_STEP is more
//     than GRASS_RISE[1], every tuft that is risen at all has been laid out, and every tuft let go is sunk. It rises over
//     more than half its reach (DINO PLANTS 1; it was a quarter), so even a camera that leaps metres a frame sees none pop;
//   - trees, ferns and shrubs: whole near the eye, handing over to their own picture where they stand the library's FAR px
//     tall (s1 plant heights, HAND_BAND either side); the whole ones are laid out to treeReach (the tallest copy's hand-over,
//     with room for the eye to move TREE_STEP of the way out); beyond, every copy on the island is its picture, sinking
//     into the ground between PX[1] and PX[0] pixels tall, too small to see.
export const PX = [1.5, 4];
export const GRASS_RISE = [0.5, 1.2], GRASS_LAY = 1.45, GRASS_STEP = 0.22;
export const HAND_BAND = 0.14, TREE_STEP = 0.2;
// how far round the eye a kind's copies must be laid out so every one that can be whole is (s1: the hand-over in plant
// heights; tallest: the kind's tallest copy in metres; 3 m for the stand's own stride, as it sorts every few metres)
export function treeReach(s1, tallest) { return (s1 * (1 + HAND_BAND) * tallest + 3) / (1 - TREE_STEP); }
// lay a kind out again? (the eye gone TREE_STEP of the way out, or the screen changed so a copy is whole further off, or
// much nearer: a phone turned)
export function relayTrees(at, reachWas, x, z, reach) { return !at || Math.hypot(x - at[0], z - at[1]) > reachWas * TREE_STEP || reach > reachWas * 1.001 || reach < reachWas * 0.7; }
export function relayGrass(at, R, x, z) { return !at || Math.hypot(x - at[0], z - at[1]) > R * GRASS_STEP; }
// could any soil within the grass's lay-out be nearer the eye than where a tuft is sunk (with a quarter of the reach to
// spare)? The ground looked at on a grid round the eye. While none is, every tuft would be sunk, so the grass is let go, or
// not laid, unseen. e: the eye { x, y, z }; ground(x, z): the land's height; R: the grass's reach
export function grassNear(e, ground, R) {
  const L = R * GRASS_LAY, sunk = R * (GRASS_RISE[1] + 0.25), st = R * 0.35;
  if (e.y - ground(e.x, e.z) < sunk) return true;
  for (let dz = -L; dz <= L; dz += st) for (let dx = -L; dx <= L; dx += st) { if (dx * dx + dz * dz > L * L) continue; const y = ground(e.x + dx, e.z + dz); if (dx * dx + dz * dz + (e.y - y) ** 2 < sunk * sunk) return true; }
  return false;
}
