// Who you are and who is with you: who can be picked and changed into what, the names, what is kept (src/cast.js, pick.js, save.js), the pictures made beforehand, and the
// places the view goes to and the ways up from the table (src/closeup.js, chairs.js), all against the room as it stands (labs/wormhole/places.js).
import test from 'node:test'; import assert from 'node:assert/strict'; import { existsSync, readFileSync } from 'node:fs';
import { RULES } from '../src/rules.js'; import { CAST, EVERYONE, faceOf, FIRST, OWN, recipeOf, tidyTwo, tidyLook, cleanName, offered, toneOf, tintOf, OWN_TINT } from '../src/cast.js'; import { makePick } from '../src/pick.js';
import { viewOf, viewOfAll, wayTo, fromSeat, screenFrom, turnOf, clearOf, LOOKS_BEST, WRITTEN, SEEN, seenFrom, leansBack, leavesAt, PLANTS } from '../src/closeup.js'; import { PICTURE } from '../src/screen.js'; import { GETS_UP, TABLE, UP, wayFrom, narrow } from '../src/chairs.js';
import { SEATS } from '../../labs/wormhole/places.js'; import { SEAT } from '../../labs/wormhole/roomfile.js'; import { openSave, KEY } from '../src/save.js'; import { madeOf } from '../tools/portraits.mjs';
const R = RULES.who, had = () => tidyTwo(null), pick = (h = had()) => makePick({ rules: R, had: h });

