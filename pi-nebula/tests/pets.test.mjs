// THE STATION'S PETS (src/pets/: petlife.js who and where and what, kinds.js the 24 and their real sizes, models.js the
// models as measured, driver.js the Dino Lab's clip driver, copied unchanged; src/petswitch.js the switch). The rules:
// a pet is only ever where a person may walk and there is air; the small grey cat's home is the galley; no two pets
// start a clip in step; with the switch off no pet file is loaded.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { PETS_ON, ROAM, PASS, NEVER, HOMES, LIFE, MEET, roamable, pickPets, nextAct, paceOf, seeded, PET_MOOD } from '../src/pets/petlife.js';
import { PETS, PET, GALLEY_CAT, sizeOf } from '../src/pets/kinds.js';
import { MODELS } from '../src/pets/models.js';
import { makeCrowd, MOOD, CYCLES, GAP, phaseGap, travelClip } from '../src/pets/driver.js';
import { petsWanted, stationSeed, PETS_KEY } from '../src/petswitch.js';

const S = JSON.parse(readFileSync(new URL('../kit/rooms/station.json', import.meta.url), 'utf8'));
const ROOMS = new Map(S.rooms.map((r) => [r.id, r]));
// (a room's floor box on the plan, by its cells: kit/grid.js CELL 2 m)
const boxOf = (id) => { const cs = ROOMS.get(id).pieces.filter((p) => p.cell).map((p) => p.cell); const xs = cs.map((c) => c[0]), zs = cs.map((c) => c[1]); return { x0: Math.min(...xs) * 2 - 1, x1: Math.max(...xs) * 2 + 1, z0: Math.min(...zs) * 2 - 1, z1: Math.max(...zs) * 2 + 1 }; };
const store = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), m }; };

test('the 24 models: 12 cats and 12 dogs, each packed, measured and with every shared clip', () => {
  assert.equal(PETS.length, 24);
  assert.equal(PETS.filter((p) => p.kind === 'cat').length, 12);
  assert.equal(PETS.filter((p) => p.kind === 'dog').length, 12);
  for (const p of PETS) {
    const f = new URL('../assets/pets/' + p.id + '.glb', import.meta.url);
    assert.ok(existsSync(f), 'the packed model ' + p.id);
    assert.equal(statSync(f).size, MODELS[p.id].bytes, p.id + ': models.js has the file as packed');
    assert.ok(statSync(f).size < 700e3, p.id + ' packed small');
    for (const c of ['Idle', 'Walk', 'Run', 'LieDown', 'Sleep', 'Curl', 'Sniff', 'LookAround', 'Scratch', 'Shake']) assert.ok(MODELS[p.id].clips[c], p.id + ' has ' + c);
    assert.ok(MODELS[p.id].clips.Walk[1] > 0 && MODELS[p.id].clips.Run[1] > MODELS[p.id].clips.Walk[1], p.id + ': its rig\'s walk and run speeds');
    assert.ok(p.src && p.shoulder > 0.15 && p.shoulder < 0.7, p.id + ': a real shoulder height with its source');
  }
});

test('real sizes: drawn so the top of the shoulders is at the real height; a cat about 25 cm; a Chihuahua far smaller than a German Shepherd', () => {
  for (const p of PETS) assert.ok(Math.abs(sizeOf(p.id, MODELS[p.id]) * MODELS[p.id].withers - p.shoulder) < 1e-9);
  for (const p of PETS.filter((q) => q.kind === 'cat')) assert.ok(p.shoulder >= 0.22 && p.shoulder <= 0.26, p.id);
  assert.ok(PET.Chihuahua.shoulder * 2.5 < PET.GermanShepherd.shoulder);
  // (beside a crew member 1.72 to 1.80 m: the biggest dog's back no higher than a person's hip)
  for (const p of PETS) assert.ok(p.shoulder < 0.8 * 1.72 / 1.7);
});

