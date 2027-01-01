// THE HATCHERY LOG: "Eggs" beside "Animals" on what you carry. Every kind that can be hatched as a small figure of light, dark until one has hatched with you; the chosen one large, with its name, what it weighs and eats, one true thing
// about it, and who hatched.
//   const L = makeLogPage(G, { log })      log: { [kind]: { n: how many hatched, names: [...], day: the first, form } }      a page of lightpage.js: show, keys, step, draw
import * as THREE from 'three';
import { LIGHT } from '../../labs/holo-ui/holo.js?v=10';
import { standing } from './hatchery.js?v=2';
import { INK } from '../../labs/holo-ui/frame.js?v=1';
import { write, widthOf, wrap } from '../../labs/holo-ui/type.js?v=4';
import { wireBeast } from './tamepage.js?v=19';
import { makePage } from './lightpage.js?v=12';
import { modelFor } from '../../labs/dino/models.js?v=4';
import { EGGS, KINDS } from '../../labs/dino/eggkinds.js?v=2';
import { LOG } from './rules_eggs.js?v=4';

// A FIGURE AS A SHAPE: small, the lines of a figure of light are finer than the screen's points, and nothing is left of it. So the small ones are shapes: alight when one has hatched; not yet: dark, with a thin edge, plain to see and plainly missing.
// (the large one that has not hatched is dark the same way)
const SV = 'varying vec3 vN, vE; varying float vY; void main() { vN = normalMatrix * normal; vec4 e = modelViewMatrix * vec4( position, 1.0 ); vE = -e.xyz; vY = position.y; gl_Position = projectionMatrix * e; }';
const SF = `varying vec3 vN, vE; varying float vY; uniform float uAlpha, uOpen, uLit; void main() { if ( vY > uOpen * 2.0 ) discard; float n = abs( dot( normalize( vN ), normalize( vE ) ) ), edge = pow( 1.0 - n, 1.8 );
  vec3 dark = vec3( 0.01, 0.06, 0.16 ) + vec3( 0.2, 0.52, 0.85 ) * edge * 0.8, lit = vec3( 0.12, 0.45, 0.88 ) * ( 0.4 + 0.5 * n ) + vec3( 0.7, 0.92, 1.0 ) * edge * 0.9;
  gl_FragColor = vec4( mix( dark, lit, uLit ), mix( 0.88, 0.8, uLit ) ) * uAlpha; }`;
