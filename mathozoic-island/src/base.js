// PLANNING THE BASE: P (or the Plan tab on what you carry) and everything stops; the view goes up over the lab (above.js), and fences are drawn there as light, post to post, on the
// Hologram UI Lab's own planning screen (labs/holo-ui/plan.js); P, Esc or Done and it comes down to where it was, and the island goes on. The plan itself is plans.js's; on foot it
// stands there as light, and build.js puts the wood into it. main.js asks for this file once you are out, never before.
//   const B = await makeBase({ ... })     B.step(dt) -> true: this frame was planning, nothing else is to be stepped     B.draw(renderer)  after everything else
//   B.open, B.toggle(), B.plans, B.plan (the screen), B.above, B.build, B.plain() for the save
import { makePlan, SHADE } from '../../labs/holo-ui/plan.js?v=19';
import { UNIT, spotOf } from '../../labs/holo-ui/unit.js?v=1';
import { Panel, HU, LIGHT } from '../../labs/holo-ui/holo.js?v=10';
import { drawFrame, drawButton, glow, INK } from '../../labs/holo-ui/frame.js?v=1';
import { write, widthOf, fitted } from '../../labs/holo-ui/type.js?v=4';
import { makeOver } from '../../labs/holo-ui/over.js?v=12';
import { count, bestTool, long } from '../../labs/holo-ui/logic.js?v=9';
import * as THREE from 'three';
import { stepOf } from './step.js?v=4';
import { RULES } from './rules.js?v=13';
import { makePlans, TIERS, REACH, tierOf, eachOf, handy, rankOf, betterOf } from './plans.js?v=13';
import { makeAbove } from './above.js?v=18';
import { makeBuild } from './build.js?v=27';
import { hides, nameOf } from './fencesum.js?v=20';
import { tooThick } from './reach.js?v=22';
import { ghost } from './light.js?v=4';
import { aside as beside, edgeOf } from './names.js?v=1';
import { dark } from './powersum.js?v=7';

