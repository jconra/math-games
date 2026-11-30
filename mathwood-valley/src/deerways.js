// THE WILD DEER'S WAYS, as plain numbers (no three.js, no page), shared: Mathwood's own herds (src/deer.js, which adds
// where its herds live: DEER = { herds, ...DEER_WAYS }) and Pi Nebula's herds on its planets
// (pi-nebula/src/planet/herdsplan.js) read the very same.
export const DEER_WAYS = {
  spread: 6,             // m: how far from the herd's middle a deer grazes
  roam: 20,              // m: the herd's middle wanders this far round where it settled
  leash: 120,            // m: a herd further than this from home heads back that way when it next moves
  alert: 40,             // m from a player on foot where heads come up ...
  flee: 26,              // ... and where they bolt
  horse: 1.35,           // a rider on a horse is noticed this much further off
  gallop: 9,             // m/s: a player coming faster than this spooks them from the alert distance at once
  look: 1.2,             // s heads up before bolting, if the player keeps coming
  bolt: [7, 8.5],        // m/s a fleeing deer bounds (a gallop played at the speed that keeps the hooves planted)
  run: [55, 80],         // m a fright carries them
  keepFrom: 150,         // m: a fleeing herd never ends nearer the town square than this
  calmAfter: [4, 7],     // s standing alert after a run before grazing again
  walk: [0.45, 0.85],    // m/s an ambling deer
  stroll: 1.5,           // m/s a deer walking to a spot (posing, leaving: a brisk walk)
  task: [4, 11],         // s a deer keeps at one thing (grazing, looking about) before the next
  giveUp: 12,            // s: a deer that hasn't reached its spot by then stops where it is
  posePace: 2.4,         // m/s a deer trots to its spot for the camera (the photographer is waiting)
  poseGiveUp: 7,         // s: ... and gives up on that spot by then
  far: 260,              // m from the camera: past this a herd is hidden and left alone
  mid: 80,               // ... past this its clips step every `midEvery` frames
  midEvery: 3,
  shadow: 45,            // ... inside this it casts shadows
};
// what a calm deer does with itself (the clip, and how often it's picked); 'walk' ambles a few metres
export const DEER_TASKS = [['Eating', 4], ['Idle_Headlow', 2], ['Idle', 2], ['Idle_2', 1.5], ['walk', 2]];
// does are tinted a little apart so a herd isn't all one deer (colours laid over the file's own, as COATS in animals.js)
export const DOE_TINTS = [null, '#f0e2d0', '#d8c6b2', '#fff2e2', '#e4d2bc'];
// the ways a deer tries, in turn, when the way ahead is blocked (radians off its heading)
export const DEER_VEER = [0, 0.45, -0.45, 0.9, -0.9, 1.4, -1.4, 2.0, -2.0];
