// THE HOLOGRAM: a panel of light in the 3D world, and the light that carries it up from its emitter.
//   A panel is a drawing (lines and letters, frame.js and type.js) on a sheet that lets the world through: the light in it
//   is added, its blue film dims what is behind so that the words read in full daylight. It is thrown up from below: a
//   bright line, then the sheet climbs, torn sideways a little while it settles; it folds down the same way.
//   const P = new Panel({ w, h, draw(g, P) {...}, s: metres a pixel, curve })   its drawing in pixels from its top left
//     P.group (add it to a scene; its middle is the panel's middle, x right, y up, in pixels scaled by s)
//     P.show(on), P.open (0 .. 1), P.dirty = true (draw it again), P.update(dt)
//     P.hit(id, x, y, w, h, { click, hold, tip })   while drawing: a place that answers; P.at(px, py) -> region
//     P.items([{ key, id, x, y, size, hot }])       the solid things standing in it (items.js)
//   const C = makeCone()   C.set(from, panel) each frame: the light from an emitter (a point in the world) to the panel
import * as THREE from 'three';
import { on } from './dials.js?v=2';
import { UNIT, onSized } from './unit.js?v=1';
import { ItemView } from './items.js?v=6';

// what every hologram shares: the clock, and the dials' numbers
export const HU = { uTime: { value: 0 }, uScan: { value: new THREE.Vector2(1, 1) }, uFlick: { value: 0.5 }, uDay: { value: 1 }, uRays: { value: 1 } };
let RES = 1.5; const all = new Set();
on('scan', (v) => HU.uScan.value.set(...v)); on('flicker', (v) => { HU.uFlick.value = v; });
on('rays', (v) => { HU.uRays.value = v[0]; });
on('writing', (v) => { RES = v; for (const p of all) p.resize(); }); onSized(() => { for (const p of all) p.resize(); });          // (where a point is more than a pixel the drawing is made finer, by a quarter at the most: it would be large)
const fineness = () => RES * Math.min(1.25, UNIT.k);

