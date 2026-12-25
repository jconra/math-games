// THE OPENING, step by step, and what each step waits for. The game's maker: "Like maybe it could start with you in a conference
// room discussing the experiment with some scientists and then everyone says they are ready, so you follow your partner into the
// small control room and watch the experiment. Then the power suddenly fails and when you go to investigate you find yourself in
// the jungle." Plain numbers, no page (tests/opening.test.mjs); main.js does what the events say.
//   talk    four lines round the table (meeting.js). Waits just before the first of them, a short while, for sound (a browser plays none
//           before the page has been touched, and the lines have to have come)
//   follow  "We're ready. Let's go." has been said: your partner leads. Waits for you both to be at the control room's window
//   window  a moment there together. Waits too for the island to be ready: the countdown is held, never the picture
//   charge  the machine charges for as long as its sound climbs. You walk out: it stops, and begins again when you are back
//   flash   the white rises, the building is changed under it, and it goes (labs/wormhole/experiment.js)
//   dark    the power has failed. "What was that? The power's out."
//   door    your partner goes to the door. Waits for the door to be pushed
//   out     "Where are we?", once it stands open. The day goes on
export const STEPS = ['talk', 'follow', 'window', 'charge', 'flash', 'dark', 'door', 'out'];
// seconds: hear: at most this long before the first line for sound to be there; settle: together at the window before the charge; charge: the
// charge's own climb (its patch); fails: from the change to the sound of the power failing; what: from there to the first words;
// toDoor: from their beginning to your partner setting off for the door (they are 2.4 s long); open: how far the door is open (0 to 1) when the last words come
export const TIMES = { hear: 4, settle: 1.8, charge: 5, fails: 0.32, what: 2.3, toDoor: 2.8, open: 0.9 };

// (talkSecs: how long the talk is; lead: how far into it the first line comes)
export function makeOpening({ talkSecs = 20, lead = 1, times = TIMES } = {}) {
  let waited = 0; const hold = Math.min(lead, talkSecs) - 1e-3;
  const O = { step: 'talk', t: 0, said: false, get at() { return STEPS.indexOf(O.step); }, after: (s) => STEPS.indexOf(O.step) >= STEPS.indexOf(s) };
  const go = (step) => { O.step = step; O.t = 0; O.said = false; };
  // see: { heard: can a sound be heard yet, both: you and your partner are at the window, youIn: you are in the control room,
  //   ready: the island can be shown, since: seconds since the change under the white (null before it), door: 0 shut .. 1 open }
  // -> what happens on this frame, in order: 'lets go', 'charge', 'charge stops', 'flash', 'power fails', 'power is out',
  //    'to the door', 'door pushed', 'where are we'
  O.update = (dt, see) => {
    const out = []; O.t += dt;
    if (O.step === 'talk') { if (O.t > hold && O.t - dt <= hold && !see.heard && waited < times.hear) { waited += dt; O.t = hold; } if (O.t >= talkSecs) { out.push('lets go'); go('follow'); } }
    else if (O.step === 'follow') { if (see.both) go('window'); }
    else if (O.step === 'window') {
      if (!see.both) go('follow'); else if (!see.ready) O.t = Math.min(O.t, times.settle * 0.5); else if (O.t >= times.settle) { out.push('charge'); go('charge'); }
    } else if (O.step === 'charge') { if (!see.youIn) { out.push('charge stops'); go('follow'); } else if (O.t >= times.charge) { out.push('flash'); go('flash'); } }
    else if (O.step === 'flash') { if (see.since != null && see.since >= times.fails) { out.push('power fails'); go('dark'); } }
    else if (O.step === 'dark') { if (!O.said && O.t >= times.what) { O.said = true; out.push('power is out'); } if (O.t >= times.what + times.toDoor) { out.push('to the door'); go('door'); } }
    else if (O.step === 'door') { if (!O.said && see.door > 0) { O.said = true; out.push('door pushed'); } if (O.said && see.door >= times.open) { out.push('where are we'); go('out'); } }
    return out;
  };
  // (rigs, and a page opened at a later step: ?at=)
  O.jump = (step) => { if (STEPS.includes(step)) go(step); };
  return O;
}
