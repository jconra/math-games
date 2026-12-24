// THE LAB'S SAVED LIGHT, a file a room (light/*.bake, made by tools/remake.mjs, README.md): a room, its ceiling and its door go
// together; everything outdoors and under the floor is one more, 'outside'. All are fetched at once and put back together as one,
// as the station kit's own loader gives it (kit/bakefile.js). A room whose shapes no longer match its file is worked out by the
// page itself, slower and coarser: nothing breaks, and the console says which.
import { loadBake } from '../../pi-nebula/kit/bakefile.js';
import { PLAN } from './plan.js?v=2';

export const LIGHTS = [...PLAN.rooms.map((r) => r.id), 'hall', 'outside'];
// the file a zone's light is in ('fab', 'ceil:fab' and 'door:fab' in 'fab')
export const lightOf = (zone) => { const id = zone.split(':').pop(); return LIGHTS.includes(id) ? id : 'outside'; };
// (no version number on these: the browser asks each time whether its copy is still the one, a few bytes each, so rooms worked
// on side by side never meet over a number)
export async function loadLight(without = []) {
  const got = (await Promise.all(LIGHTS.filter((id) => !without.includes(id)).map((id) => loadBake(new Request(new URL(`light/${id}.bake`, import.meta.url), { cache: 'no-cache' }))))).filter(Boolean);
  const data = new Uint8Array(got.reduce((n, b) => n + b.data.length, 0)), zones = {}; let at = 0;
  for (const b of got) { data.set(b.data, at); for (const [z, mats] of Object.entries(b.head.zones)) zones[z] = Object.fromEntries(Object.entries(mats).map(([k, e]) => [k, { ...e, off: e.off + at }])); at += b.data.length; }
  return { head: { zones }, data };
}
