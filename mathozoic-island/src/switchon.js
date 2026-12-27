// WHAT YOU BUILD WITH YOUR OWN HANDS STARTS BY ITSELF if there is power for it just then: the floodlight, the sensor tower, the sonic turret (defence.js). Once, as it is finished; from then on it is switched at
// the power board like anything else. One that stood there already (a saved game, ?built=) is as it was left. Plain, no page (tests/switchon.test.mjs).
//   makeSwitchOn({ all: (kind) => [...], power: () => G.of.power }) -> step(dt)
export const KINDS = ['floodlight', 'alarm', 'turret'], TRIES = 6;          // (TRIES: seconds it is waited for on the board, which hears of what stands twice a second)
export function makeSwitchOn({ all, power }) {
  let known = null, look = 0, fresh = [];
  return (dt) => {
    if ((look -= dt) > 0) return; look = 0.25; const now = KINDS.flatMap((k) => all(k).map((b) => b.id)); if (!known) { known = new Set(now); return; }
    for (const id of now) if (!known.has(id)) { known.add(id); fresh.push({ id, t: TRIES }); } for (const id of known) if (!now.includes(id)) known.delete(id);
    const P = power(); fresh = fresh.filter((q) => { if (!now.includes(q.id) || (q.t -= 0.25) <= 0) return false; if (!P?.B?.users?.has(q.id)) return true; if (!P.wants(q.id)) P.want(q.id, true); return false; });
  };
}