test('everyone at the table has a name, a title and a chair of their own; the two nearest the door stay empty', () => {
  assert.equal(EVERYONE.length, 7); const seats = EVERYONE.map((id) => CAST[id].seat).filter((s) => s != null); assert.equal(new Set(seats).size, seats.length); assert.ok(!seats.includes(0) && !seats.includes(4)); assert.equal(new Set(EVERYONE.map((id) => R.titles[id])).size, 7); assert.deepEqual(R.pick.map((id) => R.titles[id]).sort(), ['Captain', 'Doctor', 'Engineer', 'Field guide', 'Lab assistant']);
  for (const id of R.pick) { const C = CAST[id]; assert.ok(R.names[id]); assert.ok(C.seat in GETS_UP, id + ' could not get up'); assert.ok(R.heads[C.body].includes(C.head) && R.hairs[C.body].includes(C.hair), id + ' as they are is one of the choices'); } for (const id of ['s1', 's2']) assert.ok(!R.pick.includes(id), 'they speak in the test');
  const heads = EVERYONE.map((id) => CAST[id].head); assert.equal(new Set(heads).size, 7, 'no two the same face'); for (const h of [...R.heads.man, ...R.heads.woman]) assert.ok(R.tones[OWN[h]], h);
});
test('one press takes them as they are: Sam with Mara, as before there was a choice', () => {
  const T = pick().two(); assert.equal(T.me.id, 'sam'); assert.equal(T.partner.id, 'mara'); assert.deepEqual(recipeOf('sam', T.me), { suit: 'fieldResearcherMan', head: 't2', hair: 'crop', colours: { job: 'explorer', hair: CAST.sam.colours.hair } }); assert.equal(T.me.name, 'Sam'); assert.equal(T.partner.title, 'Captain');
});
test('everyone\'s hair is one colour, whatever style they are given: it is the same person', () => {
  for (const id of EVERYONE) { const own = CAST[id].colours.hair; assert.match(own || '', /^#[0-9a-f]{6}$/, id + ' has a hair colour'); for (const hair of RULES.who.hairs[CAST[id].body]) assert.equal(recipeOf(id, { hair }).colours.hair, own, `${id} in ${hair}`); }
});
test('another head or other hair takes the old one\'s place in one picture: two bodies of one person are never drawn at once', () => {
  const t = readFileSync(new URL('../src/table.js', import.meta.url), 'utf8'); assert.ok(t.includes('if (E.old) drop(E); one(E.S, k);'), 'the old one goes before the new one is drawn'); assert.equal((t.match(/\bone\(E\./g) || []).length, 1, 'one body a person is moved and drawn');
});
test('the arrows go round everyone who can be picked and back to the first; your partner is never you', () => {
  const P = pick(), seen = []; for (let i = 0; i < R.pick.length; i++) { P.step(1); assert.ok(P.near); seen.push(P.id); } assert.deepEqual(new Set(seen), new Set(R.pick)); assert.equal(P.id, 'sam'); P.step(-1); assert.equal(P.id, R.pick.at(-1)); assert.equal(P.go('s1'), false); assert.equal(P.go('s2'), false);
  for (const me of R.pick) { const Q = pick(); Q.go(me); Q.begin('partner'); assert.ok(!Q.list().includes(me)); assert.notEqual(Q.id, me); assert.equal(Q.id, offered(me)); assert.equal(Q.go(me), false); for (let i = 0; i < 9; i++) { Q.step(1); assert.notEqual(Q.id, me); } }
});
test('a partner you have picked yourself stays when you go back and change who you are, unless it is now you', () => {
  const P = pick(); P.begin('partner'); P.go('s4'); P.begin('me'); P.go('s3'); assert.equal(P.who.partner, 's4'); P.go('s4'); assert.equal(P.who.partner, 'sam'); const Q = pick(); Q.go('mara'); assert.equal(Q.who.partner, 'sam'); Q.go('s3'); assert.equal(Q.who.partner, 'mara');
});
test('skin, face and hair go round all there are, and back; another face keeps the skin; nobody wears the face of someone else there', () => {
  for (const id of R.pick) { const P = pick(); P.go(id); const was = { ...P.look() }; for (const what of ['hair', 'tone']) { const seen = new Set(), n = what === 'tone' ? R.tones.length : P.hairs().length; for (let i = 0; i < n; i++) { P.change(what, 1); seen.add(P.look()[what]); } assert.equal(seen.size, n); }
    assert.equal(P.look().hair, was.hair); const t = toneOf(P.look()), others = new Set(EVERYONE.filter((q) => q !== id).map((q) => CAST[q].head)); assert.ok(P.heads().length >= 3, id + ' has ' + P.heads().length); for (let i = 0; i < P.heads().length; i++) { P.change('head', 1); assert.ok(!others.has(P.look().head)); assert.equal(toneOf(P.look()), t); } assert.equal(P.look().head, was.head); }
  const P = pick(), v = P.version; assert.equal(P.tone(1), true); assert.equal(P.tone(1), false); assert.equal(P.tone(99), false); assert.equal(P.set('hair', 'none of it'), false); assert.ok(P.version > v);
});
// (2026-12-28, the game's maker: "yes, a row of hair colours under the hair, to pick from like the skin")
test('the colour of the hair goes round all there are, and back; each begins with their own; another style, face or skin keeps it; brows and beard go with it', () => {
  assert.equal(R.tints.length, 11); assert.equal(new Set(R.tints).size, 11); for (const t of R.tints) assert.match(t, /^#[0-9a-f]{6}$/);
  const far = (a, b) => [1, 3, 5].reduce((s, i) => s + (parseInt(a.slice(i, i + 2), 16) - parseInt(b.slice(i, i + 2), 16)) ** 2, 0); for (const id of EVERYONE) { const own = CAST[id].colours.hair, d = R.tints.map((t) => far(t, own)); assert.equal(d.indexOf(Math.min(...d)), OWN_TINT[id], id + ': the place marked in the row is the one nearest to their own'); }
  for (const id of R.pick) { const P = pick(); P.go(id); assert.equal(P.look().tint, null); assert.equal(recipeOf(id, P.look()).colours.hair, CAST[id].colours.hair); assert.ok(!recipeOf(id, P.look()).colours.brows, 'as they are, their brows are as painted'); const at = tintOf(id, P.look()), seen = new Set(); for (let i = 0; i < 11; i++) { P.change('tint', 1); seen.add(P.look().tint); } assert.equal(seen.size, 11); assert.equal(P.look().tint, at);
    assert.equal(P.tint(6), true); assert.equal(P.tint(6), false); assert.equal(P.tint(99), false); for (const what of ['hair', 'tone', 'head']) { P.change(what, 1); assert.equal(P.look().tint, 6, 'changed by the ' + what); } const C = recipeOf(id, P.look()).colours; assert.equal(C.hair, R.tints[6]); assert.equal(C.brows, true); }
});
test('the colour of the hair is kept in the save, yours and your partner\'s; a save of before has none, and nonsense is put right', () => {
  globalThis.localStorage = shelf(); const A = openSave({ rules: RULES }), P = pick(A.who); P.go('s4'); P.tint(4); P.begin('partner'); P.go('s3'); P.tint(9); A.who = P.two(); assert.ok(A.write(isle)); const B = openSave({ rules: RULES }).who; assert.equal(B.me.tint, 4); assert.equal(B.partner.tint, 9);
  const L = { ...B.me }; delete L.tint; assert.equal(tidyLook('s4', L).tint, null); for (const t of [44, -1, 'red', 1.5, {}]) assert.equal(tidyLook('s4', { ...L, tint: t }).tint, null);
});
test('the row of hair colours: every one is a place to press, beside the person or with the window held upright, on the sheet and over nothing else there; only with the hair', async () => {
  const { makePainter } = await import('../src/slidepaint.js'), { SLIDES } = await import('../src/slides.js'), ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : k === 'measureText' ? (s) => ({ width: String(s).length * 26 }) : String(k).startsWith('create') ? () => ({ addColorStop() {} }) : () => {}), set: (t, k, v) => { t[k] = v; return true; } }), sheet = () => ({ getContext: () => ctx }), W = makePainter({ make: sheet });
  for (const beside of [true, false]) for (const tab of ['hair', 'tone', 'head']) { const P = pick(); P.go('s4'); const all = W.paint(sheet(), SLIDES.find((q) => q.picks === 'me'), { look: 'A', pick: { P, picture: () => null, beside, tall: !beside, tab } }), T = all.filter((a) => a.k?.tint !== undefined); if (tab !== 'hair') { assert.equal(T.length, 0, tab); continue; } assert.deepEqual(T.map((a) => a.k.tint), R.tints.map((_, i) => i)); assert.equal(all.filter((a) => a.k?.set === 'hair').length, P.hairs().length);
    for (const a of T) { assert.ok(a.x >= 0 && a.x + a.w <= 1 && a.y >= 0 && a.y + a.h <= 1, 'off the sheet'); assert.ok(a.w * 1600 >= 90 && a.h * 800 >= 100, `${(a.w * 1600).toFixed(0)} by ${(a.h * 800).toFixed(0)}`); for (const b of all) if (a !== b) { const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y); assert.ok(w < 1e-6 || h < 1e-6, `${JSON.stringify(a.k)} over ${JSON.stringify(b.k)}`); } } }
  const t = readFileSync(new URL('../src/picking.js', import.meta.url), 'utf8'); assert.match(t, /k === 'KeyV'\) dress\('tint', d\)/); assert.match(t, /'tint' in k\) \{ if \(P\.tint\(k\.tint\)\) worn\(\); \}/);
});
test('names: ready ones, never your partner\'s; a typed one cleaned, not too long; nothing typed is the one they had', () => {
  const P = pick(); assert.ok(P.names().length === 6 && !P.names().includes('Mara')); P.openNames(); assert.equal(P.page, 'names'); P.name('  Ziggy   the  first of many '); assert.equal(P.look().name, 'Ziggy the fi'); assert.equal(P.page, 'all'); P.go(P.id); assert.equal(P.page, 'one'); P.begin('partner'); assert.equal(P.page, 'all', 'each turn begins with everyone at the table'); P.begin('me'); P.name('<b>'); assert.equal(P.look().name, 'b'); P.name(' .. '); assert.equal(P.look().name, 'Sam');
  for (const [a, b] of [["O\u2019Neil", "O'Neil"], ['Anne-Marie', 'Anne-Marie'], ['\u017bo\u00eb', '\u017bo\u00eb'], ['\u5c0f\u660e', '\u5c0f\u660e'], ['\u{1F600}', null], ['', null], [null, null], ['x'.repeat(40), 'x'.repeat(12)]]) assert.equal(cleanName(a), b);
  for (const b of ['man', 'woman']) for (const n of R.ready[b]) assert.equal(cleanName(n), n);
});
const shelf = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; }, isle = { at: { x: 1, y: 2, z: 3 }, hour: 9 };
test('the save keeps who you both are, your names, titles and looks', () => {
  globalThis.localStorage = shelf(); const A = openSave({ rules: RULES }), P = pick(A.who); P.go('s4'); P.change('hair', 1); P.tone(6); P.name('Dot'); P.begin('partner'); P.go('s3'); P.change('head', 1); A.who = P.two(); assert.equal(A.you, 'woman'); assert.ok(A.write(isle));
  const B = openSave({ rules: RULES }); assert.deepEqual(B.who, P.two()); assert.equal(B.you, 'woman'); assert.equal(B.who.me.name, 'Dot'); assert.equal(B.who.me.title, 'Doctor'); assert.equal(B.who.partner.id, 's3');
  // (?you= asks for a body: kept if it is theirs already)
  assert.equal(openSave({ rules: RULES, you: 'woman' }).who.me.id, 's4'); const C = openSave({ rules: RULES, you: 'man' }).who; assert.equal(C.me.id, 'sam'); assert.equal(C.partner.id, 'mara'); const N = openSave({ rules: RULES, fresh: true }).who; assert.equal(N.me.id, 'sam');
});
test('a save of before there was a choice opens as the two there were; nonsense in one is put right', () => {
  for (const [you, me, partner] of [['man', 'sam', 'mara'], ['woman', 'mara', 'sam']]) { const m = globalThis.localStorage = shelf(), A = openSave({ rules: RULES, you }); A.write(isle); const raw = JSON.parse(m.getItem(KEY)); for (const r of raw.riders) { assert.equal(r.look.you, you); r.look = { you }; } m.setItem(KEY, JSON.stringify(raw)); const T = openSave({ rules: RULES }).who; assert.equal(T.me.id, me); assert.equal(T.partner.id, partner); }
  const T = tidyTwo({ me: { id: 's1', name: 'x' }, partner: { id: 'nobody' } }); assert.equal(T.me.id, 'sam'); assert.equal(T.partner.id, 'mara'); const U = tidyTwo({ me: { id: 's5', name: 7, head: 't2', hair: 'mohawk', tone: 44 }, partner: { id: 's5' } }); assert.deepEqual(U.me, { id: 's5', ...tidyLook('s5', null) }); assert.equal(U.partner.id, 'sam'); assert.equal(FIRST.woman, 'mara');
});
test('the pictures made beforehand are of these people as they are now (node mathozoic-island/tools/portraits.mjs)', () => {
  const at = (f) => new URL('../assets/who/' + f, import.meta.url); assert.deepEqual(JSON.parse(readFileSync(at('who.json'), 'utf8')), JSON.parse(JSON.stringify(madeOf()))); assert.ok(existsSync(at('all.webp'))); for (const id of R.pick) for (const h of R.heads[CAST[id].body]) assert.ok(existsSync(at(`${id}_${h}.webp`)), id + ' with ' + h);
});