const DRAG = { mouse: 5, touch: 11 }, TAP = 600, WAIT = 4, FOLD = 0.3, TAGS = 5, GATES = 5, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), metres = (v) => v.toFixed(1) + ' m', nextFrame = () => new Promise((r) => requestAnimationFrame(r));
export async function makeBase(o) {
  const frame = () => (o.unseen?.() ? Promise.resolve() : nextFrame());          // (a part at a time only while somebody looks on: behind the slide of a saved game what you built waits for this)
  const { scene, camera, renderer, canvas, input, carry, gather, signs, sounds, view, me, partner, name, isle, lab, may, indoors, player, saved = () => {}, aside = () => false, had = null, given = null, look = null } = o;
  const plans = makePlans({ fence: isle.fence, lab: { x: lab.x, z: lab.z, r: lab.r, door: [lab.x + lab.out[0] * 17, lab.z + lab.out[1] * 17] }, near: () => [me.pos.x, me.pos.z], saved: had });
  const above = makeAbove({ scene, camera, isle: () => isle, look: look || RULES.plan.look, lab, home: () => [me.pos.x, me.pos.z] }), hud = new THREE.Scene(); let W = 0, H = 0, on = false, want = 0, fold = 0, tool = null, hot = null, extra = false /* (the third page, More, is open) */, menu = null /* (the little page at a wall: below) */, need = plans.need(), secret = new Set(), blocked = '', touched = false;
  const heard = (n, at) => sounds.play(n, at ? { at } : {});
  // WHAT THERE IS FOR IT: what you carry, and what lies in the crates that count for a piece still to build (as build.js takes it; stations.js hands the crates over: B.stores). Twenty logs lay in the crate beside the fence and the page said "45 more logs to gather"
  let stores = null, lie = [], lieAt = -9; const crates = () => { if (!stores?.crates) return lie; const now = performance.now(); if (now - lieAt > 500) { lieAt = now; let P = plans.all().filter((p) => !p.off && (!p.built || p.to)); if (!P.length) P = plans.all().filter((p) => p.built); const k = Math.ceil(P.length / 30) || 1, L = new Set(); for (let i = 0; i < P.length; i += k) for (const c of stores.crates([(P[i].a[0] + P[i].b[0]) / 2, (P[i].a[1] + P[i].b[1]) / 2])) L.add(c); lie = [...L]; } return lie; };
  const have = (id) => handy(id, (q) => crates().reduce((n, c) => n + count(c.box, q), count(carry.inv, q)));
  // (how far the child has got: step.js)
  const grade = () => { try { return stepOf(player); } catch (_) { return 0; } };

  // ── whose lines these are, and what the panel says of them (labs/holo-ui/plan.js: a book) ──
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
  // (what there is too little of for all of it: [[id, how many more], ...])
  const short = () => Object.entries(need.left.of).map(([id, n]) => [id, n - have(id)]).filter((q) => q[1] > 0);
  function sayOf() {
    const click = input.touch ? 'Tap' : 'Click', own = mine(); if (own) return own.say(click); if (extra) return 'Pick one to build'; if (tool === 'gate') return click + ' where the gate goes'; if (menu || hot) return menu ? 'What to do with this wall' : click + ' to change this wall'; const bad = blockers(), no = bad.filter((b) => b.no), trees = bad.filter((b) => b.kind === 'tree').length, stones = bad.length - trees;
    if (plans.said === 'small') return 'Small gate: no big animals'; if (plans.said === 'none') return 'Make it bigger, for a gate';
    if (no.length) return no[0].kind === 'tree' ? (no[0].wood ? 'Too thick: move the post' : "Can't cut it: move the post") : 'Too big: move the post'; if (bad.length) return [trees && plural(trees, 'tree', 'trees'), stones && plural(stones, 'boulder', 'boulders')].filter(Boolean).join(', ') + ' in the way';
    if (need.barred.length) { const w = need.barred[0].why[0]; return w === 'water' ? 'Too deep for a post' : w === 'cliff' ? 'Too steep for a fence' : w === 'building' ? 'A building is in the way' : 'No fence can stand there'; }
    if (!plans.any) return click + ' where a post goes'; if (plans.now) return plans.now.points.length < 2 ? 'Now the next post' : plans.now.points.length > 2 && plans.cursor?.first ? click + ' to close the ring' : input.touch ? 'Next post, or Done' : 'Next post. Right click ends it'; if (!need.left.pieces) return click + ' a wall to change it'; const [m] = short(); return secret.has('logs') ? `Bring ${nameOf(Object.keys(need.left.of)[0])} to it to build` : m ? `${plural(m[1], 'more ' + nameOf(m[0], 1), 'more ' + nameOf(m[0]))} to gather` : 'You have all it takes';
  }
  // (another part of the game's own tool on what stands, wire.js: { id, word() its button or null, say(click), at(p) -> { run, ns } | null, click(p) -> true if it did something, rows() })
  const tools = [], mine = () => tools.find((q) => q.id === tool);
  const book = {
    tools, get closed() { return false; }, get points() { return plans.now ? plans.now.points : []; }, get need() { return need; },
    point(p) { const own = mine(); if (own) { plans.point(null); hot = (p && own.at(p)) || null; return; } if (extra) { plans.point(null); hot = null; return; } if (tool) { plans.point(null); const t = p && plans.at(p, (q) => !q.built && !q.gate); hot = t ? { run: t.run, ns: plans.gateAt(t.run, t.piece.n, p)?.ns || [] } : null; return; } const t = menu || wallAt(p && under); hot = t && { run: t.run, ns: standing(t).map((q) => q.n) }; plans.point(t ? null : p, input.touch); },
    click(p, touch) {
      const own = mine(); if (own) { if (own.click(p)) { heard('post marked'); hot = null; saved(); } return; } if (extra) return;
      if (tool === 'gate') { const t = plans.at(p, (q) => !q.built && !q.gate); if (t && plans.gate(t.run, t.piece.n, p)) { heard('post marked'); tool = null; hot = null; saved(); } return; }
      const t = wallAt(under); if (t) { openMenu(t); return; }
      const did = plans.click(p, { touch }); if (did === 'ring') heard('ring closes'); else if (did === 'post') heard('post marked'); if (did) saved();
    },
    end() { if (!tool && !extra && plans.end()) { heard('post marked'); saved(); } },
    press(id) { if (id.startsWith('tier:')) { tool = hot = null; plans.choose(id.slice(5)); saved(); } else if (id === 'gate' || tools.some((q) => q.id === id)) { tool = tool === id ? null : id; hot = null; plans.point(null); } else { tool = hot = null; if (id === 'undo') plans.undo(); else if (id === 'clear') plans.clear(); saved(); } },
    light() { need = plans.need(); lieAt = -9; secret = gather.math ? hides(plans.runs, grade(), have('wood')) : new Set(); if (on) mark(); return plans.light(SHADE, hot); },
    // THE PANEL'S OWN LIST: rows of [name, need, have, short], buttons of [id, word, 'off' | 'on' | '']. What the fence is made of comes first; whoever adds something of their own puts it in here
    face() {
      // (THE THIRD PAGE, More: what is no fence and no building, each with what it is for. The game's maker, of a panel where it stood among the kinds of fence: "Like 'Wire', what is that? Is it a type of fence?"
      //  tools: each { id, name, lines, word() null while it cannot be had, why() the reason, face() or rows() what it takes })
      if (extra) { const own = mine(), f = own?.face?.(), L = tools.filter((q) => q.word() || q.why); return { title: 'More to build', cards: L.map((q) => ({ id: q.id, name: q.name, lines: q.word() ? q.lines : [q.lines[0], q.why()], state: !q.word() ? 'off' : tool === q.id ? 'on' : '' })), heads: ['need', 'have'], rows: f ? [['Length', f.long, null], ...f.rows] : own?.rows?.() || [], say: sayOf(), buttons: [] }; }
      const left = need.left.of, ids = Object.keys(left), stands = need.built.pieces > 0, each = eachOf(plans.made), rows = []; if (stands) rows.push(['Built', metres(need.built.length), null]); rows.push(['Each 2 m', each.n, null]);
      for (const id of ids.length ? ids : [each.id]) { const n = left[id] || 0, hide = secret.has('logs'); rows.push([capital(nameOf(id)), hide ? '?' : n, have(id), n > have(id) && !hide]); }
      const B = [...TIERS.map((t) => ['tier:' + t.look, t.word, plans.made === t.look ? 'on' : '']), ['gate', 'Gate', tool === 'gate' ? 'on' : need.left.pieces ? '' : 'off'], ['undo', 'Undo', plans.canUndo ? '' : 'off'], ['clear', 'Clear', plans.canClear ? '' : 'off'], ['snap', 'Snap'], ['done', 'Done']];
      return { title: tierOf(plans.made).title, long: secret.has('length') ? '? m' : metres(need.length), heads: ['need', 'have'], rows, say: sayOf(), buttons: B, across: 4, sets: [['Build it from', 3, TIERS.map((t) => 'tier:' + t.look)], ['Draw', 2, ['gate', 'undo', 'clear', 'snap']], ['', 1, ['done']]] };
    },
  };
  // (what stands and could be made of something better: labs/dino/fence.js LOOKS tier, in TIERS' order)
  const best = () => betterOf(plans.made), can = (q) => q.built && q.look !== 'rails' && rankOf(q.look) < rankOf(best()) && !q.to, some = (f) => plans.runs.some((R) => R.pieces.some(f)), capital = (t) => t[0].toUpperCase() + t.slice(1);
  // ── A WALL THAT STANDS, CLICKED ── a little page beside it: what can be done with that very wall. The game's maker had "Take down" on the panel and thought he was still only planning: "if it is actually
  // going to destroy my wall then it needs a confirmation popup". sure(): the same page, asking
  const standing = (t) => plans.side(t.run, t.n).map((n) => t.run.pieces[n]).filter((q) => q.built); let under = null;
  function wallAt(p) { if (!p || extra || second || tool || plans.now) return null; const d = input.touch ? REACH.touch : REACH.post; if (plans.runs.some((R) => R.points.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < d))) return null; /* (at its end or its corner a new line begins) */ const t = plans.at(p, (q) => q.built); return t && { run: t.run, n: t.piece.n, piece: t.piece, p }; }
  const backOf = (L) => { const of = {}; for (const q of L) { const e = eachOf(q.look); of[e.id] = (of[e.id] || 0) + e.n * q.bays; } return Object.entries(of).map(([id, n]) => `${Math.floor(n * RULES.plan.back)} ${nameOf(id, n)}`).join(' and '); }, longOf = (L) => metres(L.reduce((s, q) => s + Math.hypot(q.b[0] - q.a[0], q.b[1] - q.a[1]), 0));
  function openMenu(t) {
    const L = standing(t), up = L.filter(can), off = L.filter((q) => q.to), to = best(), e = eachOf(to), word = to === 'iron' ? 'iron' : 'stone', items = [['from', 'New fence from here', 'It starts at this post.']]; if (off.length) items.push(['better', 'Leave it as it is', `No ${word} for it after all.`]); else if (up.length) { const n = up.reduce((s, q) => s + e.n * q.bays, 0); items.push(['better', `Make it ${word}`, `Takes ${n} ${nameOf(e.id, n)}.`]); }
    items.push(['down', 'Take it down', `You get ${backOf(L)} back.`]); menu = { ...t, title: tierOf(t.piece.look).title, long: longOf(L), items }; showMenu();
  }
  // (sure({ title, lines, yes }, then): asked where the pointer was)
  function sure(q, then) { menu = { ...(menu || {}), p: menu?.p || under, title: q.title, long: '', lines: q.lines, items: [['yes', q.yes], ['x', 'Keep it']], then }; showMenu(); }
  const MENU = { w: 236, top: 40, item: 46, step: 52, yes: 38 }, asks = new Panel({ s: 1, w: MENU.w, h: 200, depth: false, order: 78, items: false, draw: (g, P) => {
    if (!menu) return; const w = P.w; drawFrame(g, 0, 0, w, P.h, { cut: [14, 8, 14, 8], inner: 0, grid: 0, line: 1.4, film: 0.86 }); write(g, menu.title, 16, 26, fitted(menu.title, 13, w - (menu.long ? 104 : 48)), { colour: '#ffffff' }); if (menu.long) write(g, menu.long, w - 40, 26, 10.5, { align: 'right', colour: INK.soft }); const hx = P.hit('menu:x', w - 34, 4, 32, 32, { act: 'menu:x' }); for (const s of [-1, 1]) { g.beginPath(); g.moveTo(w - 24, 21 - 5 * s); g.lineTo(w - 14, 21 + 5 * s); glow(g, hx ? 2 : 1.3, INK.hot, 0.5); }
    let y = MENU.top; for (const t of menu.lines || []) { write(g, t, 16, y + 11, fitted(t, 10.5, w - 32), { colour: INK.text }); y += 17; } if (menu.lines) y += 8; menu.items.forEach(([id, t, line]) => { const h = line ? MENU.item : MENU.yes, hot = P.hit('menu:' + id, 12, y, w - 24, h, { act: 'menu:' + id }); drawButton(g, 12, y, w - 24, h, hot ? 'hot' : ''); if (line) { write(g, t, 25, y + 19, fitted(t, 12, w - 54), { colour: '#ffffff' }); write(g, line, 25, y + 35, fitted(line, 9.5, w - 50), { colour: INK.text }); } else write(g, t, w / 2, y + 24, 12, { align: 'center', colour: '#ffffff' }); y += h + 6; }); } }); asks.speed = 7; hud.add(asks.group);
  function showMenu() { const n = menu.lines ? menu.lines.length * 17 + 8 : 0; asks.size(MENU.w, MENU.top + n + menu.items.reduce((s, q) => s + (q[2] ? MENU.item : MENU.yes) + 6, 0) + 8); asks.dirty = true; asks.setHot(null); asks.show(true); heard('post marked'); }
  function shutMenu() { if (!menu) return false; menu = hot = null; asks.show(false); return true; }
  function chosen(id) {
    const m = menu; if (!m) return; if (id === 'down') { const L = standing(m); sure({ title: 'Take this wall down?', lines: ['You have built it already.', `You get ${backOf(L)} back.`], yes: 'Take it down' }, () => takeDown({ run: m.run, piece: m.run.pieces[m.n] })); return; } shutMenu();
    if (id === 'yes') m.then(); else if (id === 'better') { plans.better(m.run, m.n, best()); heard('post marked'); saved(); } else if (id === 'from') { const q = m.piece, d = (a) => Math.hypot(a[0] - m.p[0], a[1] - m.p[1]); if (plans.click(d(q.a) < d(q.b) ? q.a : q.b)) { heard('post marked'); saved(); } }
  }
  // (it stays beside its wall as the view moves, and on the screen)
  function placeMenu() { if (!menu || !menu.p) return; const [x, y] = flat2(menu.p[0], menu.p[1]), w = asks.w / 2 + 8, h = asks.h / 2 + 8, right = W < 700 ? W / 2 - w : Math.max(w - W / 2, W / 2 - (second ? 290 : plan.panel.w + 40) - w), low = W < 700 ? Math.min(H / 2 - h, -H / 2 + (second ? second.page.h : plan.panel.h) + 60 + h) : h - H / 2; asks.group.position.set(W < 700 ? 0 : clamp(x + (x + 2 * w > right + w ? -w - 14 : w + 14), w - W / 2, right), clamp(y, low, H / 2 - h), 0); }
  await frame();          // (made a part at a time: you are walking out of the door meanwhile)
  let hung = null, second = null; const A = { scene, hud, get touch() { return input.touch; }, go() { shut(); } }, plan = makePlan(A, { heightAt: (x, z) => isle.heightAt(x, z), grid: above.grid, have, most: 2600, tags: 28, rings: 160, book: {
    // ── THE PANEL'S SECOND PAGE, "Build" (placing.js, hung in by stations.js once it is there): while it is open the pointer, the panel and what is said are its; the fences drawn stay to be seen ──
    get closed() { return book.closed; }, get points() { return second ? [] : book.points; }, get need() { return need; }, point(p, s) { (second || book).point(p, s ?? input.touch); }, click(p, t, s) { (second || book).click(p, t, s); }, face: (tall) => book.face(tall),
    press(id) { if (id.startsWith('menu:')) { chosen(id.slice(5)); return; } shutMenu(); if (!id.startsWith('tab:')) { (second || book).press(id); return; } if (second) second.leave(); tool = hot = null; plans.point(null); second = hung && id === 'tab:build' ? hung : null; extra = id === 'tab:more'; if (second) second.enter(); else blocked = '-'; heard('post marked'); },
    light: () => (second || extra ? { ...plans.light(SHADE, second ? null : hot), corners: [], sides: [] } : book.light()),
  } }); const pages = () => [...(menu ? [asks] : []), ...(hung ? [hung.tabs, second ? second.page : plan.panel] : [plan.panel])];

  // ── what is in the way ── each marked where it stands, and said: this tree, this boulder, and whether you can clear it
  function blockers() {
    const ids = new Set(need.barred.flatMap((p) => p.ids || [])), out = []; if (!ids.size) return out; const axe = bestTool(carry.inv, 'axe') || 'axe', look = (q, kind) => { if (!ids.has(q.id) || out.some((b) => b.id === q.id)) return; const no = kind === 'tree' ? !q.wood || tooThick({ kind: 'tree', r: q.r }, axe) : q.site || (q.size != null && (q.size < RULES.stone.least || q.size > RULES.stone.most)); out.push({ id: q.id, kind, no, x: q.x, z: q.z, wood: q.wood !== false }); };
    for (const p of need.barred) { if (!(p.ids || []).some((id) => !out.some((b) => b.id === id))) continue; const N = isle.near((p.a[0] + p.b[0]) / 2, (p.a[1] + p.b[1]) / 2, 6); for (const t of N.trunks) look(t, 'tree'); for (const t of N.fallen) look({ ...t, wood: true, r: 0 }, 'tree'); for (const b of N.boulders) look(b, 'boulder'); }
    return out;
  }
  const tags = Array.from({ length: TAGS + GATES }, () => { const T = { text: '', at: null }; T.P = new Panel({ w: 170, h: 26, depth: false, order: 36, draw: (g, P) => { drawFrame(g, 0, 0, P.w, P.h, { cut: [8, 0, 8, 0], inner: 0, grid: 0, line: 1.1, film: 0.72 }); write(g, T.text, P.w / 2, 18, 11, { align: 'center', colour: '#ffffff' }); } }); T.P.speed = 6; above.group.add(T.P.group); return T; });
  // THE LAB'S OWN PLACE from above: a ring of light at the foot of its wall, broken at its door, and the word there. Its roof hides both, and a fence that ends at its wall seemed to end on the roof
  const foot = new THREE.Mesh(new THREE.RingGeometry(lab.r + 0.06, lab.r + 0.3, 120, 1, 0, Math.PI * 2).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: { uK: above.U.uK, uDoor: { value: new THREE.Vector2(...lab.out) } }, ...LIGHT, depthTest: false, vertexShader: 'varying vec2 vD; void main() { vD = normalize( position.xz ); gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }', fragmentShader: 'uniform float uK; uniform vec2 uDoor; varying vec2 vD; void main() { float d = dot( vD, uDoor ); if ( d > 0.9925 ) discard; float k = uK * mix( 0.42, 1.0, step( 0.9885, d ) ); gl_FragColor = vec4( vec3( 0.55, 0.86, 1.0 ) * k, k * 0.6 ); }' })); foot.position.set(lab.x, lab.y + 0.12, lab.z); foot.renderOrder = 11; foot.visible = false; above.group.add(foot);
  const doorAt = [lab.x + lab.out[0] * (lab.r + 0.6), lab.z + lab.out[1] * (lab.r + 0.6)]; { const T = tags[TAGS + GATES - 1]; T.text = 'Door'; T.at = doorAt; T.P.size(58, 26); }
  function mark() {
    // (a gate from above is a line like the rest: it says what it is)
    { const L = plans.all().filter((p) => p.gate && !p.off).slice(0, GATES - 1); for (let i = 0; i < GATES - 1; i++) { const T = tags[TAGS + i], p = L[i]; T.at = p ? [(p.a[0] + p.b[0]) / 2, (p.a[1] + p.b[1]) / 2] : null; T.text ||= 'Gate'; if (T.P.w !== 58) T.P.size(58, 26); } }
    const L = blockers(), key = L.map((b) => b.id + (b.no ? '!' : '')).join(); if (key === blocked) return; blocked = key; above.bar(L); const [cx, cz] = [above.S.x, above.S.z], near = L.sort((a, b) => Math.hypot(a.x - cx, a.z - cz) - Math.hypot(b.x - cx, b.z - cz));
    tags.slice(0, TAGS).forEach((T, i) => { const b = near[i]; T.at = b ? [b.x, b.z] : null; if (!b) return; const t = b.kind === 'tree' ? (!b.wood ? 'Cannot be cut' : b.no ? 'Too thick for your axe' : 'Tree in the way') : b.no ? 'Too big to split' : 'Boulder in the way'; if (t !== T.text) { T.text = t; T.P.size(widthOf(t, 11) + 30, 26); T.P.dirty = true; } });
  }

  // ── taking down ── a built side, its logs (or its stones) back up the beam; what does not fit lies there
  function takeDown(t) {
    const { back, pieces, at } = plans.down(t.run, t.piece.n); if (!pieces.length) return; hot = null; const y = (x, z) => isle.heightAt(x, z) + 0.6, spots = at.map(([x, z]) => [x, y(x, z), z]); pieces.forEach((n, i) => later(i * 0.09, () => heard('piece down', new THREE.Vector3(...spots[i]))));
    for (const id in back) { const n = Math.floor(back[id] * RULES.plan.back); if (!n) continue; const { left } = carry.take(id, n, spots, { spread: [1.4, 0.4, 1.4], secs: Math.min(3, 0.4 + n * 0.16) }); if (left) { const m = at[at.length >> 1]; carry.ground.put(id, left, m[0], m[1]); } } saved();
  }
  const soon = []; const later = (s, f) => soon.push([s, f]);

  // ── up and down ──
  let still = 0, readied = false, folding = 0;          // (folding: what you carry folds away as the eye rises, for its board hung in the air for as long as you planned)
  function firstFence() { readied = true; const [x, z] = [lab.x + lab.out[0] * 20, lab.z + lab.out[1] * 20], id = isle.fence.lay({ points: [[x, z], [x + 2, z]] }); if (id) isle.fence.forget(id); }
  const buttons = (v) => { for (const id of ['eyes', 'bag', 'menu']) { const b = document.getElementById(id); if (b) b.style.display = v ? '' : 'none'; } };
  function begin() {
    want = 0; on = true; touched = false; folding = 1.2; gather.letGo(); gather.sign = null; carry.show(false); carry.map?.show(false); buttons(false); carry.corner?.hide(); carry.cog?.hide(); input.enabled = false; isle.pause(true); plans.look(); blocked = '-'; tool = hot = null; extra = false; buttons(false); document.getElementById('help')?.classList.remove('on');
    const inside = indoors(camera.position) || indoors(me.pos), d = lab.out, out = inside ? [lab.x + d[0] * 15.5, lab.y + 2.6, lab.z + d[1] * 15.5] : null; fit(true); above.go(true, { yaw: view.yaw, out }); plan.show(true); heard('plan opens');
  }
  function shut() { if (!on) return; on = false; shutMenu(); keys.clear(); tool = hot = null; extra = false; second?.leave(); second = null; plans.leave(); plan.show(false); above.bar([]); for (const T of tags) if (T.text !== 'Door') T.at = null; above.go(false); ptr.clear(); canvas.style.cursor = ''; heard('plan shuts'); saved(); }
  function landed() { input.enabled = true; buttons(true); isle.pause(document.hidden); plan.build(); }
  document.addEventListener('visibilitychange', () => { if (on || above.k > 0) isle.pause(true); });          // (the page's own listener, before this one, lets the island go on when you come back to it)
  let laid = ''; function fit(force = false) { if (!force && W === carry.A.W && H === carry.A.H && touched === input.touch) return; W = carry.A.W; H = carry.A.H; touched = input.touch; plan.layout(W, H, 0); { const P = plan.panel, k = W < 700 ? 1 : Math.min(1, (H - (hung ? 48 : 20)) / (P.h + 12)) /* (the tabs stand over it) */; P.group.scale.setScalar(k); if (k < 1 || (W >= 700 && H < 560)) P.group.position.set(W / 2 - (P.w / 2 + 14) * k - 8, 0, 0); } hung?.lay(W, H, plan); above.size(W, H, (second ? second.low : W < 700) ? ((second ? second.page.h + 28 : plan.panel.h) + 46) / 2 / H : 0); }

  // ── the pointer ── a click puts a post, a drag moves the ground (so do WASD and the arrows, below), the wheel zooms, the right button turns and, only clicked, ends the line that is being drawn; by touch a tap, one finger, two
  const ptr = new Map(); let pinch = null, spoiled = false, last = null; const spot = (e) => spotOf(e, canvas);
  const onPanel = (x, y, pad = 0) => { for (const P of pages()) { const g = P.group, k = g.scale.x, m = [(x - W / 2 - g.position.x) / k + P.w / 2, (y - H / 2 + g.position.y) / k + P.h / 2], r = P.at(m[0], m[1], pad); if (r || (m[0] > -6 && m[1] > -6 && m[0] < P.w + 6 && m[1] < P.h + 6)) return { r, P }; } return null; };
  canvas.addEventListener('pointerdown', (e) => {
    if (!on) return; e.preventDefault(); const [x, y] = spot(e), t = e.pointerType !== 'mouse'; if (t) input.touch = true; const p = onPanel(x, y, t ? 6 : 0); ptr.set(e.pointerId, { x, y, x0: x, y0: y, t0: performance.now(), t, button: e.button, moved: 0, panel: p, held: false }); try { canvas.setPointerCapture(e.pointerId); } catch (_) { /* gone already */ }
    const two = [...ptr.values()].filter((q) => q.t && !q.panel); if (two.length > 1) { spoiled = true; pinch = grip2(two); above.held = null; } else if (!t) spoiled = false; if (t && two.length < 2) spoiled = false;
  });
  const grip2 = ([a, b]) => ({ d: Math.hypot(a.x - b.x, a.y - b.y), a: Math.atan2(a.y - b.y, a.x - b.x), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  canvas.addEventListener('pointermove', (e) => {
    if (!on) return; const [x, y] = spot(e), p = ptr.get(e.pointerId); last = e.pointerType === 'mouse' ? [x, y] : null; if (!p) return; const dx = x - p.x, dy = y - p.y; p.x = x; p.y = y; p.moved = Math.max(p.moved, Math.hypot(x - p.x0, y - p.y0)); if (p.panel) return;
    const two = [...ptr.values()].filter((q) => q.t && !q.panel); if (two.length > 1) { const g = grip2(two); if (pinch) { let a = g.a - pinch.a; a = Math.atan2(Math.sin(a), Math.cos(a)); above.spread(clamp(pinch.d / Math.max(20, g.d), 0.8, 1.25)); above.twist(a); above.hold(pinch.x, pinch.y); above.drag(g.x, g.y); } pinch = g; return; }
    if (p.moved <= (p.t ? DRAG.touch : DRAG.mouse)) return; if (p.button === 2) { above.turn(dx * UNIT.k, dy * UNIT.k); return; } if (spoiled) return; if (!p.held) { p.held = above.hold(p.x0, p.y0); plan.point(null); } above.drag(x, y);
  });
  for (const k of ['pointerup', 'pointercancel']) canvas.addEventListener(k, (e) => {
    const p = ptr.get(e.pointerId); if (!p) return; ptr.delete(e.pointerId); if ([...ptr.values()].filter((q) => q.t).length < 2) pinch = null; if (!on || k === 'pointercancel') return; const [x, y] = spot(e); if (p.panel) { const m = onPanel(x, y, p.t ? 6 : 0); if (m && m.r && p.panel.r && m.r.id === p.panel.r.id) { plan.press(m.r.act); fit(true); } return; }
    if (p.moved <= (p.t ? DRAG.touch : DRAG.mouse) && !spoiled && shutMenu()) { was = ''; fit(true); return; }          // (a click beside the little page puts it away, and does nothing else)
    if (p.button === 2 && p.moved <= DRAG.mouse && !second) { book.end(); was = ''; fit(true); return; }
    if (p.moved > (p.t ? DRAG.touch : DRAG.mouse) || p.button || spoiled || (p.t && performance.now() - p.t0 > TAP)) return; const g = above.ground(x, y); if (!g) return; under = g; if (p.t) plan.point(g[0], g[1]); plan.click(g[0], g[1]); if (p.t) plan.point(null); fit(true);
  });
  canvas.addEventListener('pointerleave', () => { last = null; }); canvas.addEventListener('wheel', (e) => { if (!on) return; e.preventDefault(); above.zoom(clamp((e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY) / 100, -3, 3)); }, { passive: false });
  // (the mouse over the ground, asked each frame: the view moves under a still pointer too)
  let was = ''; function hover() { if (!last || ptr.size || above.k < 1) { if (was !== 'none' && !ptr.size) { was = 'none'; plan.point(null); } return; } const m = onPanel(...last); for (const P of pages()) P.setHot(m && m.P === P && m.r ? m.r.id : null); canvas.style.cursor = m ? (m.r ? 'pointer' : '') : 'crosshair'; if (m) { if (was !== 'panel') { was = 'panel'; plan.point(null); } return; } const S = above.S, key = [...last, S.x.toFixed(2), S.z.toFixed(2), S.yaw.toFixed(3), S.pitch.toFixed(3), S.dist.toFixed(2), tool, plan.snapping()].join(); if (key === was) return; was = key; if (menu) return; const g = above.ground(...last); under = g; if (g) plan.point(g[0], g[1]); else plan.point(null); }
  const keys = new Set(), SLIDE = { KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };          // (the keys you walk with move the view)
  const slide = (dt) => { let x = 0, y = 0; if (on && !ptr.size) for (const k of keys) { x += SLIDE[k][0]; y += SLIDE[k][1]; } above.slide(Math.sign(x), Math.sign(y), dt); };
  addEventListener('keydown', (e) => { if (!on || e.ctrlKey || e.metaKey || e.altKey) return; if (e.key === 'Shift') { plan.shift = true; was = ''; return; } if (SLIDE[e.code] && !/^(INPUT|TEXTAREA)$/.test(e.target?.tagName)) { keys.add(e.code); e.preventDefault(); return; } if (e.repeat) return; if (e.code === 'KeyP' || e.code === 'Escape') { if (!(e.code === 'Escape' && shutMenu())) shut(); was = ''; e.preventDefault(); e.stopImmediatePropagation(); } else if (e.code === 'Tab') e.preventDefault(); });
  addEventListener('keyup', (e) => { keys.delete(e.code); if (e.key === 'Shift') { plan.shift = false; was = ''; } }); addEventListener('blur', () => { plan.shift = false; ptr.clear(); keys.clear(); });

  // NAMES LIE OUTSIDE THE YARD you build in, each with a thin line to its place (names.js says where), and go from there gently as the view moves; with a building in the hand there are none
  const C0 = new THREE.Vector3(), UP0 = new THREE.Vector3(), LEADS = 40, lead = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(LEADS * 6), 3)), new THREE.ShaderMaterial({ ...LIGHT, depthTest: false, vertexShader: 'void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }', fragmentShader: 'void main() { gl_FragColor = vec4( vec3( 0.55, 0.86, 1.0 ) * 0.85, 0.5 ); }' })); lead.frustumCulled = false; lead.renderOrder = 29; lead.visible = false; above.group.add(lead);
  const moved = new Map(), RT0 = new THREE.Vector3(), E0 = new THREE.Vector3(), flat2 = (x, z) => { C0.set(x, isle.heightAt(x, z), z).project(camera); return [C0.x * W / 2, C0.y * H / 2]; };
  function names(list, dt) {
    const yards = plans.runs.filter((R) => R.points.length > 2 && R !== plans.now).map((R) => R.points.map((p) => flat2(p[0], p[1]))), room = { left: -W / 2 + 6, right: W < 700 ? W / 2 - 6 : W / 2 - (second ? 290 : plan.panel.w + 40), top: H / 2 - 6, foot: W < 700 ? -H / 2 + (second ? second.page.h + 28 : plan.panel.h) + 60 : -H / 2 + 6 }, put = [], items = []; UP0.set(0, 1, 0).applyQuaternion(camera.quaternion); RT0.set(1, 0, 0).applyQuaternion(camera.quaternion);
    for (const [P, spot] of list) { if (!P.group.visible || !spot) { moved.delete(P); continue; } C0.copy(P.group.position).project(camera); const at0 = [C0.x * W / 2, C0.y * H / 2]; C0.copy(spot).project(camera); items.push({ P, spot, at: at0, from: [C0.x * W / 2, C0.y * H / 2], w: (P.w || 60) / 2 + 3, h: (P.h || 26) / 2 + 2 }); }
    let n = 0; const A0 = lead.geometry.attributes.position; for (const q of items) {
      const to = beside(q, yards, room, put, W < 700 ? 150 : 190); if (!to) { q.P.group.visible = false; moved.delete(q.P); continue; } put.push([to[0], to[1], q.w, q.h]); const m = moved.get(q.P) || [to[0] - q.at[0], to[1] - q.at[1]], e = 1 - Math.exp(-dt * 9); m[0] += (to[0] - q.at[0] - m[0]) * e; m[1] += (to[1] - q.at[1] - m[1]) * e; moved.set(q.P, m); const s = q.P.group.scale.x; q.P.group.position.addScaledVector(RT0, m[0] * s).addScaledVector(UP0, m[1] * s);
      if (!to[2] || n >= LEADS) continue; const [ex, ey] = edgeOf([q.at[0] + m[0], q.at[1] + m[1]], q.w - 3, q.h - 2, q.from); E0.copy(q.P.group.position).addScaledVector(RT0, ex * s).addScaledVector(UP0, ey * s); A0.setXYZ(n * 2, q.spot.x, q.spot.y, q.spot.z); A0.setXYZ(n * 2 + 1, E0.x, E0.y, E0.z); n++;
    } lead.geometry.setDrawRange(0, n * 2); A0.needsUpdate = true; lead.visible = n > 0;
  }
  // ── on foot ── and how it is all told each frame
  const build = makeBuild({ ...o, plans, grade, name, redraw: () => plan.build(), floor: (x, z) => isle.heightAt(x, z) }); gather.more.push(build); carry.A.tabs.push(['tab:plan', 'Plan']); carry.A.go = (t) => { if (t === 'plan') B.toggle(); };
  const night = () => dark(isle.sunHour ?? isle.hour ?? 12, isle.weather?.open ?? 1);          // (a plan is a drawing, not a lamp: labs/holo-ui/plan.js walk)
  const you = makeOver(above.group, 'You', { whole: true }), head = new THREE.Vector3(), at = new THREE.Vector3(); let t = 0;
  const B = {
    plans, plan, above, build, book, sure, get page() { return second ? 'build' : extra ? 'more' : 'fence'; }, get menu() { return menu; }, get asks() { return asks; }, get open() { return on; }, get up() { return on || above.k > 0; }, get tool() { return tool; }, get need() { return need; }, plain: () => plans.plain(), hud,
    toggle() { if (on) shut(); else if (may()) { want = WAIT; fold = 0.15; carry.tell?.(); } },
    step(dt) {
      for (let i = soon.length; i--;) if ((soon[i][0] -= dt) <= 0) soon.splice(i, 1)[0][1]();
      if (!on && above.k === 0) {
        if (input.tap('KeyP')) B.toggle(); // (whatever is open is put away first, by the part it belongs to (systems.js aside), with a moment to fold; the view never rises under a page or a question, and what cannot be let go is waited for, at most WAIT)
        carry.asked = want > 0; if (want > 0) { want -= dt; if (!may()) want = 0; else { fold = aside() ? FOLD : fold - dt; gather.letGo(); build.stop(); carry.show(false); carry.map?.show(false); if (!gather.tied && fold <= 0) begin(); } }
        if (!on) { build.update(dt); if (you.tick.visible) { you.tick.visible = false; you.label.group.visible = you.away.group.visible = false; } plan.wires.material.uniforms.uK.value = 0.9; plan.walk(1, night()); plan.wires.material.depthTest = true; return false; }
      }
      t += dt; HU.uTime.value += dt; fit(); { const F = book.face(W < 700), n = [F.rows.length, F.buttons.length, F.cards?.length, tool].join(); if (n !== laid) { fit(true); laid = n; } } /* (as high as it has lines and buttons just now) */ slide(dt); if (!above.step(dt)) { landed(); return true; } head.set(me.pos.x, me.drawnY + 1.5, me.pos.z); view.body = clamp((camera.position.distanceTo(head) - 0.4) / 0.25, 0, 1); ghost(me.c, view.body);
      // (the fence's own drawing, made ready the first time you stand up here with all of it still: the first piece you build then comes with no hitch)
      if (on && above.k === 1 && (still += dt) > 0.4 && !readied) firstFence();
      if (on) hover(); placeMenu(); asks.update(dt); plan.wires.material.uniforms.uK.value = 0.9 + 0.35 * above.k; plan.walk(1 - above.k, night()); plan.wires.material.depthTest = above.k < 0.6; plan.update(dt, camera, H); const px = 2 * Math.tan(camera.fov * Math.PI / 360) / H; const hand = !!second?.busy; if (!on) lead.visible = false; for (const T of tags) { T.P.show(!!T.at && on && !hand); if (T.P.group.visible && T.at) { const g = T.P.group; g.position.set(T.at[0], isle.heightAt(...T.at) + 1.6, T.at[1]); const s = px * camera.position.distanceTo(g.position); g.quaternion.copy(camera.quaternion); g.scale.setScalar(s); g.position.addScaledVector(at.set(0, 1, 0).applyQuaternion(camera.quaternion), (T.text === 'Gate' ? -30 : T.text === 'Door' ? 0 : 40) * s); } T.P.update(dt); } foot.visible = above.k > 0.3;
      const show = on && above.k > 0.6; you.update(dt, camera, H, { at: at.set(me.pos.x, me.drawnY + 2, me.pos.z), on: show, close: true, words: !hand }); signs.over.update(dt, camera, H, { at: at.set(partner.pos.x, partner.drawnY + 2, partner.pos.z), on: show, close: true, words: !hand });
      if (on) { const spotOf = (T) => T.at && (T.spot ||= new THREE.Vector3()).set(T.at[0], isle.heightAt(...T.at) + 0.1, T.at[1]), over = (q, P) => (q.spot0 ||= new THREE.Vector3()).set(P.pos.x, P.drawnY + 2, P.pos.z); names([[signs.over.label, over(signs.over, partner)], [you.label, over(you, me)], ...tags.slice(TAGS).reverse().map((T) => [T.P, spotOf(T)]), ...tags.slice(0, TAGS).map((T) => [T.P, spotOf(T)]), ...plan.tags.map((T) => [T.P, spotOf(T)])], dt); }
      signs.prompt.panel.show(false); signs.prompt.panel.update(dt);
      carry.map?.M.update(dt, camera, view.yaw + Math.PI, false, renderer.getPixelRatio()); if (folding > 0 && (folding -= dt) > 0) carry.own.update(dt, camera); carry.beam.update(dt, camera); sounds.update(camera); return true;
    },
    hang(o) { hung = o; }, set stores(s) { stores = build.stores = s; lieAt = -9; }, draw(R) { if (!plan.panel.group.visible && !pages().some((P) => P.group.visible)) return; const auto = R.autoClear; R.autoClear = false; R.clearDepth(); R.render(hud, carry.hudCam); R.autoClear = auto; },
    // (made ready where nobody sees it: its programs, and the first of each drawing)
    async warm() { fit(true); let i = 0; for (const P of [plan.panel, you.label, ...tags.map((T) => T.P)]) { P.draw(); renderer.initTexture(P.tex); if (P === plan.panel || ++i % 3 === 0) await frame(); } while (!above.warm(true)) await frame(); for (const T of tags) T.P.group.visible = true; const seen = [plan.panel.group, ...tags.map((T) => T.P.group)]; try { await renderer.compileAsync(above.group, camera, scene); await renderer.compileAsync(hud, carry.hudCam); } catch (_) { /* made at its first use */ } if (!B.up) above.warm(false); for (const g of seen) if (!B.up) g.visible = false; },
  };
  if (given) { for (const run of given.split(';')) { const c = /,?c$/.test(run), P = run.replace(/,?c$/, '').split(',').map((s) => s.split(':').map(Number)).filter((q) => q.length === 2 && q.every(Number.isFinite)).map(([r, f]) => [lab.x + lab.out[0] * f - lab.out[1] * r, lab.z + lab.out[1] * f + lab.out[0] * r]); for (const p of P) plans.click(p); if (c && P.length > 2) plans.click(P[0]); else if (plans.now && P.length) plans.click(plans.now.points[plans.now.points.length - 1]); } }
  // (whoever comes back to a fence, or is handed one, may build before planning again)
  if (plans.any) firstFence();
  // (the page put away with a log on its way: the piece is up, and saved so. Before main.js's own, which saves)
  const put = () => { if (build.job?.state === 'fly') build.stop(); }; addEventListener('pagehide', put, true); document.addEventListener('visibilitychange', () => { if (document.hidden) put(); }, true);
  await frame(); plan.build(); await B.warm(); return B;
}
