// FOOTSTEPS (SOUNDS 2). The game's maker, 2026-12-01: "some footstep noises might be good too", and of the moon, "Yeah
// a muffled thud for the moon".
//
// Hers and the crew's walking near her, each step landing as the foot does: the walking and running clips' own foot
// plants (src/sounds.js LANDS, measured on the clips themselves), read from where each person's clip is (its play
// passing a foot's moment between two frames: crossed), so a step is never early or late to the picture, whatever the
// speed the clip is played at. By what is underfoot (each walker says: src/sounds.js SOUNDS.steps): the station's and
// the ships' decks, gratings and ramps (metal); on a planet its ground (src/sounds.js surfaceOf: sand, dirt, the dry
// beds' cracked mud, grass, a splash wading); on the moon a muffled thud, as if felt through the suit. Each step from
// where the walker is drawn (src/sound.js: softer with distance), its tone knob turned a little at random and a touch
// louder or softer, a run a little louder than a walk.
// ONLY THE NEAR ONES (STEPS.most by the quality level: hers first, then the nearest within STEPS.far of the ears); the
// rest are not even looked at past their distance. Someone whose clip is not being played this frame (out of sight in the
// station, src/people.js) makes no step: their legs are not moving either.
// Through the game's sound player in its 'effects' group (muted by the HUD's button, nothing before the page is touched).
//
//   const F = makeFootsteps({ sound, rand })    (the game's one: `footsteps`, below)
//   F.update(dt, { walkers, ears, quality })     each frame, after everyone has walked and is drawn where they are:
//       walkers: [{ c (a crew kit character: kit/crew.js), surface: a name of SOUNDS.steps, or (p) => one (p: where its
//       feet are, the world's), own: true for hers }]; ears: the camera's place ({ x, y, z })
//   F.state()   for the rigs: { played, by: { surface: count }, log: [{ t, own, clip, surface, d, volume }] }
import { sound as gameSound } from './sound.js';
import { SOUNDS, LEVEL, STEPS, LANDS, crossed } from './sounds.js';

export function makeFootsteps({ sound = gameSound, rand = Math.random } = {}) {
  const was = new WeakMap();      // a character -> { clip, ph } (where its clip was last frame; ph -1: not followed)
  const near = [], log = [], by = {};
  let clock = 0, played = 0;
  // (where a character is drawn in the world: its root's own matrix, under whatever it hangs from)
  const posOf = (c, out) => { const r = c.root; r.updateWorldMatrix(true, false); const e = r.matrixWorld.elements; out.x = e[12]; out.y = e[13]; out.z = e[14]; return out; };
  const pool = [];
  const slot = (i) => pool[i] || (pool[i] = { w: null, p: { x: 0, y: 0, z: 0 }, d: 0 });
  const forget = (c) => { const k = was.get(c); if (k) k.ph = -1; };
  return {
    update(dt, { walkers = [], ears = null, quality = 'medium' } = {}) {
      clock += dt > 0 ? dt : 0;
      near.length = 0;
      const can = !!ears && sound.audible();
      let n = 0;
      for (const w of walkers) {
        const c = w && w.c; if (!c || !c.person) continue;
        if (!can) { forget(c); continue; }
        const e = slot(n); e.w = w; posOf(c, e.p); e.d = Math.hypot(e.p.x - ears.x, e.p.y - ears.y, e.p.z - ears.z);
        if (e.d > STEPS.far) { forget(c); continue; }
        near.push(e); n++;
      }
      if (!can) return;
      // (hers first, then the nearest)
      near.sort((a, b) => (b.w.own ? 1 : 0) - (a.w.own ? 1 : 0) || a.d - b.d);
      const most = STEPS.most[quality] ?? STEPS.most.medium;
      for (let i = 0; i < near.length; i++) {
        const { w, p, d } = near[i], c = w.c;
        if (i >= most) { forget(c); continue; }
        const a = c.person.cur, name = c.person.curName, lands = LANDS[name];
        let k = was.get(c); if (!k) was.set(c, (k = { clip: '', ph: -1 }));
        if (!a || !lands) { k.clip = name; k.ph = -1; continue; }
        const D = a.getClip().duration || 1, ph = ((a.time / D) % 1 + 1) % 1;
        if (k.clip !== name) { k.clip = name; k.ph = ph; continue; }
        const from = k.ph; k.ph = ph;
        if (from < 0 || from === ph) continue;
        for (const at of lands) {
          if (!crossed(from, ph, at)) continue;
          const surface = typeof w.surface === 'function' ? w.surface(p) : w.surface || 'metal';
          const patch = SOUNDS.steps[surface] || SOUNDS.steps.metal;
          const volume = LEVEL.step * (STEPS.loud[0] + rand() * (STEPS.loud[1] - STEPS.loud[0])) * (/^Run/.test(name) ? STEPS.run : 1);
          const h = sound.patch(patch, { at: { x: p.x, y: p.y + 0.05, z: p.z }, volume, near: STEPS.near, far: STEPS.far, rolloff: STEPS.rolloff, values: { tone: (rand() * 2 - 1) * STEPS.tone } });
          if (!h) continue;
          played++; by[surface] = (by[surface] || 0) + 1;
          log.push({ t: +clock.toFixed(3), own: !!w.own, clip: name, surface, d: +d.toFixed(1), volume: +volume.toFixed(3) });
          if (log.length > 120) log.splice(0, log.length - 120);
          break;      // (one step a frame for one walker, whatever a long frame skipped over)
        }
      }
    },
    state: () => ({ played, by: { ...by }, log: log.slice(-60) }),
  };
}

export const footsteps = makeFootsteps();