export const HASH = `float h1( float n ) { return fract( sin( n * 91.345 ) * 47453.545 ); }
float h2( vec2 p ) { p = fract( p * vec2( 0.1031, 0.1030 ) ); p += dot( p, p.yx + 33.33 ); return fract( ( p.x + p.y ) * p.x ); }`;
const PV = `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }`;
const PF = `varying vec2 vUv; uniform sampler2D uMap; uniform float uTime, uFlick, uOpen, uDay, uSeed, uAlpha; uniform vec2 uScan, uSize;
${HASH}
void main() {
  float front = uOpen * 1.06, v = vUv.y, un = 1.0 - smoothstep( 0.0, 1.0, uOpen );
  if ( v > front ) discard;
  // (torn sideways in strips while it rises, and for a blink now and then once it is up)
  float strip = floor( v * 46.0 ), tick = floor( uTime * 22.0 ), blink = step( 0.9965, h1( floor( uTime * 9.0 ) + uSeed ) ) * uFlick;
  float tear = ( h2( vec2( strip, tick + uSeed ) ) - 0.5 ) * ( un * 0.09 * step( 0.45, h2( vec2( strip + 3.0, tick ) ) ) + blink * 0.012 * step( 0.8, h2( vec2( strip, tick + 9.0 ) ) ) );
  vec4 c = texture2D( uMap, vec2( ( vUv.x - 0.5 ) / mix( 0.82, 1.0, uOpen ) + 0.5 + tear, v ) );
  // scan lines: one every three pixels of the drawing, let go of where they are finer than the screen
  float y = v * uSize.y, fine = 1.0 - smoothstep( 0.7, 1.7, fwidth( y ) );
  c.rgb *= 1.0 - uScan.x * fine * 0.2 * ( 0.5 + 0.5 * cos( y * 2.0943951 ) );
  float climb = fract( uTime * 0.13 + uSeed ), band = exp( -pow( ( v - climb * 1.3 + 0.15 ) * 11.0, 2.0 ) ) * uScan.y;
  c.rgb *= 1.0 + band * 0.42; c.a *= 1.0 + band * 0.12;
  float lit = 1.0 + uFlick * ( 0.035 * sin( uTime * 41.0 + uSeed ) + 0.045 * sin( uTime * 7.3 + uSeed * 2.0 ) - blink * 0.14 );
  // (brightest low down, toward the light it comes from)
  c.rgb *= lit * mix( 1.16, 0.96, v ) * uDay;
  float edge = exp( -( front - v ) * 26.0 ) * smoothstep( 1.0, 0.86, uOpen ) * step( 0.004, vUv.x ) * smoothstep( 0.5, 0.36, abs( vUv.x - 0.5 ) );
  c.rgb += vec3( 0.55, 0.85, 1.0 ) * edge; c.a = max( c.a, edge * 0.6 );
  gl_FragColor = vec4( c.rgb, c.a ) * uAlpha;
}`;
let seeds = 1;
export const M = 34;                     // the room round a drawing for its frame's steps and glow (pixels)
export class Panel {
  constructor({ w, h, draw, s = 0.002, curve = 0, depth = true, order = 20, items = true }) {
    this.w = w; this.h = h; this.drawIt = draw; this.group = new THREE.Group(); this.group.scale.setScalar(s); this.curve = curve;
    this.canvas = document.createElement('canvas'); this.g = this.canvas.getContext('2d'); this.regions = []; this.hot = null; this.views = new Map(); this.order = order; this.withItems = items;
    this.open = 0; this.want = 0; this.dirty = true; this.alpha = 1; this.speed = 2.6;
    this.tex = new THREE.CanvasTexture(this.canvas); this.tex.premultiplyAlpha = true; this.tex.colorSpace = THREE.NoColorSpace; this.tex.anisotropy = 8;
    this.u = { uMap: { value: this.tex }, uOpen: { value: 0 }, uSeed: { value: (seeds++ * 0.37) % 1 }, uAlpha: { value: 1 }, uSize: { value: new THREE.Vector2(w, h) }, ...HU };
    this.mat = new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: PV, fragmentShader: PF, transparent: true, depthWrite: false, depthTest: depth, side: THREE.DoubleSide,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation, toneMapped: false });
    this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), this.mat); this.mesh.renderOrder = order; this.mesh.userData.panel = this; this.group.add(this.mesh); this.group.visible = false;
    this.size(w, h); all.add(this);
  }
  size(w, h, top = 0) {                // (top: so much more room over it than M, for tabs higher than that: low.js)
    this.w = w; this.h = h; this.top = top; const W = w + 2 * M, H = h + 2 * M + top; this.u.uSize.value.set(W, H);
    this.mesh.geometry.dispose(); const n = this.curve ? 24 : 1, q = new THREE.PlaneGeometry(W, H, n, 1), p = q.attributes.position; if (top) q.translate(0, top / 2, 0);
    for (let i = 0; i < p.count; i++) p.setZ(i, this.bend(p.getX(i))); this.mesh.geometry = q; this.resize();
  }
  bend(x) { return this.curve ? this.curve * x * x / (this.w / 2) : 0; }
  resize() { const R = fineness(), W = Math.round((this.w + 2 * M) * R), H = Math.round((this.h + 2 * M + this.top) * R); if (this.canvas.width === W && this.canvas.height === H) return; this.canvas.width = W; this.canvas.height = H; this.tex.dispose(); this.dirty = true; }
  // a place in the drawing (pixels from its top left) in the group's own space
  spot(x, y, z = 0, v = new THREE.Vector3()) { const X = x - this.w / 2; return v.set(X, this.h / 2 - y, this.bend(X) + z); }
  show(on) { this.want = on ? 1 : 0; if (on) this.group.visible = true; }
  hit(id, x, y, w, h, o = {}) { this.regions.push({ id, x, y, w, h, ...o }); return this.hot === id; }
  at(px, py, pad = 0) { for (let i = this.regions.length - 1; i >= 0; i--) { const r = this.regions[i]; if (px >= r.x - pad && px <= r.x + r.w + pad && py >= r.y - pad && py <= r.y + r.h + pad) return r; } return null; }
  // where a ray meets it: { x, y (pixels), distance } or null
  meet(ray) { if (!this.group.visible || this.open < 0.6 || !this.want) return null; const hit = ray.intersectObject(this.mesh, false)[0]; if (!hit) return null; return { x: hit.uv.x * (this.w + 2 * M) - M, y: (1 - hit.uv.y) * (this.h + 2 * M + this.top) - M - this.top, distance: hit.distance }; }
  setHot(id) { if (id === this.hot) return; this.hot = id; this.dirty = true; this.onHot?.(id); }
  items(list) {
    const keep = new Set();
    for (const q of list) {
      keep.add(q.key); let v = this.views.get(q.key);
      if (v && v.id !== q.id) { this.group.remove(v.group); v.dispose(); v = null; }
      if (!v) { v = new ItemView(q.id, { order: this.order + 2, depth: this.mat.depthTest }); this.views.set(q.key, v); this.group.add(v.group); this.spot(q.x, q.y, q.z ?? q.size * 0.42, v.group.position); v.size = q.size; v.goal = v.group.position.clone(); }
      this.spot(q.x, q.y, q.z ?? q.size * 0.42, v.goal); v.goalSize = q.size; v.hot = !!q.hot; v.high = 1 - (q.y + M + this.top) / (this.h + 2 * M + this.top); v.lively = q.lively ?? 0; v.dim = q.dim ? 0.35 : 1;
    }
    for (const [k, v] of this.views) if (!keep.has(k)) { this.group.remove(v.group); v.dispose(); this.views.delete(k); }
  }
  draw() {
    const g = this.g, k = this.canvas.width / (this.w + 2 * M); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, this.canvas.width, this.canvas.height); g.setTransform(k, 0, 0, k, M * k, (M + this.top) * k); g.globalAlpha = 1;
    this.regions = []; this.drawIt(g, this); this.tex.needsUpdate = true; this.dirty = false;
  }
  update(dt) {
    if (this.open !== this.want) { const d = dt * (this.want ? this.speed : this.speed * 1.3); this.open = this.want ? Math.min(1, this.open + d) : Math.max(0, this.open - d); if (!this.open) { this.group.visible = false; this.onShut?.(); } }
    if (!this.group.visible) return;
    if (this.dirty) this.draw();
    const e = 1 - Math.pow(1 - this.open, 2.2); this.u.uOpen.value = e; this.u.uAlpha.value = this.alpha;
    for (const v of this.views.values()) v.update(dt, THREE.MathUtils.clamp((e * 1.06 - v.high) * 6, 0, 1) * this.alpha);
  }
  dispose() { all.delete(this); this.tex.dispose(); this.mat.dispose(); this.mesh.geometry.dispose(); for (const v of this.views.values()) v.dispose(); this.group.removeFromParent(); }
}

