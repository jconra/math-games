// WHOSE TURN IT IS, of the works about eggs: an egg that hatches, one that waits because you went away, a work of your own at a nest or an incubator, an egg in your arms. Plain, no page (tests/eggturn.test.mjs).
//   leads({ on, waits, job, arms })          the hatching leads you this frame. One that waits does not, while you are at something else or your arms are full: it goes on when you come back with both hands free
//   watched({ on, waits, job })              what your partner goes to and looks at: 'job', 'hatch', or null: they come along with you
//   begins({ on, job, arms, open, busy, may, far, speed })     an egg that is ready begins as you stand at it: not under a rider, nor beside an open page, a question, or any work you are at (gather.js busy)
//   takes({ egg, hatching })                 an incubator has room: no egg in it, and none that is hatching there, though that one is written down as yours already
//   carriedOff({ on, waits, held, far })     somebody or something took you away from it: 'wait' (it is in its shell still), 'end' (it is out: it is set down, and comes to you), or null
//   tells({ told, on, here, due, may })      an egg whose time has come is told of once: 'seen' (it hatches here, before you), 'say' (it has been due for a moment, and nothing has begun), or null: not yet, or told already
export const NEAR = 1.5, STILL = 0.9, AWAY = 6, SOON = 0.4;
export const tells = ({ told, on, here, due, may = true }) => (told ? null : on && here ? 'seen' : !on && due > SOON && may ? 'say' : null);
export const leads = ({ on, waits, job = null, arms = null }) => !!on && !(waits && (job || arms));
export const watched = ({ on, waits, job = null }) => (job ? 'job' : on && !waits ? 'hatch' : null);
export const begins = ({ on, job = null, arms = null, open = false, busy = false, may = true, far, speed }) => !on && !job && !arms && !open && !busy && !!may && far < NEAR && speed < STILL;
export const takes = ({ egg = null, hatching = false }) => !egg && !hatching;
export const carriedOff = ({ on, waits, held, far }) => (!on || waits || far < AWAY ? null : held ? 'end' : 'wait');
