// A ROPE AS IT IS DRAWN: a round tube along places that move, laid afresh every frame, its three strands twisted round it in the picture on it; and the loop of one round an animal's neck,
// fitted once to the neck of each model. For a rope of any kind between two moving things (lead.js, bridge.js); how it hangs is ropesum.js's.
//   makeTube(material, { most, sides, thick })     one mesh for ropes of up to so many places       .lay(at, n, { closed, from, flat })    at: x, y, z after another      .show(on)     .dispose()
//   ropeStuff()                                    the material every rope wears (one of it for all of them)
//   loopOf(M)                                      { bone, ring: [[x, y, z] ...] seen from that bone, knot: which of them hangs lowest, r: how thick the neck is there }, in the model's own measure; null: it has no neck
import * as THREE from 'three';
import { Body } from '../../labs/dino/bodies.js?v=22';

let stuff = null; const TWIST = 0.085;          // (metres of rope one turn of its strands takes)
export function ropeStuff() {
  if (stuff) return stuff; const W = 64, H = 32, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), I = g.createImageData(W, H);
  // (three strands: stripes at a slant, dark in the grooves between them; the colour of the saddle's rope ladder)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const f = (((x / W + y / H) * 3) % 1), l = (0.5 + 0.66 * Math.pow(Math.sin(f * Math.PI), 0.6)) * (0.93 + 0.07 * Math.sin(x * 2.1 + y * 5.3)), i = (y * W + x) * 4; I.data[i] = Math.min(255, 158 * l); I.data[i + 1] = Math.min(255, 133 * l); I.data[i + 2] = Math.min(255, 94 * l); I.data[i + 3] = 255; }
  g.putImageData(I, 0, 0); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return (stuff = new THREE.MeshStandardMaterial({ map: t, roughness: 1 }));
}

