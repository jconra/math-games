// THE BASE'S POWER (a system, systems.js): one budget for the whole base, what it makes against what it uses (powersum.js), and the board in the control room it is switched at (powerboard.js).
// The lab comes back to life by it: its lamps room by room, its hum (labs/wormhole/lab.js power). No wires to draw: whatever stands on the island is joined to the lab.
// FOR EVERYTHING ELSE THAT NEEDS POWER (G.of.power, asked with a ? since it may not be there yet):
//   on(id)                     has it power now? Ask it each frame, or each time you are about to do something: it is cheap
//   uses({ id, name, uses, look, at })       here is a thing that can be switched on: `look` its figure on the board (an ItemView name), `at` where it stands, for its own sound. uses(id, null): it is gone
//   makes({ id, kind, name, makes, look })   here is a thing that makes so much just now; told again when that changes. makes(id, null): it is gone
//   want(id, yes)              switch it on or off, as the board does: true if that was done; on: only if it fits       wants(id): switched on, though it may be waiting for power
//   left(), made(), used()     numbers          short(id): how much more it needs to fit, or 0
//   listen((id, on, why) => {})   told on the frame a thing gets its power or loses it: why 'switch' (somebody switched it), 'short' (too little: the last one on went first), 'back'
// Standing buildings with `makes` by the river or `uses` (rules_things.js BUILDINGS) are joined here by themselves when the stations keep them; the crank, the wheels and the panels say what they make.
import * as THREE from 'three';
import { BUILDINGS, LAB } from './rules_things.js?v=1';
import { POWER } from './rules_power.js?v=1';
import { makeBudget } from './powersum.js?v=1';
import { makeBoard } from './powerboard.js?v=1';

// (the lab's own that are on the board from the first: the rest come when somebody asks for them, or once the one before has been on)
const FIRST = ['lamps', 'fabricator', 'message'], SETTLES = 2.5, PANEL = [1.9, 1.5, 7.6];          // SETTLES: seconds after it is opened in which nothing is seen or heard to change (a saved game finds itself); PANEL: the switch box on the control room's wall (plan)

export async function make(G) {
  const B = makeBudget(), had = G.had || {}, heard = [], L = G.building, at = new Map(), V = new THREE.Vector3(); let t = 0, wait = 0, sent = !!had.sent, hum = 0, minute = -1;
  const lab = (id) => { if (!B.users.has(id) && LAB[id]) B.uses(id, { name: LAB[id].name, uses: LAB[id].uses, look: 'lab:' + id }); };
  for (const id of FIRST) lab(id); B.load(had.budget); const seen = { day: had.asked?.day ?? 0, keys: new Set(Array.isArray(had.asked?.keys) ? had.asked.keys : []) };
  { const n = Math.floor(+(G.address?.get('power') ?? 0)); if (n > 0) B.makes('try', { kind: 'battery', name: 'Battery', makes: n, look: 'lab:battery' }); }
  const quiet = () => t < SETTLES, box = () => L.at(V.set(...PANEL)).clone(), sound = (name, p) => { if (!quiet()) G.sounds.play(name, p ? { at: p } : {}); };
  function tell(id, on, why) {
    // (its own light goes on or out where it stands, and is heard there)
    const p = at.get(id); if (id === 'lamps') { L.power(on, { now: quiet() }); sound(on ? 'power on' : 'power off', box()); } else if (id === 'fabricator') { L.machine?.(on); sound(on ? 'power on' : 'power off', L.at(V.set(-11, 1.2, 0)).clone()); } else sound(on ? 'power on' : 'power off', p ? V.set(p.x, p.y ?? 0, p.z).clone() : box());
    if (id === 'message' && on) { sent = true; lab('home'); } for (const f of heard) try { f(id, on, why); } catch (e) { console.error(e); } board.changed();
  }
  const P = {
    B, left: () => B.left, made: () => B.made, used: () => B.used, on: (id) => B.on(id), wants: (id) => B.wants(id), short: (id) => { const w = B.why(id); return typeof w === 'number' ? w : 0; },
    want(id, yes = true) { const was = B.on(id), ok = B.want(id, yes); if (ok) { if (was !== B.on(id)) tell(id, B.on(id), 'switch'); board.changed(); G.saved(); wait = 0.4; } return ok; },
    uses(u, gone) { const id = u.id ?? u; if (gone === null) { const was = B.on(id); B.uses(id, null); at.delete(id); if (was) tell(id, false, 'gone'); } else { B.uses(id, u); if (u.at) at.set(id, u.at); } board.changed(); },
    makes(m, gone) { const id = m.id ?? m, was = B.made; B.makes(id, gone === null ? null : m); if (B.made !== was) { wait = Math.min(wait, 0.35); board.changed(); } },
    listen(f) { heard.push(f); return () => heard.splice(heard.indexOf(f), 1); },
    // (what was asked today, for the board: never the same twice in a day)
    get seen() { const d = G.carry.needs?.day ?? 1; if (seen.day !== d) { seen.day = d; seen.keys.clear(); } return seen.keys; }, grade: G.grade, show: lab, get board() { return board; },
  };
  const board = makeBoard(G, P);

  function step(dt) {
    t += dt; if (G.of.home) lab('radio'); if (sent) lab('home');
    if (quiet()) { if (B.settle() || t === dt) { L.power(B.on('lamps'), { now: true }); L.machine?.(B.on('fabricator'), true); board.changed(); } }
    else if ((wait -= dt) <= 0) { const e = B.step(); if (e) { wait = e.on ? POWER.comes : POWER.drops; tell(e.id, e.on, e.on ? 'back' : 'short'); } else wait = 0.15; }
    // the hum of a lab that is alive, and its clock, which now tells the island's own hour
    hum += ((B.on('lamps') ? 1 : 0) - hum) * (1 - Math.exp(-dt * 1.2)); if (hum > 0.02) G.sounds.keep?.('power-lab', 'lab hums', { at: L.at(V.set(0, 2, 4)).clone(), k: 0.8 * hum });
    if (B.on('lamps') && L.waking?.level('control') > 0.5) { const m = Math.floor((G.isle.hour ?? 0) * 60); if (m !== minute) { minute = m; L.tell(G.isle.hour); } } else minute = -1;
    board.step(dt);
  }
  return Object.assign(P, { keys: () => board.keys(), step, draw: (r) => board.draw(r), get busy() { return board.busy; }, plain: () => ({ budget: B.plain(), asked: { day: seen.day, keys: [...seen.keys] }, sent }) });
}
// (what each building that uses power is called on the board, and its figure: for whoever joins the standing ones)
export const joins = (id, kind, at) => ({ id, name: BUILDINGS[kind].name, uses: BUILDINGS[kind].uses, look: kind, at });