test('the rooms a pet may be in: the station\'s hallways, corridors and terminal, all with air; never the quarters, airlock, lift, hangars, Cargo, control room, arena, smelter or medical centre', () => {
  for (const id of [...ROAM, ...PASS, ...NEVER]) assert.ok(ROOMS.has(id), 'the station has ' + id);
  for (const id of ROAM) assert.ok(!NEVER.includes(id), id);
  for (const id of ['airlock', 'lift', 'hangar', 'hangar-miner', 'hangar-medic', 'store', 'tower', 'quarters', 'arena']) assert.ok(!roamable(id), id);
  // (every ROAM room is reached from every other through ROAM rooms alone: the station file's portals)
  const seen = new Set([ROAM[0]]), todo = [ROAM[0]];
  while (todo.length) { const r = todo.pop(); for (const p of S.portals) for (const [a, b] of [[p.a, p.b], [p.b, p.a]]) if (a === r && ROAM.includes(b) && !seen.has(b)) { seen.add(b); todo.push(b); } }
  assert.deepEqual([...seen].sort(), [...ROAM].sort());
  // (every hatch a pet passes lies between two ROAM rooms: its cell on the edge of one of them)
  for (const h of PASS) {
    const c = ROOMS.get(h).pieces.find((p) => p.cell).cell, x = c[0] * 2, z = c[1] * 2;
    const by = ROAM.filter((id) => { const B = boxOf(id); return x >= B.x0 - 1.01 && x <= B.x1 + 1.01 && z >= B.z0 - 1.01 && z <= B.z1 + 1.01; });
    assert.ok(by.length >= 2, h + ' joins ' + by);
  }
});

test('every home is in a room a pet may be in; the galley is the small grey cat\'s alone', () => {
  for (const H of HOMES) {
    const room = H.at.room || 'terminal';
    assert.ok(ROAM.includes(room), H.id);
    if (H.at.place) { const p = S.places[H.at.place], B = boxOf('terminal'); assert.ok(p[0] >= B.x0 && p[0] <= B.x1 && p[2] >= B.z0 && p[2] <= B.z1, 'the galley is in the terminal'); }
  }
  assert.equal(HOMES.filter((h) => h.suits === 'galley').length, 1);
  assert.equal(HOMES.find((h) => h.suits === 'galley').at.place, 'galley');
});

test('which pets: always the small grey cat in the galley, the rest by the seed (the same each time), about half dogs, no two alike, no two in one home, each home suiting its kind', () => {
  const seen = new Set();
  for (let seed = 0; seed < 300; seed++) {
    const L = pickPets(seed);
    assert.equal(L.length, PETS_ON);
    assert.equal(L[0].id, GALLEY_CAT); assert.equal(L[0].home, 'galley');
    assert.equal(L.filter((p) => p.home === 'galley').length, 1);
    assert.equal(new Set(L.map((p) => p.id)).size, L.length);
    assert.equal(new Set(L.map((p) => p.home)).size, L.length);
    for (const p of L.slice(1)) { const s = HOMES.find((h) => h.id === p.home).suits; assert.ok(s === 'any' || s === p.kind, p.id + ' at ' + p.home); }
    const dogs = L.filter((p) => p.kind === 'dog').length; assert.ok(dogs >= 2 && dogs <= 3, 'dogs ' + dogs);
    assert.deepEqual(pickPets(seed), L);
    seen.add(L.map((p) => p.id).join());
  }
  assert.ok(seen.size > 200, 'different stations have different pets');
});

test('a day: a cat rests more than a dog; a dog walks about more; each thing has a sensible length', () => {
  const count = (kind) => { const r = seeded(5), n = {}; for (let i = 0; i < 4000; i++) { const a = nextAct(kind, r); n[a.do] = (n[a.do] || 0) + 1; if (a.do === 'rest') assert.ok(a.secs >= LIFE[kind].rest[0] && a.secs <= LIFE[kind].rest[1]); } return n; };
  const c = count('cat'), d = count('dog');
  assert.ok(c.rest > d.rest * 1.3); assert.ok(d.wander + d.visit > (c.wander + c.visit) * 1.3);
  assert.ok(MEET.cat < MEET.dog);
});

test('walking: the pace keeps the rig\'s Walk clip (below its switch to Run), trotting plays Run; the clip is never played past what the driver allows', () => {
  for (const p of PETS) {
    const M = MODELS[p.id], s = sizeOf(p.id, M), sp = M.clips;
    const walk = paceOf(p.kind, sp, s), trot = paceOf(p.kind, sp, s, true);
    assert.equal(travelClip('pet', walk, sp, s, 'Walk'), 'Walk', p.id + ' walks at ' + walk.toFixed(2));
    assert.equal(travelClip('pet', walk, sp, s, ''), 'Walk', p.id);
    if (p.kind === 'dog') assert.equal(travelClip('pet', trot, sp, s, ''), 'Run', p.id + ' trots');
    assert.ok(walk / (sp.Walk[1] * s) <= 2.6 && trot / (sp.Run[1] * s) <= 2.6);
  }
});

