// PETS 7: Come and Stay for your own pet about the station (src/pets/comerules.js, done by src/pets/ownpet.js): the
// button's words and when it is offered, the rooms it may be in, the lift's doors held for it, left behind and brought
// up in the next car out of your sight, hurrying to keep up; and, from the files' text (they need three.js and a page),
// its key on a keyboard is one nothing else on foot uses, only your own pet has the button, the lift carries it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { COME, NO_GO, MODES, moreLabel, moreShown, pressMore, roomOk, holdDoors, upAfter, fetchNow, hurryTo, farBehind } from '../src/pets/comerules.js';
import { RIDE } from '../src/liftrules.js';
const src = (f) => readFileSync(new URL('../src/' + f, import.meta.url), 'utf8');

test('the button: "Come" while it stays (or is at home), "Stay" while it comes along; a press swaps them', () => {
  assert.deepEqual(MODES, ['home', 'come', 'stay']);
  assert.equal(moreLabel('home'), 'Come'); assert.equal(moreLabel('stay'), 'Come'); assert.equal(moreLabel('come'), 'Stay');
  assert.equal(pressMore('home'), 'come'); assert.equal(pressMore('stay'), 'come'); assert.equal(pressMore('come'), 'stay');
  for (const m of MODES) assert.equal(moreLabel(pressMore(m)), m === 'come' ? 'Come' : 'Stay');
});

test('the button is offered only while you are about standing, never on a run or in the lift', () => {
  assert.ok(moreShown({ speed: 0 })); assert.ok(moreShown({ speed: COME.still - 0.01 }));
  assert.ok(!moreShown({ speed: 1.6 }), 'walking past');
  assert.ok(!moreShown({ speed: 0, trip: true })); assert.ok(!moreShown({ speed: 0, liftBusy: true })); assert.ok(!moreShown({ speed: 0, inLift: true }));
});

test('its rooms: at home only your quarters; coming along or staying, anywhere you walk but the airlock, the skins and a ship\'s cabin', () => {
  assert.ok(roomOk('quarters', 'home')); assert.ok(!roomOk('terminal', 'home')); assert.ok(!roomOk(null, 'home'));
  for (const m of ['come', 'stay']) {
    for (const id of ['quarters', 'qc', 'c1', 'terminal', 'junction', 'spine-n', 'spine-s', 'stub-miner', 'stub-medic', 'hangar', 'hangar-miner', 'hangar-medic', 'lift', 'tower', 'store', 'medical', 'smelter-hall']) assert.ok(roomOk(id, m), m + ' ' + id);
    for (const id of [...NO_GO, 'ship-miner', 'ship-explorer', 'ship-medic', null]) assert.ok(!roomOk(id, m), m + ' ' + id);
  }
  assert.ok(NO_GO.includes('airlock'));
});

test('the lift\'s doors are held for it only while it is coming along, on your floor, walking in or near, and not yet in', () => {
  const base = { mode: 'come', missed: false, dy: 0, inBox: false, walkingIn: false, dist: 3 };
  assert.ok(holdDoors(base));
  assert.ok(holdDoors({ ...base, dist: 20, walkingIn: true }), 'on its way in from further off');
  assert.ok(!holdDoors({ ...base, dist: COME.lift + 1 }), 'far off and not on its way in');
  assert.ok(!holdDoors({ ...base, mode: 'stay' })); assert.ok(!holdDoors({ ...base, mode: 'home' }));
  assert.ok(!holdDoors({ ...base, missed: true }), 'already left behind');
  assert.ok(!holdDoors({ ...base, dy: 44.7 }), 'another floor');
  assert.ok(!holdDoors({ ...base, inBox: true }), 'standing in the car already: off you go');
  assert.ok(holdDoors({ ...base, inBox: true, walkingIn: true }), 'still stepping to its spot in the car');
  assert.ok(RIDE.hold > 0 && RIDE.hold <= 8, 'never held long: ' + RIDE.hold + ' s');
});

test('left behind: up in the next car once a ride\'s time and a little more has gone, you out of it, never in front of you', () => {
  const T = RIDE.go + RIDE.open + COME.later, base = { mode: 'come', missed: true, since: T + 0.1, meInBox: false, busy: false, doorsOpen: false, boxSeen: false, ride: RIDE };
  assert.ok(upAfter(base));
  assert.ok(!upAfter({ ...base, since: T - 0.1 }), 'too soon');
  assert.ok(!upAfter({ ...base, meInBox: true }), 'you still in that car');
  assert.ok(!upAfter({ ...base, busy: true }), 'the lift moving');
  assert.ok(!upAfter({ ...base, doorsOpen: true, boxSeen: true }), 'its doors open and the car in your sight: it waits');
  assert.ok(upAfter({ ...base, doorsOpen: true, boxSeen: false }), 'doors open, the car out of your sight');
  assert.ok(upAfter({ ...base, doorsOpen: false, boxSeen: true }), 'doors shut, the car in your sight');
  assert.ok(!upAfter({ ...base, mode: 'stay' })); assert.ok(!upAfter({ ...base, missed: false }));
});

