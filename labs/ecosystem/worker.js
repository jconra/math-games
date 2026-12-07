// The background worker: the engine room off the page's own thread, so fast-forward never freezes the drawing.
import { makeEngine } from './engine.js?v=12';
const E = makeEngine((m, transfer) => postMessage(m, transfer || []));
onmessage = (e) => E.handle(e.data);
