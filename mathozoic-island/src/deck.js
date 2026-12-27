// THE SLIDES AS A SHOW: which one is up, what is chosen on it, and when the last one may be left. Plain rules, no page (tests/slides.test.mjs); the
// slides themselves, every word of them, are in slides.js, how they look in slidepaint.js, the keys and the mouse in start.js.
//   const D = makeDeck({ slides, had: { math: true } })
//   D.next()    on: from the last slide only once everything is ready -> 'left', the show is over; false: nothing happened
//   D.back(), D.point(k) (a choice looked at), D.pick(k) (taken, and on to the next: one press)
//   D.fix('scare')  that choice is being built: it stays as it is; D.fix('me'), D.fix('partner'): the slides that ask who you are can't be gone back to (D.canBack)
//   D.mark(step, t), D.done()   how far the making behind the slides has come: D.share, 0 to 1, never back; D.ready. t: seconds since the page was asked for
//   D.undone()     ready once, and now a moment's work again: somebody else was picked after all (start.js)
//   D.far(t)    the same for the eye: from the last step done toward the next, at the pace this machine has shown so far, never quite there before it is (before the first step is done: by a guess at that pace)
export const LAST = 'ready';
// WHAT IS MADE BEHIND THE SLIDES, step by step (main.js's own marks), and how much of the whole is then done, by the clock on the desk this was
// written at (2026-12-27: the island comes last now, a new game's and a saved one's between them). Only for the number on the last slide: nothing waits on it
export const SHARE = { land: 0.22, lab: 0.5, crew: 0.52, people: 0.6, carry: 0.62, programs: 0.66, warm: 0.8, first: 0.82, island: 0.93 };
export function makeDeck({ slides, had = {}, onPass = () => {} }) {
  const fixed = new Set(), D = {
    i: 0, chosen: { ...had }, share: 0, at: 0, ready: false, left: false, slides,
    get slide() { return slides[D.i]; }, get last() { return D.i === slides.length - 1; },
    get choices() { return D.slide.choices || null; },
    // (which of the choices is lit just now)
    get lit() { const S = D.slide; return S.choices ? Math.max(0, S.choices.findIndex((c) => c.value === D.chosen[S.sets])) : -1; },
    isFixed: (k = D.slide.sets) => fixed.has(k), fix(k) { fixed.add(k); },
    next() {
      if (D.left) return false; const S = D.slide; if (D.last) { if (!D.ready) return false; D.left = true; onPass(S, D); return 'left'; }
      D.i++; onPass(S, D); return true;
    },
    // (not back to who you are once they are being made)
    get canBack() { return !D.left && D.i > 0 && !(slides[D.i - 1].picks && fixed.has(slides[D.i - 1].picks)); }, back() { if (!D.canBack) return false; D.i--; return true; },
    point(k) { const c = D.choices?.[k]; if (!c || D.isFixed() || k === D.lit) return false; D.chosen[D.slide.sets] = c.value; return true; },
    pick(k) { if (!D.choices?.[k]) return false; D.point(k); return D.next(); },
    mark(step, t = 0) { if (SHARE[step] > D.share) { D.share = SHARE[step]; D.at = t; } },
    far(t) { if (D.ready) return D.share; if (!(D.at > 0)) return Math.max(D.share, SHARE.land * 0.9 * (1 - Math.exp(-Math.max(0, t) / 7))); const left = Math.min(1, ...Object.values(SHARE).filter((v) => v > D.share)) - D.share; return D.share + left * 0.92 * (1 - Math.exp(-Math.max(0, t - D.at) * D.share / D.at / left)); },
    done() { D.share = 1; D.ready = true; }, undone() { D.ready = false; D.share = Math.min(D.share, 0.99); },
  };
  return D;
}