test('keeping up: behind you as you walk it hurries a little faster than you; standing, or close, at its own pace', () => {
  assert.equal(hurryTo(1.5, 1.6), 0, 'close by');
  assert.equal(hurryTo(5, 0), 0, 'you standing');
  assert.ok(Math.abs(hurryTo(5, 1.6) - 1.6 * COME.hurry) < 1e-9 && COME.hurry > 1 && COME.hurry < 1.3);
  assert.ok(farBehind(COME.far + 0.1) && !farBehind(COME.far - 0.1));
  // (its legs allowing: never more than HURRY times its own trot or bound, so its feet keep to the floor)
  const m = src('pets/pets.js').match(/export const HURRY = ([\d.]+);/); assert.ok(m && +m[1] > 1 && +m[1] <= 1.4, m && m[1]);
  assert.ok(/Math\.max\(v, Math\.min\(A\.hurry, v \* HURRY\)\)/.test(src('pets/pets.js')));
});

test('its key on a keyboard is G, which nothing else on foot uses; only your own pet\'s prompt has the button', () => {
  const pets = src('pets/pets.js');
  assert.ok(/\(e\.key === 'g' \|\| e\.key === 'G'\) && moreFor/.test(pets));
  assert.ok(/ppet-more/.test(pets) && /<kbd>G<\/kbd>/.test(pets));
  const files = []; const walk = (d) => { for (const f of readdirSync(d)) { const p = d + '/' + f; if (statSync(p).isDirectory()) walk(p); else if (f.endsWith('.js')) files.push(p); } };
  walk(new URL('../src', import.meta.url).pathname);
  for (const f of files) {
    if (f.endsWith('/pets/pets.js') || f.endsWith('/audio/patch.js') || f.includes('/music/')) continue;
    const t = readFileSync(f, 'utf8');
    assert.ok(!/key(\.toLowerCase\(\))?\s*===?\s*['"]g['"]|['"]KeyG['"]/.test(t), f + ' uses G');
  }
  // (the button comes from the pets' `field.more`, which only your own pet's copy in the station is given)
  const more = files.filter((f) => /\bmore: \{\s*\n?\s*label:/.test(readFileSync(f, 'utf8')));
  assert.deepEqual(more.map((f) => f.split('/src/')[1]), ['pets/ownpet.js']);
});

test('the lift carries it: told after you are put at the other stop; its doors held, then shut as they were', () => {
  const lift = src('lift.js');
  assert.ok(/api\.guest && api\.guest\.carried\) api\.guest\.carried\(ride\.from, ride\.to\)/.test(lift));
  assert.ok(/phase: api\.guest && api\.guest\.wait && api\.guest\.wait\(here\) \? 'hold' : 'shut'/.test(lift));
  assert.ok(/ride\.phase === 'hold' && \(ride\.t > RIDE\.hold/.test(lift));
  const own = src('pets/ownpet.js');
  // (it starts at home, not following, as before; after a run, at home again)
  assert.ok(/mode = startCome\(\) \? 'come' : 'home'/.test(own));
  assert.ok(/if \(wasTrip && !tripOn\(\) && !aboard && home\) \{ wasTrip = false; leaving = false; settleHome\(\); \}/.test(own));
});

test('left behind with you waiting at its doors: a little later they shut (the car fetches it) and it comes out as they open', () => {
  const T = RIDE.go + RIDE.open + COME.later + COME.fetch, base = { mode: 'come', missed: true, since: T + 0.1, meInDoor: false, busy: false, doorsOpen: true, boxSeen: true, ride: RIDE };
  assert.ok(fetchNow(base));
  assert.ok(!fetchNow({ ...base, since: T - 0.1 }), 'not before the usual wait and a little more');
  assert.ok(!fetchNow({ ...base, meInDoor: true }), 'never with you in the car or its doorway');
  assert.ok(!fetchNow({ ...base, boxSeen: false }) && !fetchNow({ ...base, doorsOpen: false }), 'out of sight or shut: it just comes up');
  assert.ok(!fetchNow({ ...base, busy: true }) && !fetchNow({ ...base, mode: 'stay' }) && !fetchNow({ ...base, missed: false }));
  assert.ok(COME.fetchFor >= 2 && COME.fetchFor <= 4, 'shut about as long as a ride\'s doors and going');
  // (the doors shut while fetching, and opened by letting it out)
  const lift = src('lift.js');
  assert.ok(/const shut = \(away\[S\.id\] > 0 && !out\[S\.id\]\)/.test(lift));
  assert.ok(/letOut\(id, secs = 1\) \{ if \(doors\[id\]\) \{ out\[id\] = Math\.max\(out\[id\] \|\| 0, secs\); away\[id\] = 0; \} \}/.test(lift));
});

test('told to stay, it keeps its spot: you coming back, it looks up but does not walk off it to meet you', () => {
  const pets = src('pets/pets.js'), own = src('pets/ownpet.js');
  assert.ok(/const k = field && field\.keep && field\.keep\(P\), off = !!k && Math\.hypot\(c\.x - k\.at\.x, c\.z - k\.at\.z\) > k\.r;/.test(pets));
  assert.ok(/\|\| off\) \{ \/\* only its head turns/.test(pets));
  assert.ok(/keep: \(P\) => \(mode === 'stay' \? \{ at: P\.H\.pos, r: COME\.stay \} : null\)/.test(own));
});

test('following you, its spot by you come to beside or behind it is reached: it stops, never going round and round it', () => {
  const pets = src('pets/pets.js');
  const m = /export const FOLLOW_ENDS = \{ near: ([\d.]+), off: ([\d.]+) \};/.exec(pets); assert.ok(m, 'FOLLOW_ENDS');
  // (the circle a walking pet turns round in: radius at least 0.28 m and up to its half length, 0.45; across, up to 0.9)
  assert.ok(+m[1] >= 0.9 && +m[1] <= 1.1, 'as wide as its turning circle'); assert.ok(+m[2] >= 1.0 && +m[2] <= 1.6, 'well off its heading, not ahead');
  assert.ok(/if \(A\.why === 'follow' && A\.i >= A\.way\.length - 1 && dist < FOLLOW_ENDS\.near && Math\.abs\(wrap\(Math\.atan2\(dx, dz\) - P\.heading\)\) > FOLLOW_ENDS\.off\) \{ arrive\(P\); return; \}/.test(pets));
});

test('told to stay and pushed off its spot (out of someone\'s way, a cat moving off), it goes back and rests there', () => {
  const pets = src('pets/pets.js');
  assert.ok(/const kept = !!\(field && field\.keep && field\.keep\(P\)\);/.test(pets));
  assert.ok(/> P\.H\.r \+ \(kept \? 0\.6 : 2\.5\)/.test(pets), 'off its spot sooner than a station pet is off its home');
  assert.ok(/if \(kept && awayFromHome && !next\.force\) \{ const s = yield\* findWay\(P, P\.H\.pos, 0, P\.H\.r/.test(pets), 'back to it');
  assert.ok(/findWay\(P, awayFromHome && !kept \? P\.pos : P\.H\.pos/.test(pets), 'rests at its spot');
  assert.ok(/P\.home === 'galley' \|\| ship \|\| \(field && field\.keep && field\.keep\(P\)\) \?/.test(pets), 'a cat moving off you stays by its spot');
});

test('a run begun with it by you in the hangar: it stays drawn till out of your sight (noted the frame the run begins)', () => {
  const own = src('pets/ownpet.js');
  assert.ok(/function tripBegun\(\) \{ if \(tripOn\(\) && !wasTrip\) \{ wasTrip = true; leaving = true; missed = null;/.test(own));
  assert.ok(/if \(home\) \{\n\s+tripBegun\(\);/.test(own), 'before the pets are drawn each frame');
  assert.ok(/if \(aboard \|\| tripOn\(\)\) \{ if \(leaving && P\.shown\) return false; leaving = false; return true; \}/.test(own));
});

test('a run begun with it by you in the hangar: once out of your sight it is home in your quarters, never left on the hangar floor', () => {
  const own = src('pets/ownpet.js');
  assert.ok(/if \(tripOn\(\) && wasTrip && !leaving && !putAway && home\) \{ putAway = true; settleHome\(\); \}/.test(own));
  assert.ok(/wasTrip = true; leaving = true; missed = null; putAway = false;/.test(own));
});

test('into the lift with you briskly, not at a stroll (eased to its walk for its last careful steps)', () => {
  const own = src('pets/ownpet.js');
  assert.ok(/why: 'lift' \}\);\n[^\n]*\n\s+P\.act\.brisk = true;/.test(own));
});