test('never in step: six pets told to stand about and to lie down all on one frame never start a clip within a few frames of another on the same clip', () => {
  MOOD[40] = 'pet'; CYCLES.pet = PET_MOOD;
  const crowd = makeCrowd({ info: (m) => MODELS[m].clips });
  const L = pickPets(11).map((p, i) => ({ id: p.no, kind: 'pet', model: p.id, state: 40, v: 0, x: i * 0.8, z: 0, s: sizeOf(p.id, MODELS[p.id]) }));
  const last = new Map(); let starts = 0, clash = 0, together = 0, frames = 0;
  for (let f = 0; f < 30 * 240; f++) {
    if (f === 30 * 60) for (const a of L) a.state = 5;      // (all told to rest on one frame)
    if (f === 30 * 150) for (const a of L) a.state = 40;    // (all told to get up on one frame)
    crowd.step(1 / 30, L); frames++;
    const now = L.map((a) => [a.id, crowd.drivers.get(a.id).cur]);
    for (const [id, c] of now) {
      const was = last.get(id);
      if (c && (!was || was.ref !== c)) {      // (a clip begun: the driver makes a new one each time, and carries a looping clip on in the same)
        starts++;
        for (const [id2, c2] of now) if (id2 !== id && c2 && c2.clip === c.clip && c2.dur === c.dur && c2.rev === c.rev && Math.abs(c.loop ? phaseGap(c.t, c2.t, c.dur) : c.t - c2.t) < GAP * 0.5) { clash++; console.log('in step:', c.clip, c.t, c2.t, c.rev); }
      }
      last.set(id, c ? { ref: c } : null);
    }
    for (let i = 0; i < now.length; i++) for (let j = i + 1; j < now.length; j++) { const a = now[i][1], b = now[j][1]; if (a && b && a.clip === b.clip && a.dur === b.dur && Math.abs(a.loop ? phaseGap(a.t, b.t, a.dur) : a.t - b.t) < 1 / 30) together++; }
  }
  assert.ok(starts > 60, 'clips started: ' + starts);
  assert.equal(clash, 0, 'clips started in step with another pet');
  assert.ok(together / frames < 0.01, 'frames with two pets on one frame of one clip: ' + together);
});

test('the switch: on at first; ?pets=0 turns them off and is remembered; ?pets=1 on again; the station keeps its own seed', () => {
  const st = store();
  assert.equal(petsWanted('', st).on, true);
  assert.equal(petsWanted('?pets=0', st).on, false); assert.equal(st.getItem(PETS_KEY), '0');
  assert.equal(petsWanted('', st).on, false);
  assert.equal(petsWanted('?pets=1', st).on, true); assert.equal(petsWanted('', st).on, true);
  assert.equal(petsWanted('', null).on, true);
  const a = stationSeed('', st, () => 0.25), b = stationSeed('', st, () => 0.75);
  assert.equal(a, b); assert.equal(stationSeed('?seed=7', st), 7);
});

test('the switch off loads no pet file: the game imports src/pets/ only after the switch says yes, and its switch lives outside src/pets/', () => {
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.ok(!/^import [^;]*['"]\.\/pets\//m.test(main), 'no static import from src/pets/');
  const i = main.indexOf("import('./pets/pets.js')"), g = main.lastIndexOf('if (!want.on) return', i);
  assert.ok(i > 0 && g > 0 && i - g < 200, 'the one import of src/pets/ is behind the switch');
  assert.ok(/from '\.\/petswitch\.js'/.test(main));
  assert.ok(!/from '\.\/pets\//.test(readFileSync(new URL('../src/petswitch.js', import.meta.url), 'utf8')));
});

test('the driver is the Dino Lab\'s, copied unchanged', () => {
  const a = readFileSync(new URL('../src/pets/driver.js', import.meta.url), 'utf8'), b = new URL('../../labs/dino/driver.js', import.meta.url);
  if (!existsSync(b)) return;
  assert.equal(a, readFileSync(b, 'utf8'), 'src/pets/driver.js and labs/dino/driver.js differ: copy it again (the pets add their mood from outside it)');
});