function shapeOf(geometry) {
  const u = { uAlpha: { value: 1 }, uOpen: { value: 0 }, uLit: { value: 0 } }, group = new THREE.Group(), first = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ colorWrite: false, transparent: true })), body = new THREE.Mesh(geometry, new THREE.ShaderMaterial({ uniforms: u, vertexShader: SV, fragmentShader: SF, ...LIGHT, depthFunc: THREE.LessEqualDepth }));
  first.frustumCulled = body.frustumCulled = false; group.add(first, body); group.userData = { u, first, body }; group.visible = false; return group;
}
const comma = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, ',');
// (how a hunter's egg is come by, for whoever asks: nestraid.js, labs/ecosystem-rt/parents.js)
export const howTo = (kind, scare) => (!EGGS[kind].meat ? ['Look for its nest.'] : !scare || scare === 'friendly' ? ['Look for its nest. Its', 'parents only watch you.'] : ['Its parents guard the nest.', 'Wait till both are away, or', 'hang meat on a drying rack', 'not far from it.']);
export const doneWord = (log) => { const n = KINDS.filter((k) => log[k]).length; return n + ' of ' + KINDS.length + ' hatched'; };
export function makeLogPage(G, { log }) {
  let chosen = KINDS[0], seen = '', due = 0; const small = new Map(), { isle } = G, nameOf = (k) => isle.nests.name(k, log[k] ? log[k].form || 0 : EGGS[k].as ? isle.nests.form(k) : 0), CELL = { wide: [22, 40, 84, 116, 4], tall: [20, 34, 64, 92, 6] }, BIG = { wide: [540, 214, 104, 168], tall: [212, 384, 84, 120] };
  // (on a phone on its side: two rows of six on the left, the chosen one on the right)
  const lowAt = ({ w, h }) => { const W = Math.round(w * 0.6), cw = (W - 24) / 6; return { cell: [16, 16, cw, (h - 48) / 2, 6], big: [W + 8 + (w - W - 22) / 2, h - 202, 78, h - 226], x: W + 12 }; }, cellOf = (T) => (P.low ? lowAt(P.low).cell : CELL[T ? 'tall' : 'wide']), bigOf = (T) => (P.low ? lowAt(P.low).big : BIG[T ? 'tall' : 'wide']);
  const place = (i, tall) => { const [x, y, w, h, n] = cellOf(tall); return [x + (i % n) * w, y + Math.floor(i / n) * h, w, h]; };
  function across(g) {
    const { w, h } = P.low, { x, big: [bx, by, bR] } = lowAt(P.low), W = w - x - 16, q = log[chosen], F = LOG[chosen], name = nameOf(chosen); P.ring(g, bx, by, bR, q ? 1 : 0.35); write(g, doneWord(log), 20, h - 13, 11.5, { colour: INK.text }); let y = h - 154; write(g, name, x, y, Math.min(18, 18 * W / widthOf(name, 18)), { colour: q ? INK.hot : INK.soft, weight: 1.05 });
    if (!q) { ['Not hatched yet.', ...howTo(chosen, G.scare?.())].forEach((t, i) => write(g, t, x, y + 26 + i * 19, 12, { colour: INK.text })); return; }
    [['Weighs', comma(F.weighs) + ' lb'], ['Eats', F.eats]].forEach(([a, b], i) => { write(g, a, x, y + 25 + i * 20, 11, { colour: INK.soft }); write(g, b, x + 60, y + 25 + i * 20, 12, { colour: INK.hot }); }); y += 72; F.fact.forEach((t, i) => write(g, t, x, y + i * 18, 12, { colour: INK.text })); const who = q.names.filter(Boolean).slice(-3); wrap(who.length ? 'Yours: ' + who.join(', ') : q.n + ' hatched', 11, W).slice(0, 2).forEach((t, i) => write(g, t, x, y + F.fact.length * 18 + 7 + i * 16, 11, { colour: INK.soft }));
  }
  const P = makePage(G, {
    wide: [712, 432], tall: [424, 640], tab: ['tab:eggs', 'Eggs'], at: 2,
    read() { const s = JSON.stringify([log, chosen]); if (s !== seen) { seen = s; P.dirty = true; } },
    shown(on) { if (on) { const L = KINDS.filter((k) => log[k]); if (!log[chosen] && L.length) chosen = L[L.length - 1]; } },
    paint(g) {
      P.frame(g); P.tabs(g); const T = P.tall; KINDS.forEach((k, i) => { const [x, y, w, h] = place(i, T), got = !!log[k]; P.button(g, 'k' + k, '', x + 3, y, w - 6, h - 8, { on: k === chosen, does: () => { chosen = k; P.dirty = true; } }); P.ring(g, x + w / 2, y + h - 34, w * 0.34, got ? 0.8 : 0.25); });
      if (P.low) { across(g); return; } const x = T ? 22 : 384, W = P.w - x - 22, q = log[chosen], F = LOG[chosen]; let y = T ? 440 : 258; const [bx, by, bR] = BIG[T ? 'tall' : 'wide']; const name = nameOf(chosen), S = Math.min(21, 21 * W / widthOf(name, 21)); P.ring(g, bx, by, bR, q ? 1 : 0.35); write(g, name, x, y, S, { colour: q ? INK.hot : INK.soft, weight: 1.05 }); write(g, doneWord(log), 22, T ? 240 : 410, 12, { colour: INK.text });
      if (!q) { ['Not hatched yet.', ...howTo(chosen, G.scare?.())].forEach((t, i) => write(g, t, x, y + 32 + i * 24, 13, { colour: INK.text })); return; }
      const rows = [['Weighs', comma(F.weighs) + ' lb'], ['Eats', F.eats]]; rows.forEach(([a, b], i) => { write(g, a, x, y + 30 + i * 23, 12, { colour: INK.soft }); write(g, b, x + 74, y + 30 + i * 23, 13, { colour: INK.hot }); }); F.fact.forEach((t, i) => write(g, t, x, y + 86 + i * 21, 13, { colour: INK.text })); const who = q.names.filter(Boolean).slice(-3); write(g, who.length ? 'Yours: ' + who.join(', ') : q.n + ' hatched', x, y + 86 + F.fact.length * 21 + 10, 12, { colour: INK.soft });
    },
    // (one figure made in a while, so that the page comes up at once)
    stood(dt) {
      const T = P.tall; if ((due -= dt) <= 0) { const k = [chosen, ...KINDS].find((q) => !small.has(q)); if (k) { due = 0.07; const M = isle.models?.get(modelFor(k, 0.1, nameOf(k))); if (M) { const F = wireBeast(M), of = F.group.userData.first.geometry; F.small = shapeOf(of); F.dark = shapeOf(of); F.group.visible = false; for (const g of [F.group, F.small, F.dark]) P.join(g); small.set(k, F); } else small.set(k, null); } }
      for (const F of small.values()) if (F) F.group.visible = F.dark.visible = false;
      for (const q of standing(KINDS, log, chosen)) {
        const F = small.get(q.kind); if (!F) continue; if (q.big) { const [x, y, R, h] = bigOf(T), g = q.lit ? F.group : F.dark; P.stand(g, x, y, Math.min(1.9 * R / F.long, h / F.high), 0.9 + P.t * 0.3); continue; }
        const [x, y, w, h] = place(q.place, T); F.small.userData.u.uLit.value = q.lit ? 1 : 0; P.stand(F.small, x + w / 2, y + h - 34, Math.min(0.76 * w / F.long, (h - 48) / F.high), 1.15 + (q.lit ? P.t * 0.3 + q.place : 0));
      }
    },
  });
  return Object.assign(P, { choose(k) { if (EGGS[k]) { chosen = k; P.dirty = true; } }, get chosen() { return chosen; }, figures: small });
}
