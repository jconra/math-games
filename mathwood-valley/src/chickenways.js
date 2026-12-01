// THE CHICKENS' WAYS, as plain numbers (no three.js, no page), shared: Mathwood's own hens (the town's flock,
// src/townlife.js, which re-exports them as CHICKEN; the homestead's, src/homestead.js) and Pi Nebula's hens on its
// planets (pi-nebula/src/planet/henplan.js) read the very same.
export const CHICKEN = {
  count: 12,
  most: 16,                    // with the governor (world/governor.js) the flock is made this big, and its dial says how many are about
  kinds: ['white', 'white', 'gold', 'gold', 'gold', 'black'],   // picked at random: more white and gold than black
  size: [0.88, 1.08],          // each one this much smaller or bigger than the file's hen (0.42 m to the top of the comb)
  stride: { Walk: 0.235, Run: 0.906 },   // m/s the Walk and Run clips carry it at speed 1 (measured: a foot that is down stays put)
  walk: [0.2, 0.34],           // m/s a pottering chicken goes
  run: [1.7, 2.4],             // m/s a scattering one
  runFrom: 0.75,               // m/s: faster than this it runs (the Walk clip would have to go faster than about 3x)
  roam: 6,                     // it wanders this far from its spot (m)
  // how close a mover scares it (m): a person on foot, a horse, the dog; half as far if the mover is standing still. A
  // wagon on the move scares the ones within `wagon` metres of either side of it, and in its way up to `wagon` metres
  // and a second and a half of its going ahead of the team (it runs out to the side, away from the wheels); a wagon
  // standing still, only those right up against it
  scare: { foot: 3, horse: 5.5, dog: 3.6, wagon: 2.5 },
  panic: 2.2,                  // a chicken that bolts sets off the others this close to it (m)
  calm: [1.0, 1.8],            // seconds it runs before it settles (it keeps running while the mover is still close)
  ruffleAt: 1.8,               // seconds into its Idle clip just before it ruffles its wings (2.0 to 2.5 s)
  settle: [1.2, 2.6],          // seconds it stands (and shakes its feathers) after a scare, counted from when it stops
  blob: 0.27,                  // m: the soft dark blob under each one, middle to edge (src/blobshadow.js; one draw for the flock, every tier)
  blobFar: 60,                 // not drawn past this far from the camera's target (m): a few pixels by then
  shadowNear: 15,              // only the chickens this close to the camera's target cast a shadow (m): a 0.4 m bird's
                               // shadow can't be seen further off, and each one is another thing to draw
  turn: { walk: 5, run: 10 },  // radians a second it turns
  // from the camera's target (the player): every frame within near, a few times a second out to far, rarely beyond, and
  // not drawn past gone
  near: 35, far: 80, gone: 150,
};
