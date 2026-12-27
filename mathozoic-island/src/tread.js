// WHEN ITS FEET COME DOWN: of an animal walked by the page (the one you ride, a baby at your heels), from the clip it is drawn in. Every one of the game's models walks and runs in clips made by one
// hand, with each foot set down at the same place of the clip (0..1): four legs walk one after another, the hind foot first; trotting, two feet come down as one; two legs take turns.
// So a step is heard on the frame its foot is on the ground, at every speed. Plain sums (tests/tread.test.mjs).
//   landed(clip, was, now, four) -> how heavy each foot is that came down between those two places of the clip, going round: [1], [0.7], or none
//   const T = makeTread(); T(body) -> the same for the body as it is drawn now (labs/dino/bodies.js Body), against the last time it was asked
export const FALLS = { Walk: { four: [[0, 1], [0.25, 0.7], [0.5, 1], [0.75, 0.7]], two: [[0, 1], [0.5, 1]] }, Run: { four: [[0.02, 1], [0.52, 1]], two: [[0, 1], [0.5, 1]] } };
export function landed(clip, was, now, four) {
  const F = FALLS[clip]?.[four ? 'four' : 'two'], went = (((now - was) % 1) + 1) % 1; if (!F || !(went > 0) || went > 0.5) return []; return F.filter(([at]) => { const d = (((at - was) % 1) + 1) % 1; return d > 0 && d <= went; }).map(([, k]) => k);
}
export function makeTread() {
  let of = null, four = false, clip = '', was = 0;
  return (body) => {
    if (!body) return []; if (body !== of) { of = body; four = !!body.o.getObjectByName('LF_foot'); clip = ''; }
    let on = '', most = 0.5; for (const n in FALLS) { const a = body.actions.get(n), w = a?.enabled ? a.getEffectiveWeight() : 0; if (w >= most) { most = w; on = n; } } if (!on) { clip = ''; return []; }
    const len = body.M.clips[on]?.duration || 1, now = (((body.actions.get(on).time / len) % 1) + 1) % 1, r = on === clip ? landed(on, was, now, four) : []; clip = on; was = now; return r;
  };
}
