// THE BASE'S POWER (a system, systems.js): one budget for the whole base, what it makes against what it uses (powersum.js), and the board in the control room it is switched at (powerboard.js).
// The lab comes back to life by it: its lamps room by room, its hum (labs/wormhole/lab.js power). What uses power has it wherever it stands; what makes it further off than the yard needs a copper cable to the lab (cable.js).
// FOR EVERYTHING ELSE THAT NEEDS POWER (G.of.power, asked with a ? since it may not be there yet):
//   on(id)                     has it power now? Ask it each frame, or each time you are about to do something: it is cheap
//   uses({ id, name, uses, look, at })       here is a thing that can be switched on: `look` its figure on the board (an ItemView name), `at` where it stands, for its own sound. uses(id, null): it is gone
//   makes({ id, kind, name, makes, look })   here is a thing that makes so much just now; told again when that changes. makes(id, null): it is gone
//   want(id, yes)              switch it on or off, as the board does: true if that was done; on: only if it fits       wants(id): switched on, though it may be waiting for power
//   left(), made(), used()     numbers          short(id): how much more it needs to fit, or 0
//   listen((id, on, why) => {})   told on the frame a thing gets its power or loses it: why 'switch' (somebody switched it), 'short' (too little: the last one on went first), 'back'
// EVERYTHING THAT STANDS is joined by itself: a building whose row in rules_things.js BUILDINGS has `uses` is on the board from the moment it is built, by its own id (ask G.of.power?.on(b.id)); one with
// `makes` counts for what crank.js, wheels.js or panels.js says it makes just now, seen or not, once its cable lies (cable.js joined).
import * as THREE from 'three';
import { BUILDINGS, LAB } from './rules_things.js?v=8';
import { POWER } from './rules_power.js?v=1';
import { POWERED } from './quality.js?v=18';
import { makeBudget, shortOf } from './powersum.js?v=5';
import { makeBoard } from './powerboard.js?v=10';
import { makeCrank } from './crank.js?v=10';
import { makeWheels } from './wheels.js?v=10';
import { makePanels } from './panels.js?v=10';
import { makeSpill } from './spill.js?v=5';
import { makeCable } from './cable.js?v=1';

// (the lab's own that are on the board from the first: the rest come when somebody asks for them, or once the one before has been on)
const FIRST = ['lamps', 'fabricator', 'message'], SETTLES = 2.5, PANEL = [1.9, 1.5, 7.6];          // SETTLES: seconds after it is opened in which nothing is seen or heard to change (a saved game finds itself); PANEL: the switch box on the control room's wall (plan)