const A = new THREE.Vector3(), B = new THREE.Vector3(), D = new THREE.Vector3(), N = new THREE.Vector3(), O = new THREE.Vector3();
export function makeTube(material = ropeStuff(), { most = 26, sides = 6, thick = 0.014 } = {}) {
  const ring = sides + 1, g = new THREE.BufferGeometry(), p = new Float32Array(most * ring * 3), n = new Float32Array(most * ring * 3), uv = new Float32Array(most * ring * 2), idx = [], dyn = (a, k) => new THREE.BufferAttribute(a, k).setUsage(THREE.DynamicDrawUsage);
  for (let i = 0; i + 1 < most; i++) for (let k = 0; k < sides; k++) { const a = i * ring + k, b = a + ring; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  g.setAttribute('position', dyn(p, 3)); g.setAttribute('normal', dyn(n, 3)); g.setAttribute('uv', dyn(uv, 2)); g.setIndex(idx); g.setDrawRange(0, 0); const m = new THREE.Mesh(g, material); m.frustumCulled = false; m.castShadow = true; m.receiveShadow = true; m.visible = false; m.name = 'rope';
  return Object.assign(m, {
    show(on) { m.visible = on; }, dispose() { m.removeFromParent(); g.dispose(); }, thick,
    lay(at, count, { closed = false, thick: r = m.thick } = {}) {
      const c = Math.min(most - (closed ? 1 : 0), count), all = closed ? c + 1 : c, q = (i, v) => { const j = (closed ? (i + c) % c : Math.max(0, Math.min(c - 1, i))) * 3; return v.set(at[j], at[j + 1], at[j + 2]); }; let long = 0; q(0, B); q(closed ? -1 : 0, A);
      // (its round is carried along from place to place, so that it is not wrung where it bends)
      for (let i = 0; i < all; i++) {
        const here = q(i, B); D.copy(q(i + 1, O)).sub(q(i - 1, A)); if (D.lengthSq() < 1e-12) D.set(0, 1, 0); D.normalize(); if (i === 0) { N.set(Math.abs(D.y) > 0.9 ? 1 : 0, Math.abs(D.y) > 0.9 ? 0 : 1, 0); } N.addScaledVector(D, -N.dot(D)); if (N.lengthSq() < 1e-6) N.set(D.y, -D.x, 0.01); N.normalize(); O.crossVectors(D, N); if (i) long += here.distanceTo(q(i - 1, A));
        for (let k = 0; k <= sides; k++) { const a = k / sides * Math.PI * 2, co = Math.cos(a), s = Math.sin(a), j = (i * ring + k) * 3, x = N.x * co + O.x * s, y = N.y * co + O.y * s, z = N.z * co + O.z * s; n[j] = x; n[j + 1] = y; n[j + 2] = z; p[j] = here.x + x * r; p[j + 1] = here.y + y * r; p[j + 2] = here.z + z * r; const t = (i * ring + k) * 2; uv[t] = long / TWIST; uv[t + 1] = k / sides; }
      }
      g.setDrawRange(0, Math.max(0, all - 1) * sides * 6); for (const a of ['position', 'normal', 'uv']) g.attributes[a].needsUpdate = true; m.visible = true;
    },
  });
}

// WHERE A LOOP LIES ROUND A NECK: half way up it, across it, on the skin of the model standing at rest; and from then on it goes with that bone
const loops = new Map(), AROUND = 20, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export function loopOf(M) {
  if (loops.has(M.name)) return loops.get(M.name); const b = new Body(M, 1), v = new THREE.Vector3(), names = [], bones = new Map(); let F = null; b.pose({ a: { clip: 'Idle', t: 0.4, w: 1 } }); b.o.updateMatrixWorld(true); b.o.traverse((o) => { if (o.isBone) { bones.set(o.name, o); if (/^neck/.test(o.name)) names.push(o.name); } }); names.sort((p, q) => parseInt(p.slice(5)) - parseInt(q.slice(5))); const chain = [...names, ...(bones.has('head') ? ['head'] : [])].map((n) => bones.get(n));
  if (chain.length > 1) {
    const at = chain.map((o) => o.getWorldPosition(new THREE.Vector3())), long = at[0].distanceTo(at[at.length - 1]), slab = Math.max(0.01, long * 0.09), skin = [];
    // (its neck's own skin: what goes with the head alone, a frill, a crest or horns that hang back over the neck, is not gone round)
    for (const o of b.meshes) { const P = o.geometry.attributes.position, SI = o.geometry.attributes.skinIndex, SW = o.geometry.attributes.skinWeight; if (!o.isSkinnedMesh || !SI) continue; const part = o.skeleton.bones.map((q) => (/^neck/.test(q.name) ? 1 : /^head|^jaw/.test(q.name) ? 2 : 0));
      for (let k = 0; k < P.count; k++) { let w = 0, h = 0; for (let j = 0; j < 4; j++) { const t = part[SI.getComponent(k, j)], u = SW.getComponent(k, j); if (t === 1) w += u; else if (t === 2) h += u; } if (w + h < 0.45 || h > 0.7) continue; v.fromBufferAttribute(P, k); o.applyBoneTransform(k, v); v.applyMatrix4(o.matrixWorld); skin.push(v.x, v.y, v.z); } }
    const lens = at.map((p, i) => (i ? p.distanceTo(at[i - 1]) : 0)), all = lens.reduce((a, c) => a + c, 0), on = (u) => { let l = clamp(u) * all, i = 1; for (; i < at.length - 1 && l > lens[i]; i++) l -= lens[i]; return [i - 1, at[i - 1].clone().lerp(at[i], clamp(l / (lens[i] || 1)))]; };
    // (three places along it are tried, and the one where it is slimmest is taken, the middle sooner than the others)
    for (const u of [0.5, 0.34, 0.66]) {
      const [i, mid] = on(u), way = on(u + 0.25)[1].sub(on(u - 0.25)[1]).normalize(), side = new THREE.Vector3(1, 0, 0).addScaledVector(way, -way.x).normalize(), up = new THREE.Vector3().crossVectors(way, side).normalize(), far = new Float64Array(AROUND); if (up.y < 0) { up.negate(); side.negate(); }
      for (let k = 0; k < skin.length; k += 3) { v.set(skin[k], skin[k + 1], skin[k + 2]).sub(mid); if (Math.abs(v.dot(way)) > slab) continue; const x = v.dot(side), y = v.dot(up), a = Math.atan2(x, -y) /* (0: right under it) */, j = ((Math.round(a / (2 * Math.PI) * AROUND) % AROUND) + AROUND) % AROUND; far[j] = Math.max(far[j], Math.hypot(x, y)); }
      const full = far.filter((r) => r > 0).length; if (!full) continue;
      // (a gap in the round has its neighbours' measure; what stands out is not gone round: no further than one and a half times the middle one)
      for (let t = 0; t < AROUND; t++) for (let j = 0; j < AROUND; j++) if (!far[j]) { const l = far[(j + AROUND - 1) % AROUND], r = far[(j + 1) % AROUND]; if (l || r) far[j] = Math.max(l, r); } const sorted = [...far].sort((p, q) => p - q), most = sorted[AROUND >> 1] * 1.45, near = far.map((r) => Math.min(r, most)), smooth = near.map((r, j) => Math.max(r, (near[(j + AROUND - 1) % AROUND] + r + near[(j + 1) % AROUND]) / 3)), cost = smooth.reduce((a, c) => a + c, 0) / AROUND * (1 + Math.abs(u - 0.5) * 0.8) * (full < AROUND * 0.5 ? 1.5 : 1); if (F && cost >= F.cost) continue;
      const home = chain[i].matrixWorld.clone().invert(), out = []; for (let j = 0; j < AROUND; j++) { const a = j / AROUND * 2 * Math.PI, r = smooth[j]; out.push(mid.clone().addScaledVector(side, Math.sin(a) * r).addScaledVector(up, -Math.cos(a) * r).applyMatrix4(home).toArray()); }
      F = { bone: chain[i].name, ring: out, knot: 0, r: sorted[AROUND >> 1], mid: mid.clone().applyMatrix4(home).toArray(), head: chain[chain.length - 1].name, low: at[0].y, cost, u, full };
    }
  }
  b.dispose(); loops.set(M.name, F); return F;
}