// ── where the view goes ──
const headAt = (id) => leansBack(CAST[id], faceOf(id, SEATS), CAST[id].stand ? 0 : SEATS[CAST[id].seat].heading), posts = (...no) => [...EVERYONE.filter((id) => !no.includes(id)).map((id) => ({ id, head: headAt(id), faces: 0, low: CAST[id].stand ? 0 : 0.4 })), ...SEATS.map((s, i) => [s, i]).filter(([, i]) => !EVERYONE.some((id) => CAST[id].seat === i)).map(([s]) => ({ chair: true, head: [s.at[0], 1, s.at[2]] }))], who = (id) => ({ head: headAt(id), faces: SEATS[CAST[id].seat].heading }), SHAPES = [21 / 9, 16 / 9, 3 / 2, 4 / 3, 1.05, 3 / 4, 0.46];
test('the screen\'s place, written down so that the start need not fetch the projector\'s file for it, is the projector\'s own', () => { const t = /PICTURE = (\{[^}]+\})/.exec(readFileSync(new URL('../../labs/wormhole/projector.js', import.meta.url), 'utf8'))[1]; assert.deepEqual(PICTURE, JSON.parse(t.replace(/([xyz]):/g, '"$1":'))); });
test('each of them can be gone up to, whatever the window\'s shape: their face large, the whole screen beside it or over it, nobody before either', () => {
  for (const a of SHAPES) for (const id of R.pick) { const V = viewOf({ who: who(id), others: posts(id), aspect: a }), as = `${id} at ${a.toFixed(2)}`; assert.ok(V, as); assert.ok(V.face > (a < 1 ? 0.09 : a < 1.2 ? 0.12 : 0.16), `${as}: a face ${V.face.toFixed(2)} of the height`); assert.ok(V.wide > (a < 0.6 ? 0.85 : a < 1 ? 0.5 : 0.35), `${as}: the screen ${V.wide.toFixed(2)} of the width`); assert.ok(Math.abs(turnOf(who(id), V.eye)) <= LOOKS_BEST.turns + 1e-9);
    // (held upright, those in the way are left out of the picture, table.js: people, never a chair; beside each other, nobody is)
    if (a > 1) assert.ok(!V.out, as); for (const o of posts(id)) if (!V.out?.includes(o.id) || o.chair) { assert.ok(clearOf(V.eye, [headAt(id)[0], headAt(id)[1] + 0.05, headAt(id)[2]], o) > 0, `${as}: ${o.id || 'a chair'} is in the way`); for (const p of WRITTEN) assert.ok(clearOf(V.eye, p, o) > 0, `${as}: ${o.id || 'a chair'} is before the screen`); } }
});
test('no plant grows out of anybody\'s hair: the view goes where its leaves are beside the head or hidden by it', () => {
  const conf = readFileSync(new URL('../../labs/wormhole/rooms/conf.js', import.meta.url), 'utf8'); for (const P of PLANTS) assert.ok(new RegExp(`P\\('confPlant', ${P.at[0]}, ${P.at[1].toFixed(1)}`).test(conf), 'a plant stands at ' + P.at);
  for (const a of SHAPES) for (const id of R.pick) { const V = viewOf({ who: who(id), others: posts(id), aspect: a }); assert.ok(leavesAt(V.eye, headAt(id)) < 0.3, `${id} at ${a.toFixed(2)}: ${leavesAt(V.eye, headAt(id)).toFixed(2)}`); }
});
test('whoever the view rests with is drawn whole, the one whose own chair it has just left too (held upright it goes straight from their eyes to them)', () => {
  for (const a of SHAPES) for (const id of R.pick) { const V = viewOf({ who: who(id), others: posts(id), aspect: a }), H = headAt(id), d = Math.hypot(V.eye[0] - H[0], V.eye[1] - H[1], V.eye[2] - H[2]); assert.equal(seenFrom(d, 0), 1, `${id} at ${a.toFixed(2)}: ${d.toFixed(2)} m off`); }
  assert.ok(SEEN.gone[0] <= LOOKS_BEST.near);                                                   // (no view of someone is nearer than that)
  assert.equal(seenFrom(0.3, 1), 0); assert.equal(seenFrom(SEEN.own[1], 1), 0); assert.equal(seenFrom(SEEN.own[0], 1), 1);      // (just out of their own eyes: not until it is well off)
  assert.ok(seenFrom(1.05, 1) < 1 && seenFrom(1.05, 0.5) > seenFrom(1.05, 1) && seenFrom(1.05, 0) === 1); assert.ok(SEEN.mine > 0.3 && SEEN.mine <= 1.2);     // (it gives way while the view is on its way, not long after it has come to rest)
});
test('no way from one to the next goes through anyone', () => {
  const a = 16 / 9, V = Object.fromEntries(R.pick.map((id) => [id, viewOf({ who: who(id), others: posts(id), aspect: a })])), all = viewOfAll({ heads: R.pick.map(headAt), aspect: a }), seat = screenFrom(SEAT.eye, a);
  const goes = (p, q, no, as) => { const W = wayTo(p.eye, q.eye, posts(...no)); assert.ok(W.near > -0.02, `${as}: ${W.near.toFixed(2)}`); }; goes(seat, all, ['sam'], 'from the seat to everyone'); for (const id of R.pick) { goes(all, V[id], [], 'to ' + id); for (const q of R.pick) if (q !== id) goes(V[id], V[q], [], `${id} to ${q}`); const C = fromSeat({ who: who(id), others: posts(id), aspect: a }); assert.ok(C.near > 0, `${id}: someone is before the screen from their own chair`); goes(V[id], C, [id], id + ' to their own chair'); }
});
test('up from the table: every chair\'s way out keeps off the table, the other chairs and whoever still sits, and your partner\'s goes on to the door', () => {
  const off = (p, i) => { assert.ok(p[0] < TABLE.x[0] - 0.2 || p[0] > TABLE.x[1] + 0.2 || p[1] < TABLE.z[0] - 0.2 || p[1] > TABLE.z[1] + 0.2, `chair ${i}: at the table, ${p}`); for (const [k, s] of SEATS.entries()) if (k !== i) assert.ok(Math.hypot(p[0] - s.at[0], p[1] - s.at[2]) > 0.5, `chair ${i}: ${p} is ${Math.hypot(p[0] - s.at[0], p[1] - s.at[2]).toFixed(2)} from chair ${k}`); };
  for (const id of R.pick) { const i = CAST[id].seat, G = GETS_UP[i], s = SEATS[i], a = [s.at[0] + Math.sin(s.heading) * UP.before, s.at[2] + Math.cos(s.heading) * UP.before]; let p = a; for (const q of [...G.out, G.stand, ...wayFrom(i)]) { const from = q === wayFrom(i)[0] ? G.out.at(-1) : p; for (let k = 1; k <= 8; k++) off([from[0] + (q[0] - from[0]) * k / 8, from[1] + (q[1] - from[1]) * k / 8], i); p = q; } assert.equal(Math.sign(G.stand[0]), Math.sign(s.at[0])); }
});
test('every body anyone here wears is packed as three r158 unpacks it (glTF\'s own packing, version 0): a newer packer\'s file stops the whole start', async () => {
  const fs = await import('node:fs'), dir = new URL('../../pi-nebula/assets/crew/', import.meta.url); let n = 0;
  for (const f of fs.readdirSync(dir).filter((q) => q.endsWith('.glb'))) { const b = fs.readFileSync(new URL(f, dir)), l = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + l)); for (const v of j.bufferViews || []) { const x = v.extensions?.EXT_meshopt_compression; if (!x) continue; n++; const head = b[28 + l + (x.byteOffset || 0)]; assert.ok(x.mode === 'ATTRIBUTES' ? head === 0xa0 : head === 0xe0 || head === 0xe1 || head === 0xd0 || head === 0xd1, `${f}: ${x.mode} begins with ${head.toString(16)}`); } }
  assert.ok(n > 100, 'streams looked at: ' + n);
});
test('where the way out is narrow is said: from every chair it goes through there, and nobody gets up, stands or waits at the window in it', () => {
  for (const id of R.pick) { const s = CAST[id].seat, way = [...wayFrom(s), [0, -11], [0, -8]]; assert.ok(way.some(([x, z]) => narrow(x, z)), id); for (const p of [...GETS_UP[s].out, GETS_UP[s].stand]) assert.ok(!narrow(...p), id + ' at ' + p); } assert.ok(!narrow(0, -8) && !narrow(0, 7.5));
});
test('everyone at the table has stood calmly for a moment before their small moves are made: from that the kit reads which way a palm lies', () => {
  const p = readFileSync(new URL('../src/people.js', import.meta.url), 'utf8'); assert.equal(p.split('addMoves(c)').length - 1, 1); assert.match(p, /const standing = \(c\) => \{ c\.play\(STAND, \{ fade: 0 \}\); c\.update\(0\); return addMoves\(c\); \};/);
});
// (the screen makes what is thrown on it darker, the darkest most: the pictures are made lighter by as much, never two shades into one, never past white)
test('a picture is made lighter before it is put on the screen: what is dark by most, white as it was, what cannot be seen left alone', async () => {
  const { LIT, lighter } = await import('../src/pictures.js'); assert.equal(LIT.length, 256); assert.equal(LIT[0], 0); assert.equal(LIT[255], 255);
  for (let c = 1; c < 256; c++) { assert.ok(LIT[c] >= LIT[c - 1] && LIT[c] >= c, c + ' -> ' + LIT[c]); assert.ok(LIT[c] - LIT[c - 1] <= 4, 'no step in a shade: ' + c); }
  assert.ok(LIT[29] / 29 > 1.6 && LIT[200] / 200 < 1.1); assert.deepEqual([...lighter(new Uint8ClampedArray([29, 0, 255, 255, 29, 29, 29, 0]))], [LIT[29], 0, 255, 255, 29, 29, 29, 0]);
});
test('a small picture takes the hair\'s colour: the light is taken back through the lens and sent again without loss, black hair stays, the brows\' share is the crew kit\'s own, skin is left alone', async () => {
  const { before, through, dye, browOf, hex } = await import('../src/pictures.js'), kit = readFileSync(new URL('../../pi-nebula/kit/crew.js', import.meta.url), 'utf8'), own = readFileSync(new URL('../src/pictures.js', import.meta.url), 'utf8'), num = (t) => ['light', 'from', 'to'].map((k) => +new RegExp('FACE_HAIR = \\{[^}]*\\b' + k + ': ([0-9.]+)').exec(t)[1]); assert.deepEqual(num(own), num(kit));
  for (const p of [[0.02, 0.01, 0.01], [0.2, 0.15, 0.1], [0.5, 0.45, 0.4], [0.7, 0.3, 0.2]]) { const q = through(before([...p])); for (let i = 0; i < 3; i++) assert.ok(Math.abs(q[i] - p[i]) < 0.006, `${p} -> ${q}`); }
  const d = Uint8ClampedArray.from([30, 26, 24, 255, 180, 130, 110, 255]), T = Uint8ClampedArray.from([90, 90, 90, 255, 0, 0, 0, 255]), W = new Uint8ClampedArray(8), dyed = (h) => [...dye(d.slice(), T, W, hex(h))]; const black = dyed(R.tints[0]), blond = dyed(R.tints[6]), blue = dyed(R.tints[9]); assert.deepEqual(blond.slice(4), [...d.slice(4)], 'skin'); assert.ok(black[0] < 60); assert.ok(blond[0] > black[0] + 40 && blond[0] > blond[2]); assert.ok(blue[2] > blue[0] + 10); assert.ok(browOf(hex(R.tints[6]))[0] < hex(R.tints[6])[0], 'brows are darker than blond hair');
});
