// The run's own worker for a page that arrives at an hour of its choosing (island.js `hour`): the Real-time lab's engine as its worker.js has it
// (one for one), and one thing more: { type: 'to', tick }, sent before `start`, runs it on to a tick at once and stands it still there, so it arrives at
// that very hour however busy the page is. { type: 'land' }: the run will begin later (it waits for the plants, `firstSight`): its land is read now.
import { makeEngine } from '../ecosystem-rt/engine.js?v=36';
import { loadLand } from '../ecosystem-rt/island.js?v=34';
let to = null;          // (the run begins when its land is read, some time after `start`: it is run on when it has sent its world)
const on = () => { const t = to; to = null; if (t === null) return; E.handle({ type: 'pause', on: true }); while (E.sim.tick < t) E.sim.runTo(Math.min(t, E.sim.tick + 240)); E.handle({ type: 'pause', on: true }); };
const E = makeEngine((m, transfer) => { postMessage(m, transfer || []); if (m.type === 'world' && to !== null) setTimeout(on, 0); });
onmessage = (e) => { if (e.data.type === 'to') to = e.data.tick; else if (e.data.type === 'land') loadLand('dino-island-seed7').catch(() => {}); else E.handle(e.data); };