// THE LIGHT FROM THE EMITTER: four sheets from a point to the panel's four edges, bright at the emitter, thinning out as
// they reach it, streaked with rays; and motes of dust drifting up in it
const CF = `varying vec2 vC; uniform float uTime, uOpen, uRays, uFlick, uSeed, uSoft; ${HASH}
void main() {
  float t = vC.x, a = vC.y; if ( t > uOpen * 1.1 ) discard;
  float ray = 1.0; if ( uRays > 0.5 ) { float q = a * 23.0, i = floor( q ), f = fract( q ); f = f * f * ( 3.0 - 2.0 * f ); float s = floor( uTime * 3.0 ), k = fract( uTime * 3.0 );
    ray = mix( mix( h2( vec2( i, s ) ), h2( vec2( i + 1.0, s ) ), f ), mix( h2( vec2( i, s + 1.0 ) ), h2( vec2( i + 1.0, s + 1.0 ) ), f ), k ); ray = 0.3 + 1.25 * ray * ray; }
  float k = pow( 1.0 - t, 1.6 ) * 0.5 + 0.055 * ( 1.0 - t );
  k *= ray * uSoft * ( 1.0 + uFlick * 0.08 * sin( uTime * 37.0 + uSeed ) );
  gl_FragColor = vec4( vec3( 0.25, 0.62, 1.0 ) * k, k * 0.12 );
}`;
const DOT = (() => { const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d'), r = g.createRadialGradient(16, 16, 0, 16, 16, 16); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.3, 'rgba(160,220,255,.6)'); r.addColorStop(1, 'rgba(60,150,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 32, 32); return new THREE.CanvasTexture(c); })();
export const softDot = () => DOT;
const PRE = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation, toneMapped: false };
export const LIGHT = PRE;
export function makeCone({ depth = true, order = 18, soft = 1 } = {}) {
  const g = new THREE.BufferGeometry(), N = 14, pos = new Float32Array((N + 1) * 2 * 4 * 3), c = [], idx = [];
  for (let e = 0; e < 4; e++) for (let i = 0; i <= N; i++) { const b = (e * (N + 1) + i) * 2; c.push(0, e + i / N, 1, e + i / N); if (i < N) idx.push(b, b + 1, b + 2, b + 2, b + 1, b + 3); }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aC', new THREE.Float32BufferAttribute(c, 2)); g.setIndex(idx);
  const u = { uOpen: { value: 0 }, uSeed: { value: Math.random() }, uSoft: { value: soft }, ...HU };
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u, vertexShader: 'attribute vec2 aC; varying vec2 vC; void main() { vC = aC; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }', fragmentShader: CF, side: THREE.DoubleSide, ...PRE, depthTest: depth }));
  mesh.frustumCulled = false; mesh.renderOrder = order; mesh.visible = false; const group = new THREE.Group(); group.add(mesh);
  // the dust: each mote has its own place in the light and its own pace
  let motes = null; const seeds = [], P = new THREE.Vector3(), Q = new THREE.Vector3(), corner = [0, 1, 2, 3].map(() => new THREE.Vector3());
  on('rays', (v) => {
    if (motes) { group.remove(motes); motes.geometry.dispose(); motes.material.dispose(); motes = null; } const n = v[1]; if (!n) return;
    seeds.length = 0; for (let i = 0; i < n; i++) seeds.push([Math.random(), Math.random(), Math.random(), 0.03 + Math.random() * 0.07]);
    const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    motes = new THREE.Points(mg, new THREE.PointsMaterial({ map: DOT, color: 0x9adcff, size: 0.018, transparent: true, depthWrite: false, depthTest: depth, blending: THREE.AdditiveBlending, opacity: 0.55, toneMapped: false })); motes.frustumCulled = false; motes.renderOrder = order; group.add(motes);
  });
  return { group, u,
    // from: the emitter in the world; the panel's own corners, a little in from its frame
    set(from, panel, wide = 0.05) {
      const on = panel.group.visible && panel.open > 0; mesh.visible = on; if (motes) motes.visible = on && panel.open > 0.6; if (!on) return;
      u.uOpen.value = Math.min(1, panel.open * 1.5); panel.group.updateWorldMatrix(true, false);
      [[0, panel.h], [panel.w, panel.h], [panel.w, 0], [0, 0]].forEach(([x, y], i) => panel.group.localToWorld(panel.spot(x, y, 0, corner[i])));
      const up = P.set(corner[3].x - corner[0].x, corner[3].y - corner[0].y, corner[3].z - corner[0].z).normalize().clone(), right = Q.copy(corner[1]).sub(corner[0]).normalize().clone();
      const lens = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => from.clone().addScaledVector(right, a * wide).addScaledVector(up, b * wide * 0.4)); let k = 0;
      for (let e = 0; e < 4; e++) for (let i = 0; i <= N; i++) { const s = i / N; P.lerpVectors(lens[e], lens[(e + 1) % 4], s); pos[k++] = P.x; pos[k++] = P.y; pos[k++] = P.z; P.lerpVectors(corner[e], corner[(e + 1) % 4], s); pos[k++] = P.x; pos[k++] = P.y; pos[k++] = P.z; }
      g.attributes.position.needsUpdate = true;
      if (motes) { const a = motes.geometry.attributes.position; seeds.forEach(([x, y, z, sp], i) => { const t = (y + HU.uTime.value * sp) % 1; P.lerpVectors(corner[0], corner[1], x); Q.lerpVectors(corner[3], corner[2], x); P.lerp(Q, z); P.lerpVectors(from, P, t); a.setXYZ(i, P.x, P.y, P.z); }); a.needsUpdate = true; }
    } };
}

