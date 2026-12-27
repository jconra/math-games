// THE FENCE ON THE TRY PAGE (Mathozoic Island, slice 3): lay a line by clicking the ground, choose what it is made of, build it, take it down, open and
// shut its gates; and a camera for it. What the island does with it is isle.fence (fencing.js); this is only a lab's way of asking, by the labs' standard: movable
// windows, hover descriptions, a camera that turns round a point.
//   const FL = makeFenceLab({ THREE, isle, scene, camera, canvas, C, me, tier })
//   each frame FL.frame(dt) -> true: the camera is this file's, the walker stands;   FL.tap(e) -> true: a click it has used;   FL.key(code)
import { makeMenus } from '../ecosystem-rt/windows.js?v=34';
import { SPECIES } from '../ecosystem-rt/species.js?v=37';
import { makeCamera } from './orbit.js?v=1';
import { BUILT } from './dials.js?v=7';

export function makeFenceLab({ THREE, isle, scene, camera, canvas, C, me, tier = null }) {
  const F = isle.fence, S = { mode: 'walk', pick: '', points: [], closed: false, gates: new Map(), wide: 2, look: F.look, id: null, queue: [], wait: 0, said: '' };
  { const last = F.runs().at(-1); if (last) { S.id = last; S.look = F.run(last).look; } }
  const menus = makeMenus({ store: 'dinotry.windows.v1', title: 'Try it', top: () => 0, items: [
    { id: 'fence', label: 'Fence', title: 'Lay a line on the ground and build a fence along it' }, ...(isle.loose ? [{ id: 'loose', label: 'Loose things', title: 'The stones, sticks and vines that lie on the ground: how thick each lies, the glint, and what is within reach' }] : []), { id: 'go', label: 'Go to', title: 'Take the camera to a herd, to the fence, or back to the lab' }, { id: 'view', label: 'View', title: 'The quality, how the fence is drawn, and how fast the days go by' }, { id: 'tame', label: 'Taming', title: 'Feed a plant eater till it trusts you, each way there is to try' }] });

  // ---- the parts of a window ----
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
  const chip = (text, tip, fn) => { const b = el('button', 'chip', text); b.type = 'button'; b.title = tip; b.onclick = () => { fn(b); show(); }; return b; };
  const sec = (id, head, ...rows) => { const s = el('div', 'cw-sec'); s.append(el('div', 'cw-h', head), ...rows.map((r) => { if (!Array.isArray(r)) return r; const q = el('div', 'cw-row'); q.append(...r); return q; })); menus.body(id).append(s); };
  const B = {
    set: chip('Set corners', 'Then each click on the ground is a corner of the line. Click it again to stop.', () => pick('corner')), undo: chip('Undo corner', 'Takes the last corner back', () => { S.points.pop(); plan(); }), close: chip('Closed', 'Joins the last corner to the first, all the way round', () => { S.closed = !S.closed; plan(); }),
    ring: chip('Ring round the lab', 'A closed line all round the lab, one gate before its door', () => { const n = 14, r = C ? C.r + 9 : 22, c = C || me; S.points = Array.from({ length: n }, (_, i) => [c.x + Math.cos(i / n * 6.2832) * r, c.z + Math.sin(i / n * 6.2832) * r]); S.closed = true; S.gates = new Map([[2, S.wide]]); S.id = null; plan(); }), fresh: chip('New line', 'Begins another line; what stands stays', () => { S.points = []; S.gates.clear(); S.closed = false; S.id = null; plan(); }),
    gate: chip('Put a gate', 'Then click a piece of the line: it is a gate, or no longer one. Before it is built.', () => pick('gate')), clear: chip('Clear the way', 'Fells the trees and splits the boulders that stand in the way of this line, and takes them away', () => clearWay()),
    wide: chip('Two pieces wide', 'The gates put from now on: two pieces wide, for a big animal, or one', () => { S.wide = 3 - S.wide; }),
    one: chip('One piece', 'The next piece that can stand goes up', () => { S.queue = left().slice(0, 1); }), slow: chip('One after another', 'All of it, a piece every half second', () => { S.queue = left(); }), all: chip('All at once', 'Every piece that can stand, now', () => { S.queue = []; F.build(left()); }),
    down1: chip('One piece', 'The last piece comes down', () => { S.queue = []; F.takeDown(up().slice(-1)); }), downAll: chip('All of it', 'The whole line comes down', () => { S.queue = []; F.takeDown(up()); }),
    open: chip('Open the gates', 'Every gate of this line swings open, away from the walker. Walking, G does the nearest one', () => { for (const p of now()) if (p.gate && p.built) F.open(p.id, [me.x, me.z]); }), shut: chip('Shut the gates', 'Every gate of this line swings shut', () => { for (const p of now()) if (p.gate) F.shut(p.id); }),
  };
  const looks = Object.entries(F.looks).map(([k, l]) => [k, chip(l.name, 'What this line is made of. What stands of it is made over where it stands.', () => dress(k))]), note = el('div', 'cw-sum', '');
  sec('fence', 'The line', note, [B.set, B.undo, B.close, B.ring, B.fresh], [B.gate, B.wide, B.clear]); sec('fence', 'Made of', looks.map((q) => q[1])); const ways = [['fitted', 'Fitted', 'Big round stones, small ones between'], ['slabs', 'Slabs', 'Flat slabs laid in rows'], ['blocks', 'Blocks', 'Squared blocks, row on row']].map(([k, name, tip]) => [k, chip(name, tip, () => F.way(k))]); sec('fence', 'A wall of stones', ways.map((q) => q[1])); sec('fence', 'Build', [B.one, B.slow, B.all]); sec('fence', 'Take down', [B.down1, B.downAll]); sec('fence', 'Its gates', [B.open, B.shut]);
  sec('go', 'The camera', [chip('The nearest herd', 'The nearest family of plant eaters to where the camera is', () => toHerd()), chip('The fence', 'Beside the line in hand', () => toFence()), chip('The lab', 'Where the lab stands', () => { const c = C || me; from([c.x + 30, 0, c.z + 34], [c.x, 0, c.z], 16); })]);
  const dial = (d, text) => { const row = el('div', 'cw-sec'), chips = d.steps.map((s, i) => chip(s, d.about, () => d.set(i))); const r = el('div', 'cw-row'); r.append(...chips); row.append(el('div', 'cw-h', text), r); menus.body('view').append(row); return () => chips.forEach((b, i) => b.classList.toggle('on', d.step === i)); };
  let tierNow = tier; const tiers = ['potato', 'normal', 'gaming'].map((t) => [t, chip(t[0].toUpperCase() + t.slice(1), 'Everything the island draws, at this quality', () => { tierNow = t; isle.setTier(t); })]); sec('view', 'Quality', tiers.map((q) => q[1])); const speeds = [1, 60, 600].map((v) => [v, chip(v + 'x', 'How fast the island\'s time goes', () => isle.setSpeed(v))]); sec('view', 'Time', speeds.map((q) => q[1]));
  const dials = [dial(BUILT.fenceFine, 'Fence, how fine'), dial(BUILT.fenceFull, 'Fence in full')];

  // ---- the camera: the walker's eyes or shoulder (try.js), or one that turns round a point or flies (orbit.js) ----
  const cam = { pos: camera.position, yaw: 0, pitch: 0 }, floor = (x, z) => Math.max(isle.ground(x, z), isle.heightAt(x, z)), own = { getBoundingClientRect: () => canvas.getBoundingClientRect(), setPointerCapture: (id) => canvas.setPointerCapture(id), addEventListener: (t, f, o) => canvas.addEventListener(t, (e) => { if (S.mode !== 'walk') f(e); }, o) };
  const O = makeCamera({ canvas: own, cam, axes: 'three', fov: () => camera.fov * Math.PI / 180, ground: floor, clear: 0.6, store: 'dinotry.camera', near: () => 1.5, far: () => 2500, reach: () => 30, speed: () => Math.max(5, (cam.pos.y - floor(cam.pos.x, cam.pos.z)) * 0.8), fly: { fast: 4, wheel: () => 0.05, pinch: () => 0.05, slide: () => 0.05, look: 0.004, lookY: -1, level: true, floor: true } });
  const row = el('div', 'cm-items cm-cam'), modes = [['walk', 'Walk', 'On foot, as in a game: W A S D, V for his own eyes, E gathers, G the gate'], ['orbit', 'Orbit', 'Drag turns round a point, the wheel or a pinch zooms, right-drag or two fingers slide, a double click makes that spot the point'], ['fly', 'Fly', 'W A S D, Space up, C down, Shift faster; drag to look']].map(([m, name, tip]) => { const b = el('button', 'cm-b', name); b.type = 'button'; b.title = tip; b.onclick = () => { mode(m); show(); }; row.append(b); return [m, b]; }); menus.master.append(row);
  function mode(m) { if (m === S.mode) return; const was = S.mode; S.mode = m; if (m === 'walk') { S.pick = ''; return; } if (was === 'walk') { cam.yaw = me.yaw; cam.pitch = -0.35; const y = isle.heightAt(me.x, me.z); O.setMode(m); O.lookFrom([me.x + Math.sin(me.yaw) * 14, y + 9, me.z + Math.cos(me.yaw) * 14], [me.x, y + 1, me.z]); } else O.setMode(m); }
  function from(eye, at, high) { if (S.mode === 'walk') mode('orbit'); O.lookFrom([eye[0], floor(eye[0], eye[2]) + high, eye[2]], [at[0], floor(at[0], at[2]) + 1, at[2]]); }
  function toHerd() {
    const half = isle.L.world / 2, p = camera.position, g = (isle.st.groups || []).filter((q) => q.n >= 3 && !SPECIES[q.k].meat && !SPECIES[q.k].swim && !SPECIES[q.k].flies).map((q) => ({ n: q.n, name: SPECIES[q.k].name, x: q.x - half, z: q.y - half })).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
    if (!g) { S.said = 'No herd is about just now'; return null; } S.said = `Nearest herd: ${g.name.toLowerCase()}, ${g.n} of them`; const n = isle.near(g.x, g.z, 70).animals.sort((a, b) => Math.hypot(a.x - g.x, a.z - g.z) - Math.hypot(b.x - g.x, b.z - g.z))[0], at = n && !n.swims ? n : g; from([at.x + 9, 0, at.z + 12], [at.x, 0, at.z], 4.5); return g;
  }
  function toFence() { const P = S.id ? now().map((p) => p.a) : pl ? pl.posts : []; if (!P.length) return; const m = P[Math.floor(P.length / 3)], c = P.reduce((s, q) => [s[0] + q[0] / P.length, 0, s[2] + q[2] / P.length], [0, 0, 0]), d = Math.hypot(m[0] - c[0], m[2] - c[2]) || 1, k = 14 / d; from([m[0] + (m[0] - c[0]) * k, 0, m[2] + (m[2] - c[2]) * k], m, 6); }

  // ---- the line in hand: a plan till its first piece goes up, then a run ----
  let pl = null; const now = () => (S.id ? F.run(S.id).pieces : []), up = () => now().filter((p) => p.built).map((p) => p.id), pick = (w) => { S.pick = S.pick === w ? '' : w; if (S.pick && S.mode === 'walk') mode('orbit'); };
  const left = () => { if (!S.id) { if (!pl || !pl.pieces.length) return []; S.id = F.lay({ points: S.points, closed: S.closed && S.points.length > 2, gates: [...S.gates].map(([b, n]) => (n > 1 ? [b, n] : b)), look: S.look }); S.pick = ''; mark(); } return now().filter((p) => !p.built && p.ok).map((p) => p.id); };
  function plan() { S.id = null; pl = S.points.length > 1 ? F.plan({ points: S.points, closed: S.closed && S.points.length > 2, gates: [...S.gates].map(([b, n]) => (n > 1 ? [b, n] : b)), look: S.look }) : null; mark(); }
  function dress(k) { S.look = k; if (!S.id) return plan(); F.remake(now().map((p) => p.id), k); }
  function clearWay() { const L = S.id ? now().filter((p) => !p.built) : pl ? pl.pieces : [], ids = new Set(L.flatMap((p) => p.ids)); for (const id of ids) { const lies = isle.clearFallen(id, 1); if (lies) continue; const h = id[0] === 'r' ? isle.split(id) : isle.fell(id, [1, 0]); if (h && h.down) h.down.then(() => { isle.clearFallen(id, 2); setTimeout(() => { if (!S.id) plan(); show(); }, 2300); }); } }
  // (the line before it is built, for the lab only: a game's plan is the hologram's. Green where a piece can stand, red where not, white a gate)
  const lines = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ vertexColors: true, fog: false })); lines.frustumCulled = false; lines.visible = false; scene.add(lines);
  function mark() {
    const P = [], K = [], add = (a, b, c) => { P.push(...a, ...b); K.push(...c, ...c); }, y = (p, h) => [p[0], p[1] + h, p[2]]; for (const [x, z] of S.id ? [] : S.points) { const h = isle.heightAt(x, z); for (let k = 0; k < 8; k++) { const a = k * 0.7854, b = a + 0.7854; add([x + Math.cos(a) * 0.3, h + 0.05, z + Math.sin(a) * 0.3], [x + Math.cos(b) * 0.3, h + 0.05, z + Math.sin(b) * 0.3], [1, 0.8, 0.3]); } }
    if (pl && !S.id) for (const p of pl.pieces) { const c = !p.ok ? [1, 0.25, 0.2] : p.gate ? [1, 1, 1] : [0.4, 1, 0.5], tall = F.looks[S.look].tall; add(p.a, y(p.a, tall), c); add(p.b, y(p.b, tall), c); for (const h of [0.35, tall]) add(y(p.a, h), y(p.b, h), c); if (p.gate) add(y(p.a, 0.35), y(p.b, tall), c); }
    lines.geometry.dispose(); lines.geometry = new THREE.BufferGeometry(); lines.geometry.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); lines.geometry.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); lines.visible = P.length > 0;
  }
  const WHY = { water: 'the water is too deep', cliff: 'it is too steep', tree: 'a tree', boulder: 'a boulder', lab: 'the lab', edge: 'the island ends' };
  function show() {
    for (const [k, b] of looks) b.classList.toggle('on', S.look === k); for (const [m, b] of modes) { b.classList.toggle('on', S.mode === m); b.setAttribute('aria-pressed', String(S.mode === m)); } B.set.classList.toggle('on', S.pick === 'corner'); B.gate.classList.toggle('on', S.pick === 'gate'); B.wide.classList.toggle('on', S.wide === 2); for (const [k, b] of ways) b.classList.toggle('on', F.way() === k); B.close.classList.toggle('on', S.closed); for (const d of dials) d(); for (const [t, b] of tiers) b.classList.toggle('on', t === tierNow); for (const [v, b] of speeds) b.classList.toggle('on', isle.speed === v);
    const P = S.id ? now() : pl ? pl.pieces : [], bad = P.filter((p) => !p.ok && !p.built), n = P.filter((p) => p.built).length, why = [...new Set(bad.flatMap((p) => p.why))].map((w) => WHY[w]), long = P.reduce((s, p) => s + Math.hypot(p.b[0] - p.a[0], p.b[2] - p.a[2]), 0);
    B.undo.disabled = B.close.disabled = B.gate.disabled = !!S.id || !S.points.length; B.set.disabled = !!S.id;
    note.textContent = !P.length ? (S.pick === 'corner' ? 'Click the ground: each click is a corner.' : 'No line yet. Set corners, or take the ring round the lab.') : `${long.toFixed(0)} metres, ${P.length} pieces, ${n} standing.` + (bad.length ? ` ${bad.length} cannot stand: ${why.join(', ')}.` : '') + (S.said ? ' ' + S.said + '.' : '');
  }
  const RAY = new THREE.Raycaster(), M2 = new THREE.Vector2();
  function groundAt(e) { const r = canvas.getBoundingClientRect(); M2.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2); RAY.setFromCamera(M2, camera); const o = RAY.ray.origin, d = RAY.ray.direction; let was = 0; for (let t = 0.5; t < 600; t += Math.max(0.25, t * 0.01)) { const x = o.x + d.x * t, z = o.z + d.z * t; if (o.y + d.y * t < isle.heightAt(x, z)) { let a = was, b = t; for (let i = 0; i < 20; i++) { const m = (a + b) / 2; if (o.y + d.y * m < isle.heightAt(o.x + d.x * m, o.z + d.z * m)) b = m; else a = m; } return [o.x + d.x * b, o.z + d.z * b]; } was = t; } return null; }
  let shown = 0; show(); addEventListener('resize', () => menus.fit());
  return {
    S, menus, chip, sec, O, show, plan, mode, toHerd, toFence, clearWay, dress, left, get orbiting() { return S.mode !== 'walk'; },
    tap(e) {
      if (S.mode === 'walk') return false; const at = S.pick && groundAt(e); if (!at) return true;
      if (S.pick === 'corner') { S.points.push(at); plan(); } else if (S.pick === 'gate' && pl) { const m = pl.pieces.map((p) => [Math.hypot((p.a[0] + p.b[0]) / 2 - at[0], (p.a[2] + p.b[2]) / 2 - at[1]), p.n]).sort((a, b) => a[0] - b[0])[0]; if (m && m[0] < 3) { const p = pl.pieces[m[1]]; if (p.gate) S.gates.delete(p.bay); else S.gates.set(p.bay, S.wide); plan(); } } show(); return true;
    },
    gateNear(r = 3.2) { const g = isle.near(me.x, me.z, r).fences.filter((f) => f.gate); return g.length ? g.sort((a, b) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(b.x - me.x, b.z - me.z))[0] : null; },
    gate() { const g = this.gateNear(); if (!g) return null; if (g.open) F.shut(g.id); else F.open(g.id, [me.x, me.z]); return g.id; },
    frame(dt) {
      if (S.queue.length && (S.wait -= dt) <= 0) { S.wait = 0.5; F.build(S.queue.shift()); show(); } if ((shown += dt) > 1) { shown = 0; show(); }
      if (S.mode === 'walk') return false; O.update(dt); camera.rotation.set(cam.pitch, cam.yaw, 0, 'YXZ'); return true;
    },
  };
}
