// (voxelwork.js in a worker: walk.js asks. in { id, what, floors }, out { id, out } or { id, trouble })
import { marked, floored } from './voxelwork.js?v=1';
onmessage = ({ data: { id, what, floors } }) => { try { const out = floors ? floored(floors) : marked(what); postMessage({ id, out }, Object.values(out).filter((v) => v.buffer).map((v) => v.buffer)); } catch (e) { postMessage({ id, trouble: String((e && e.message) || e) }); } };
