// THE INCUBATOR: the game's maker's own model (assets/built/incubator.glb: a light copy, every triangle as he made it, but for its thickness of picture) on a low stand of the boards it takes, so that you look down into it. An egg lies in
// a bowl of its lid under its two lamps, which are on while it has power. Its page of light: the egg as a figure turning, its kind, how warm it is, the days to go; a dial for how damp the air by it is, and what it likes; and, till it is chosen, warmer or cooler: a girl or a boy.
//   const I = makeIncubator(G, S, E)      S: stations.js; E: { put(b): the egg you carry goes in; turn(b); look(b); damp(b, by): its dial a press on or back; arms(): do you carry one; mesh(kind): an egg to draw; busy(): your hands are at something; at(b): one is hatching in it }
//   I.kind    for stations.js kind()      I.eggOf(b)   b.data.egg: { kind, form, sex: null | 1 (a girl) | 0, warm (°F now), gone (days in it, warm), turned (the day it was last turned), asked, token }
//   I.bowl(b, v)   where the egg's middle lies, in the world: on its side, touching the lid (egglies.js)      I.lies(b, turn, tip, out) -> { at, q }  so turned and tipped      I.tip(b, tip)  the egg in it, so      I.under(b, x, z)  how high the lid is there      I.lands(b, x, z, r, wide) -> [x, z]  where a piece of shell comes to lie      I.front(b)   where you stand at it; I.ahead(b): the way its own front looks      I.page      I.showEgg(b, on)   the egg drawn in its bowl, or not (hatch.js has it then)
// Without power it only waits, a little cooler: nothing is ever lost.
import * as THREE from 'three';
import { Maker } from '../../labs/holo-ui/items.js?v=6';
import { INK, glow as lineOf } from '../../labs/holo-ui/frame.js?v=1';
import { write, widthOf } from '../../labs/holo-ui/type.js?v=3';
import { wireOf } from '../../labs/holo-ui/figure.js?v=8';
import { EGGS } from '../../labs/dino/eggkinds.js?v=2';
import { file, real, plank, round } from './kinds.js?v=6';
import { makePage } from './lightpage.js?v=11';
import { likes, left, warmNow, daysWord, daysToGo, kept, dampOf } from './eggtime.js?v=5';
import { bedOf, layEgg, lidSpot } from './egglies.js?v=1';
import { inside } from '../../labs/dino/walk.js?v=6';
import { INCUBATOR as R, EGG, DAMP } from './rules_eggs.js?v=4';

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), V3 = (x, y, z) => new THREE.Vector3(x, y, z);
export function makeIncubator(G, S, E) {
  const { me, isle, sounds } = G, v = V3(0, 0, 0), eggOf = (b) => b.data.egg || null, UP = R.high, glow = new THREE.MeshBasicMaterial({ map: soft(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: '#ffb25e' });
  function soft() { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), f = g.createRadialGradient(32, 32, 0, 32, 32, 32); f.addColorStop(0, 'rgba(255,255,255,1)'); f.addColorStop(0.35, 'rgba(255,255,255,0.42)'); f.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = f; g.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
  let F = null, bed = null; const load = async () => { F = await file('incubator'); bed = bedOf(F.geo.attributes.position.array, F.geo.index?.array || null); };
  function model(foot) {
    const g = new THREE.Group(), o = new THREE.Mesh(F.geo, F.mat), m = new Maker(), s = foot.seed, low = (x, z) => foot.ground(x, z) - 0.2; o.castShadow = o.receiveShadow = true; o.position.y = UP; o.name = 'incubator';
    // the stand: four short round legs, two rails, four split boards
    for (const [i, [x, z]] of [[-0.36, -0.24], [0.36, -0.24], [-0.36, 0.24], [0.36, 0.24]].entries()) round(m, V3(x * 1.08, low(x, z), z * 1.1), V3(x, UP - 0.09, z), 0.052, 0.046, s + i, { ends: [false, false] }); for (const x of [-0.36, 0.36]) round(m, V3(x, UP - 0.075, -0.4), V3(x, UP - 0.072, 0.4), 0.037, 0.034, s + 7 + x); for (const [i, z] of [-0.285, -0.095, 0.095, 0.285].entries()) plank(m, 0, UP - 0.022, z, 0.98 + 0.03 * (i % 2), 0.18, 0.044, s + 20 + i);
    // the light of its lamps: on the bulbs, and lying on the lid under them, down into its bowls (flat over them, it cut a line round the egg)
    const lit = new THREE.Group(); for (const [x, y, z] of R.lamps) { const q = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow.map, color: '#ffc27a', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); q.scale.setScalar(0.2); q.position.set(x, y + UP - 0.02, z); const f = new THREE.Mesh(shine(x * 0.72, z + 0.06, 0.62, 0.56), glow.clone()); f.position.y = UP; f.material.polygonOffset = true; f.material.polygonOffsetFactor = f.material.polygonOffsetUnits = -1; lit.add(q, f); }
    g.add(real(m), o, lit); g.userData.inc = { lit, k: 0, egg: null }; return g;
  }
  // (the lid's own triangles, those that look up, with the round light laid on them from straight above)
  function shine(x, z, w, d) {
    const A = F.geo.attributes.position, I = F.geo.index, n = I ? I.count : A.count, P = [], UV = []; for (let t = 0; t < n; t += 3) { const [a, b, c] = [0, 1, 2].map((k) => { const i = I ? I.getX(t + k) : t + k; return [A.getX(i), A.getY(i), A.getZ(i)]; }), up = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]); if (up < 1e-9 || Math.max(a[1], b[1], c[1]) > 0.56 || Math.min(a[1], b[1], c[1]) < 0.3) continue; for (const [u, y, v] of [a, b, c]) { P.push(u, y, v); UV.push((u - x) / w + 0.5, 0.5 - (v - z) / d); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); return g;
  }
  const bits = (b) => b.obj?.userData.inc, OF = { x: R.bowl[0], y: R.bowl[1] + 0.07, z: R.bowl[2], q: [0, 0, 0, 1] }, laid = (b, turn, tip, kind) => { const e = eggOf(b); if (e || kind) b.was = kind || e.kind; /* (one that is hatching is no egg any more: it lies as it lay) */ return bed ? layEgg(bed, b.was || 'horned', turn, tip, OF) : OF; }, bowl = (b, out = V3(0, 0, 0), kind = null) => { const o = laid(b, eggOf(b)?.roll || 0, [0, 0], kind); return b.to(o.x, UP + o.y, o.z, out); };
  // (an egg in it, turned so far and tipped so: where its middle is in the world, and its own turn there)
  const about = new THREE.Quaternion(), Y = V3(0, 1, 0); function lies(b, turn, tip, out = {}) { const o = laid(b, turn, tip); out.at = b.to(o.x, UP + o.y, o.z, out.at || V3(0, 0, 0)); (out.q ||= new THREE.Quaternion()).set(...o.q).premultiply(about.setFromAxisAngle(Y, b.turn * Math.PI / 2)); return out; }
  // (how high the lid is under a place in the world, or the ground beside it)
  const under = (b, x, z) => { const s = Math.sin(b.turn * Math.PI / 2), c = Math.cos(b.turn * Math.PI / 2), dx = x - b.x, dz = z - b.z, y = bed.at(dx * c - dz * s, dx * s + dz * c); return y > 0 ? b.y + UP + y : isle.heightAt(x, z); };
  // (where on the lid a piece of shell comes to lie that would come down there, in the world)
  const lands = (b, x, z, r, wide) => { const s = Math.sin(b.turn * Math.PI / 2), c = Math.cos(b.turn * Math.PI / 2), dx = x - b.x, dz = z - b.z, [u, w] = lidSpot(dx * c - dz * s, dx * s + dz * c, r, wide); return [b.x + u * c + w * s, b.z - u * s + w * c]; };
  const tip = (b, by) => { const o = bits(b), e = eggOf(b); if (!o?.egg || !e) return; const p = laid(b, e.roll || 0, by); o.egg.position.set(p.x, UP + p.y, p.z); o.egg.quaternion.set(...p.q); };
  // (where you stand at it: before it; where a trunk or a rock is in the way there, a little to the side of that, or at the side of it that is free. Looked for anew only while you are away from it)
  const fronts = new Map(), SPOTS = [[R.bowl[0], EGG.front], [0.3, EGG.front], [-0.36, EGG.front], [0.87, R.bowl[2]], [-0.89, R.bowl[2]]];
  function front(b) {
    const was = fronts.get(b.id); if (was && (was.at > performance.now() - 3000 || Math.hypot(b.x - me.pos.x, b.z - me.pos.z) < 2.6)) return was; const L = G.ways.near(b.x, b.z).filter((s) => !s.low && Math.hypot(s.x - b.x, s.z - b.z) > 0.75), e = b.to(R.bowl[0], 0, R.bowl[2], V3(0, 0, 0)); let got = null;
    for (const [u, w] of SPOTS) { const p = b.to(u, 0, w, V3(0, 0, 0)), q = { x: p.x, z: p.z, heading: Math.atan2(e.x - p.x, e.z - p.z), at: performance.now() }; got ||= q; if (!L.some((s) => inside(s, q.x, q.z, 0.36)[0] > 0)) { got = q; break; } } fronts.set(b.id, got); return got;
  }
  const ahead = (b) => { const a = b.to(0, 0, 0, V3(0, 0, 0)).clone(), q = b.to(0, 0, 1, V3(0, 0, 0)); return Math.atan2(q.x - a.x, q.z - a.z); };          // (the way its own front looks)
  function dress(b) { const o = bits(b), e = eggOf(b); if (!o) return; if (o.egg && (!e || o.of !== e.kind || o.hid)) { o.egg.removeFromParent(); o.egg = null; } if (e && !o.egg && !o.hid) { const q = isle.nests.egg(e.kind), n = new THREE.Mesh(q.geometry, q.material.clone()); n.castShadow = n.receiveShadow = true; b.obj.add(n); o.egg = n; o.of = e.kind; tip(b, [0, 0]); } }
  // (off, it says why as every station does: how much more power it needs, or where it is switched on)
  const power = (b) => S.powered(b), says = (b, e) => (power(b) ? daysWord(e) : S.whyOff(b));

  // THE DIAL: how damp the air by the egg is, as a bar filled so far, a mark over it where this kind likes it, a button at each end. (what stands under it begins at the height it gives back)
  function dial(g, e, x, y, W) {
    const now = dampOf(e), to = DAMP[e.kind], D = R.damp, h = page.touch ? 48 : 40, w = 68, n = String(now), X = x + w + 14, L = W - 2 * w - 28, Y = y + 13 + h / 2, r = 8, px = (v) => X + v / 100 * L, bar = () => { g.beginPath(); g.arc(X, Y, r, 1.5708, 4.7124); g.arc(X + L, Y, r, -1.5708, 1.5708); g.closePath(); };
    write(g, n, x, y, 22, { colour: INK.hot, weight: 1.1 }); write(g, 'percent damp', x + widthOf(n, 22) + 9, y, 11, { colour: INK.soft }); write(g, now === to ? 'Just right' : `It likes ${to}`, x + W, y, 12.5, { align: 'right', colour: now === to ? INK.hot : INK.text });
    page.button(g, 'drier', 'Drier', x, y + 13, w, h, { does: () => E.damp(at, -1), size: 12, dull: now <= D.least }); page.button(g, 'damper', 'Damper', x + W - w, y + 13, w, h, { does: () => E.damp(at, 1), size: 12, dull: now >= D.most });
    bar(); g.fillStyle = 'rgba(16, 66, 112, 0.6)'; g.fill(); g.save(); bar(); g.clip(); g.fillStyle = 'rgba(96, 186, 250, 0.75)'; g.fillRect(X - r, Y - r, px(now) - X + r, 2 * r); g.restore(); bar(); lineOf(g, 1.4, INK.line, 0.9);
    for (let v = 0; v <= 100; v += 10) { g.beginPath(); g.moveTo(px(v), Y + r + 2); g.lineTo(px(v), Y + r + (v % 50 ? 5 : 9)); lineOf(g, 1, INK.line, 0.5); } g.beginPath(); g.moveTo(px(to), Y - r - 2); g.lineTo(px(to) - 4.5, Y - r - 9); g.lineTo(px(to) + 4.5, Y - r - 9); g.closePath(); g.fillStyle = '#ffffff'; g.fill(); return y + 13 + h + 26;
  }

  // ── its page ──
  let at = null, fig = null, figOf = '', seen = ''; const nameOf = (e) => isle.nests.name(e.kind, e.form);
  const page = makePage(G, {
    wide: [600, 378], tall: [400, 610],
    read() { const e = at && eggOf(at); if (!e) { page.show(false); return; } const s = JSON.stringify([e.kind, e.sex, warmNow(e), dampOf(e), says(at, e)]); if (s !== seen) { seen = s; page.dirty = true; } if (figOf !== e.kind) { if (fig) fig.removeFromParent(); const g = isle.nests.egg(e.kind).geometry.toNonIndexed(), q = EGGS[e.kind], p = g.attributes.position.array.slice(); for (let i = 0; i < p.length; i++) p[i] /= q.long; for (let i = 1; i < p.length; i += 3) p[i] += 0.5; fig = wireOf([...p]); g.dispose(); page.join(fig); figOf = e.kind; } },
    paint(g) {
      const e = at && eggOf(at); page.frame(g); if (!e) return; const T = page.tall, x = T ? 24 : 290, W = page.w - x - 24, on = power(at); let y = T ? 286 : 54; page.ring(g, T ? 200 : 146, T ? 226 : 268, T ? 84 : 92);
      const title = nameOf(e) + ' egg'; write(g, title, x, y, Math.min(20, 20 * W / widthOf(title, 20)), { colour: INK.hot, weight: 1.05 });
      [[String(warmNow(e)), 'degrees'], [String(daysToGo(e)), daysToGo(e) === 1 ? 'day to go' : 'days to go']].forEach(([n, t], i) => { write(g, n, x + i * 118, y + 48, 28, { colour: INK.hot, weight: 1.1 }); write(g, t, x + i * 118, y + 70, 11, { colour: INK.soft }); }); y = dial(g, e, x, y + 113, W);
      if (e.sex === null) { write(g, `It likes ${likes(e.kind, 0)} to ${likes(e.kind, 1)} degrees.`, x, y, 12, { colour: INK.text }); const h = page.touch ? 58 : 50, w = (W - 12) / 2; page.button(g, 'girl', 'Warmer:\na girl', x, y + 14, w, h, { does: () => E.choose(at, 1), size: 12.5 }); page.button(g, 'boy', 'Cooler:\na boy', x + w + 12, y + 14, w, h, { does: () => E.choose(at, 0), size: 12.5 }); y += 14 + h + 22; write(g, 'So it is with crocodile eggs.', x, y, 10.5, { colour: INK.soft }); return; }
      write(g, e.sex ? 'A girl' : 'A boy', x, y, 14, { colour: INK.hot }); const now = says(at, e); write(g, now, x, y + 26, Math.min(13, 13 * W / widthOf(now, 13)), { colour: on ? INK.text : INK.hot }); const far = EGGS[e.kind].real; write(g, 'A real one took', x, y + 62, 11, { colour: INK.soft }); write(g, far + '.', x, y + 81, 11, { colour: INK.soft });
    },
    stood() { if (!fig) return; const T = page.tall; page.stand(fig, T ? 200 : 146, T ? 222 : 264, T ? 168 : 196, page.t * 0.4); },
  });

  return {
    eggOf, bowl, lies, under, lands, tip, front, ahead, page, power, bits, dress, showEgg(b, on) { const o = bits(b); if (o) { o.hid = !on; dress(b); } }, look(b) { at = b; page.show(true); }, get at() { return at; },
    kind: {
      tall: 1.25, load, model, reach: 1.5, at: (b) => dress(b), empty: (b) => (eggOf(b) || E.at(b) ? 'There is an egg in it' : null),
      sign(b, Q) {
        if (E.busy()) return false; const e = eggOf(b), arms = E.arms(); Q.at = b.to(R.bowl[0], UP + R.rim + 0.62, R.bowl[2], V3(0, 0, 0));
        if (arms) { Q.text = e ? 'Incubator\nThere is an egg in it' : 'Put the egg in'; Q.dull = !!e; return Q; } if (!e) { Q.text = 'Incubator\nIt needs an egg'; Q.dull = true; return Q; } if (left(e) <= 0) { Q.text = 'Watch it hatch'; return Q; }
        Q.text = e.sex === null ? 'Warmer or cooler' : (E.due(b) ? 'Turn the egg' : 'Look at the egg') + '\n' + says(b, e); return Q;
      },
      use(b) { if (E.busy()) return; const e = eggOf(b); if (E.arms()) { if (!e) E.put(b); return; } if (!e) return; if (left(e) <= 0) { E.round(b); return; } if (e.sex !== null && E.due(b)) E.turn(b); else { at = b; page.show(true); } },
      step(b, dt) { const o = bits(b), e = eggOf(b); if (!o) return; dress(b); const on = power(b); o.k += ((on ? 1 : 0) - o.k) * (1 - Math.exp(-dt * 3)); o.lit.visible = o.k > 0.02; o.lit.children.forEach((q) => { q.material.opacity = (q.isSprite ? 0.85 : 0.5) * o.k; }); if (o.egg) { o.egg.material.emissive?.set('#ff9a3c'); o.egg.material.emissiveIntensity = 0.16 * o.k; if (e && o.roll !== e.roll) { o.roll = e.roll; tip(b, [0, 0]); } } if (on && Math.hypot(b.x - me.pos.x, b.z - me.pos.z) < 9) sounds.keep?.(b.id, 'incubator hums', { at: b.to(0, 0.4, 0, v).clone() }); },
    },
    // each frame, wherever you are: the eggs in all of them are kept warm, and get on
    step(dt) { page.step(dt); for (const b of S.all('incubator')) { const e = eggOf(b); if (e && left(e) > 0) kept(e, dt + (S.slept || 0) /* (the hours of a night asleep are its own too: stations.js) */, power(b)); } },
  };
}
