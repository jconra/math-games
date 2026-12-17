// COME AND STAY (PETS 7): the plain rules of your own pet coming along with you about the station and staying where you
// leave it, apart from the page and three.js so the tests can run them (tests/petcome.test.mjs); src/pets/ownpet.js
// does what they say. The game's maker, 2026-12-17: "C: It follows when you press Come, and stays when you press Stay."
//
//   modes: 'home' (at home in your quarters: at first, and whenever the game is opened, the crew member changed or a run
//          is over), 'come' (coming along with you), 'stay' (about the spot where you said so, however long you are away)
//   moreLabel(mode)            the prompt's second button: "Stay" while it comes along, "Come" while it stays or is home
//   moreShown({ speed, trip, liftBusy, inLift })   the button offered only while you are about standing, never on a run
//                              or in the lift
//   pressMore(mode)            the mode a press of it gives
//   roomOk(id, mode)           the rooms it may be in: at home only your quarters; else anywhere you walk but NO_GO's
//                              rooms and a ship's own cabin (a ship's cabin comes and goes; on a run it is aboard as its
//                              own copy, src/pets/found.js OWN_ABOARD)
//   holdDoors({ mode, missed, dy, inBox, walkingIn, dist })   the lift's doors held for it (at most RIDE.hold s): it is
//                              coming along, on your floor, not already standing in the car, and walking in or near
//   upAfter({ mode, missed, since, meInBox, busy, doorsOpen, boxSeen })   left behind by the lift: brought up in the
//                              next car once a ride's time and a little more has gone by, you are out of that car, the
//                              lift is still, and its doors are shut or the car out of your sight (never in front of you)
//   hurryTo(dist, speed)       behind you as you walk on (m, m/s): the pace it hurries at (0: its own)
//   farBehind(dist)            so far behind it takes the station's plain way to you, not the search for a spot by you

// m, s: stay, home: how far round its spot it stands and lies about (the spot you left it at; your quarters' middle);
// lift: how near you (m), coming along, for the doors to be held while it is not yet walking in; box: where it stands in
// the car ([across, toward the doorway] m from its middle), going in along the car's side from `door`, from `out` m
// outside its doorway; back: its nose kept off the car's back wall; later: left behind, how long after your own ride it
// comes up in the next car (s); still: the button shown only while you are slower than this (m/s); far: further behind
// than this (m) it takes the plain way; hurry: behind you as you walk, this much faster than you (its legs allowing:
// pets.js HURRY); think: the longest (s) it stands working out a spot by you before it takes the plain way instead;
// inLift: how far round a lift's car (m) counts as in it or its doorway, for staying (never there: told to stay there, it
// steps out first); fetch: how much longer (s) it waits, left behind with you waiting at the doors, before they shut to fetch it up;
// fetchFor: how long (s) they stay shut for that (the lift's own shut and go)
export const COME = { stay: 1.2, home: 2.2, lift: 6, box: [0.42, -0.3], back: -0.42, door: [0.25, 0.4], out: 1.4, later: 2.5, still: 0.5, far: 7, hurry: 1.15, think: 1.2, trot: 3, inLift: 0.6, fetch: 3, fetchFor: 2.6 };
// (rooms it never goes into: the airlock (vacuum past it) and the hull's skins; a ship's own rooms by their prefix)
export const NO_GO = ['airlock', 'skin-n', 'skin-s'];
export const MODES = ['home', 'come', 'stay'];

export const moreLabel = (mode) => (mode === 'come' ? 'Stay' : 'Come');
export const moreShown = ({ speed = 0, trip = false, liftBusy = false, inLift = false } = {}) => speed < COME.still && !trip && !liftBusy && !inLift;
export const pressMore = (mode) => (mode === 'come' ? 'stay' : 'come');
export function roomOk(id, mode) {
  if (!id) return false;
  if (mode === 'home') return id === 'quarters';
  return !NO_GO.includes(id) && !id.startsWith('ship-');
}
export function holdDoors({ mode, missed = false, dy = 0, inBox = false, walkingIn = false, dist = Infinity }) {
  if (mode !== 'come' || missed || Math.abs(dy) > 3) return false;
  if (inBox && !walkingIn) return false;
  return walkingIn || dist < COME.lift;
}
export function upAfter({ mode, missed, since, meInBox = false, busy = false, doorsOpen = false, boxSeen = false, ride }) {
  if (mode !== 'come' || !missed || busy || meInBox) return false;
  if (since < ride.go + ride.open + COME.later) return false;
  return !(doorsOpen && boxSeen);
}
// LEFT BEHIND, and you waiting for it by the doors it would come out of (open for you, in your sight): a moment later
// (COME.fetch s more) they shut, as if the car went down for it, and it comes out as they open again; never with you in
// the car or its doorway (the doors would shut on you)
export function fetchNow({ mode, missed, since, meInDoor = false, busy = false, doorsOpen = false, boxSeen = false, ride }) {
  if (mode !== 'come' || !missed || busy || meInDoor || !(doorsOpen && boxSeen)) return false;
  return since >= ride.go + ride.open + COME.later + COME.fetch;
}
export const hurryTo = (dist, speed) => (dist > COME.trot && speed > 0.3 ? speed * COME.hurry : 0);
export const farBehind = (dist) => dist > COME.far;
