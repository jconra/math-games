// The run's own worker for a page that arrives at an hour of its choosing (island.js `hour`): the Real-time lab's engine as its worker.js has it
// (one for one), and one thing more: { type: 'to', tick } runs it on to a tick at once and stands it still there, so it arrives at
// that very hour however busy the page is.
import { makeEngine } from '../ecosystem-rt/engine.js?v=34';
const E = makeEngine((m, transfer) => postMessage(m, transfer || []));
onmessage = (e) => { if (e.data.type !== 'to') { E.handle(e.data); return; } E.handle({ type: 'pause', on: true }); while (E.sim.tick < e.data.tick) E.sim.runTo(Math.min(e.data.tick, E.sim.tick + 240)); E.handle({ type: 'pause', on: true }); };