export async function make(G) {
  const B = makeBudget(), had = G.had || {}, heard = [], L = G.building, at = new Map(), V = new THREE.Vector3(); let t = 0, wait = 0, sent = !!had.sent, hum = 0, minute = -1;
  // (desk: sent from the radio desk, not switched on here: powersum.js shortOf)
  const lab = (id) => { if (!B.users.has(id) && LAB[id]) B.uses(id, { name: LAB[id].name, uses: LAB[id].uses, look: 'lab:' + id, desk: id === 'message' || id === 'home' }); };
  for (const id of FIRST) lab(id); B.load(had.budget); const seen = { day: had.asked?.day ?? 0, keys: new Set(Array.isArray(had.asked?.keys) ? had.asked.keys : []) };
  { const n = Math.floor(+(G.address?.get('power') ?? 0)); if (n > 0) B.makes('try', { kind: 'battery', name: 'Battery', makes: n, look: 'lab:battery' }); }
  const quiet = () => t < SETTLES, box = () => L.at(V.set(...PANEL)).clone(), sound = (name, p) => { if (!quiet()) G.sounds.play(name, p ? { at: p } : {}); };
  function tell(id, on, why) {
    // (its own light goes on or out where it stands, and is heard there)
    const p = at.get(id); if (id === 'lamps') { L.power(on, { now: quiet() }); sound(on ? 'power on' : 'power off', box()); } else if (id === 'fabricator') { L.machine?.(on); sound(on ? 'power on' : 'power off', L.at(V.set(-11, 1.2, 0)).clone()); } else sound(on ? 'power on' : 'power off', p ? V.set(p.x, p.y ?? 0, p.z).clone() : box());
    if (id === 'message' && on) { sent = true; lab('home'); } for (const f of heard) try { f(id, on, why); } catch (e) { console.error(e); } board.changed();
  }
  const P = {
    had, B, left: () => B.left, made: () => B.made, used: () => B.used, on: (id) => B.on(id), wants: (id) => B.wants(id), short: (id) => shortOf(B, id),
    want(id, yes = true) { const was = B.on(id), ok = B.want(id, yes); if (ok) { if (was !== B.on(id)) tell(id, B.on(id), 'switch'); board.changed(); G.saved(); wait = 0.4; } return ok; },
    uses(u, gone) { const id = u.id ?? u; if (gone === null) { const was = B.on(id); B.uses(id, null); at.delete(id); if (was) tell(id, false, 'gone'); } else { B.uses(id, u); if (u.at) at.set(id, u.at); } board.changed(); },
    makes(m, gone) { const id = m.id ?? m, was = B.made; B.makes(id, gone === null ? null : m); if (B.made !== was) { wait = Math.min(wait, 0.35); board.changed(); } },
    listen(f) { heard.push(f); return () => heard.splice(heard.indexOf(f), 1); },
    // (what was asked today, for the board: never the same twice in a day)
    get seen() { const d = G.carry.needs?.day ?? 1; if (seen.day !== d) { seen.day = d; seen.keys.clear(); } return seen.keys; }, grade: G.grade, show: lab, get board() { return board; }, get busy() { return board.busy; }, get spill() { return spill; }, get crank() { return crank; }, get wheels() { return wheels; }, get cable() { return cable; }, joined: (b) => !cable || cable.joined(b), soon() { look = 0; }, get panels() { return panels; },
    dials: { wheel: () => POWERED.value },          // (quality.js wheelFine)
  };
  const board = makeBoard(G, P);

  const spill = makeSpill({ scene: G.scene, isle: G.isle, at: G.lab, building: L });

  // ── what stands ── the three that make power are the stations' kinds (stations.js); all that stand are told to the budget twice a second
  const S = G.of.stations || null, crank = S && makeCrank(G, P, S), wheels = S && makeWheels(G, P, S), panels = S && makePanels(G), cable = S && makeCable(G, P, S), MAKERS = {}; let look = 0; const joined = new Set(), names = new Map();
  if (S) { S.kind('crank', cable.wired(crank.kind)); MAKERS.crank = crank; for (const k of ['wheel', 'goodwheel']) { S.kind(k, cable.wired(wheels.kind(k))); MAKERS[k] = wheels; } S.kind('solar', cable.wired(panels.kind)); MAKERS.solar = panels; G.gather.more.push(crank.more); for (const k in MAKERS) cable.stands(k, MAKERS[k].lead); cable.settle(); }
  function stands() {
    const here = new Set(); for (const [k, K] of Object.entries(BUILDINGS)) { if (!K.makes && !K.uses) continue; for (const b of S.all(k)) { here.add(b.id); if (MAKERS[k]) P.makes({ id: b.id, kind: k, name: K.name, look: k, ...(cable.joined(b) ? MAKERS[k].makes(b) : { makes: 0, note: cable.note(b) }) }); else if (K.uses && !joined.has(b.id)) P.uses({ id: b.id, name: K.name, uses: K.uses, look: k, at: b.to(0, 1, 0) }); joined.add(b.id); names.set(b.id, k); } }
    for (const id of joined) if (!here.has(id)) { joined.delete(id); if (MAKERS[names.get(id)]) P.makes(id, null); else P.uses(id, null); }
  }
  if (S) stands();

  function step(dt) {
    t += dt; if (S) { if ((look -= dt) <= 0) { look = 0.5; stands(); } crank.step(dt); crank.late(dt); panels.step(dt); cable.step(dt); } if (G.of.home) lab('radio'); if (!sent && G.of.home?.S?.sent) sent = true; if (sent) lab('home');
    if (quiet()) { if (B.settle() || t === dt) { L.power(B.on('lamps'), { now: true }); L.machine?.(B.on('fabricator'), true); board.changed(); } }
    else if ((wait -= dt) <= 0) { const e = B.step(); if (e) { wait = e.on ? POWER.comes : POWER.drops; tell(e.id, e.on, e.on ? 'back' : 'short'); } else wait = 0.15; }
    // the hum of a lab that is alive, and its clock, which now tells the island's own hour
    hum += ((B.on('lamps') ? 1 : 0) - hum) * (1 - Math.exp(-dt * 1.2)); if (hum > 0.02) G.sounds.keep?.('power-lab', 'lab hums', { at: L.at(V.set(0, 2, 4)).clone(), k: 0.8 * hum });
    if (B.on('lamps') && L.waking?.level('control') > 0.5) { const m = Math.floor((G.isle.hour ?? 0) * 60); if (m !== minute) { minute = m; L.tell(G.isle.hour); } } else minute = -1;
    spill.step(dt); board.step(dt);
  }
  // (P: the board and its question put away, the crank let go of; what was wound into it stays)
  function aside() { const lays = !!cable?.job && cable.job.state !== 'work', some = board.busy || !!crank?.job || lays; if (board.busy) board.shut(); if (crank?.job) crank.stop(); if (lays) cable.stop(); return some; }
  return Object.assign(P, { keys: () => board.keys(), aside, step, above: (dt) => { wheels?.above(); cable?.above(dt); }, draw: (r) => board.draw(r), plain: () => ({ budget: B.plain(), asked: { day: seen.day, keys: [...seen.keys] }, sent, ...(crank?.plain() || {}), ...(cable?.plain() || {}) }) });
}
// (what each building that uses power is called on the board, and its figure: for whoever joins the standing ones)
export const joins = (id, kind, at) => ({ id, name: BUILDINGS[kind].name, uses: BUILDINGS[kind].uses, look: kind, at });