// a sign kept whole on the screen, however near its edge the thing it belongs to is (s: its metres a point of its own; on a low screen a sign is drawn larger, so that is more than a pixel)
// (from the sides, and from the top: beside a big animal, on a low screen, its name stood half out of the picture)
// -> how much smaller it has to be: 1, or less where it hangs between the small map and the screen's edge on a phone held upright (the first stone's sign was cut off at the left there); LEAST: no smaller than that
const IN = new THREE.Vector3(), RT = new THREE.Vector3(), soft = (k) => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); };
// what a page has in its screen's own corners (the small map, a thumb's buttons): [how many pixels wide, from how far down the screen (0 to 1)], or null. A sign that hangs as low as that stands beside it, not under it
// top: what lies across the middle of its top just now (the storage bar): [half as wide, how far down it comes, pixels], or null. A sign that would be under it hangs below it.   tall: how many pixels high the screen is
export const EDGE = { left: null, right: null, top: null, tall: 0 };
// THE PAGES THAT ARE UP: each says so itself, asked whenever it matters: who -> () => its box [x, y, half as wide, half as high] in points from the screen's middle, y up; true: all of the screen; or nothing: it is not up. What only
// says where somebody is (over.js) is not read through a page
export const PAGES = new Map();
export function covered(x, y, wide = 0, high = 0) { for (const f of PAGES.values()) { const b = f(); if (b === true || (b && Math.abs(x - b[0]) < wide + b[2] && Math.abs(y - b[1]) < high + b[3])) return true; } return false; }
const LEAST = 0.72;
// (and from the bottom: below: so many points hang under it, the other signs of the same thing. On a low screen the fourth sign at a tame animal was under its edge)
export function keepIn(P, camera, s, below = 0) {
  IN.copy(P.group.position).applyMatrix4(camera.matrixWorldInverse); if (IN.z > -0.3) return 1; const hh = -IN.z * Math.tan(camera.fov * Math.PI / 360), hw = hh * camera.aspect, px = EDGE.tall ? 2 * hh / EDGE.tall : s, full = P.w / 2 * s, tall = P.h / 2 * s, T = EDGE.top; let wide = full, high = tall, k = 1;
  const air = (e, low) => (e ? 12 * s + (e[0] * px - 4 * s) * soft((low - e[1] + 0.08) / 0.08) : 12 * s), seenAcross = Math.abs(IN.x) < Math.max(hw * 1.15, hw + wide), seenUp = IN.y < Math.max(hh * 1.15, hh + high);
  // (any of it to be seen: then all of it. Twice over: one that hangs lower because of the bar has to keep clear of the corner it came down to as well)
  let x = IN.x, y = IN.y; for (let n = 0; n < 2; n++) {
    if (seenAcross) { const low = 0.5 - (y - high) / (2 * hh), l = air(EDGE.left, low), r = air(EDGE.right, low); k = Math.max(LEAST, Math.min(1, (hw - (l + r) / 2) / full)); wide = full * k; high = tall * k; const a = -hw + wide + l, b = hw - wide - r; x = a > b ? (a + b) / 2 : Math.max(a, Math.min(b, IN.x)); }
    const top = hh - high - 8 * s - (T ? T[1] * px * soft((T[0] + 40 - (Math.abs(x) - wide) / px) / 40) : 0); y = IN.y > top && seenUp ? top : IN.y;
  }
  { const foot = Math.min(hh, -hh + (below ? (below + 20) * s * k : high) + 8 * s); if (y < foot && IN.y > -hh - high) y = foot; }
  P.group.position.addScaledVector(RT.set(1, 0, 0).applyQuaternion(camera.quaternion), x - IN.x).addScaledVector(RT.set(0, 1, 0).applyQuaternion(camera.quaternion), y - IN.y); return k;
}
