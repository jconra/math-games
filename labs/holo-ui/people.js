// YOU AND YOUR PARTNER: two of Pi Nebula's crew (kit/crew.js) in its field researchers' clothes, stand-ins until the game's
// own people are chosen. A tool picked goes into the closed hand (grip.js); the partner goes about the clearing on small errands,
// which the marker over them names. And the wireframe figure for the inventory: this same person, drawn as lines.
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { loadCrew, makeCrew } from '../../pi-nebula/kit/crew.js';
import { addMoves } from '../../pi-nebula/src/moves.js';
import { solidMaterial, toolModel, PX } from './items.js?v=3';
import { HU, LIGHT } from './holo.js?v=3';
import { heightAt, SPOT } from './stage.js?v=4';
import { Grip } from './grip.js?v=1';
import { besideOf } from './swing.js?v=1';

// (?you=woman: the woman is you and the man the partner, to try everything on the other skeleton)
const MAN = { suit: 'fieldResearcherMan', head: 't2', hair: 'crop', colours: { job: 'explorer' } }, WOMAN = { suit: 'fieldResearcherWoman', head: 't3', hair: 'ponytail', colours: { job: 'explorer' } }, swap = new URLSearchParams(location.search).get('you') === 'woman', WHO = swap ? { you: WOMAN, partner: MAN } : { you: MAN, partner: WOMAN };
export const PARTNER = swap ? 'Sam' : 'Mara';       // (stand-in names)
// THE CALM STANDING POSE: the crew kit's own, made from this clip at load (arms by the sides, palms to the thighs), as Pi
// Nebula's people stand; the plain Idle clips hold the arms wide
export const STAND = 'Stand_Listen';
const turnTo = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;

class Body {
  // (nr: which person, so that no two breathe at one pace or start together)
  constructor(c, nr, tools) { this.c = c; this.root = c.root; this.x = 0; this.z = 0; this.yaw = 0; this.clip = ''; this.speed = 0; this.nr = nr; c.root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = false; o.frustumCulled = false; } }); this.moves = addMoves(c); this.grip = new Grip(c, { ground: heightAt, tools }); this.stand(0); }
  // (v: metres a second, for a walk or a run: the legs keep step with the ground)
  play(name, fade = 0.22, v = 0, at = 1) { this.speed = v; const sp = at !== 1 ? at : v && this.c.stride[name] ? Math.round(v / this.c.stride[name] * 20) / 20 : 1; if (name === this.clip && sp === this.pace) return; const fresh = name !== this.clip; this.clip = name; this.pace = sp; this.c.play(name, { fade, speed: sp }); if (fresh && name === STAND) { const a = this.c.person.cur; a.time = Math.random() * a.getClip().duration; } }
  stand(fade = 0.3) { this.play(STAND, fade, 0, 0.92 + this.nr * 0.13); }
  // -> how many blows of the axe landed. (Standing, the crew's own small life: the weight over from one leg to the other now
  // and then, moves.js STANCE; not while the feet are planted for the axe)
  step(dt) {
    const J = this.grip.job; if (J) { const F = J.from ||= [this.x, this.z, this.yaw]; if (!J.out) { const k = this.grip.w; this.x = F[0] + (J.stand[0] - F[0]) * k; this.z = F[1] + (J.stand[1] - F[1]) * k; this.yaw = turnTo(F[2], J.stand[2], k); } }
    this.moves.stand = this.clip === STAND && !J ? 1 : 0; this.root.position.set(this.x, heightAt(this.x, this.z), this.z); this.root.rotation.y = this.yaw; const hits = this.grip.before(dt); this.c.update(dt); this.grip.after(dt, this.speed); return hits;
  }
}
export async function makePeople(scene) {
  const lib = await loadCrew(); const [a, b] = await Promise.all([makeCrew(lib, WHO.you, { far: true }), makeCrew(lib, WHO.partner)]), tools = new THREE.Group(); scene.add(tools);
  const you = new Body(a, 0, tools), partner = new Body(b, 1, tools); scene.add(you.root, partner.root); [you.x, you.z] = SPOT.start; you.yaw = Math.PI; const B = a.bones; let hits = 0;
  // ── the tool in the hand: grip.js closes the hand on it ──
  const mesh = (id) => { const m = new THREE.Mesh(toolModel(id), solidMaterial()); m.castShadow = true; m.frustumCulled = false; return m; }, hold = (id) => you.grip.hold(id, mesh);
  // ── the partner's errands ──
  const jobs = [['Warming by the fire', SPOT.fire[0] + 1.35, SPOT.fire[1] - 0.95, 9, SPOT.fire], ['Looking for berries', 7.0, -2.6, 8, [9, -5]], ['Sorting logs', SPOT.pile[0] + 1.2, SPOT.pile[1] - 0.5, 8, SPOT.pile], ['Keeping watch', 0.6, -7.6, 8, [2, -20]]]; let job = 0, left = 9; [partner.x, partner.z] = jobs[0].slice(1, 3); partner.doing = jobs[0][0]; partner.yaw = -1.9;
  const errand = (dt) => {
    const [name, x, z, stay, at] = jobs[job], dx = x - partner.x, dz = z - partner.z, d = Math.hypot(dx, dz);
    if (d > 0.12) { const v = Math.min(1.25, d * 2 + 0.2); partner.yaw = turnTo(partner.yaw, Math.atan2(dx, dz), 1 - Math.exp(-dt * 6)); partner.x += dx / d * v * dt; partner.z += dz / d * v * dt; partner.play('Walk', 0.22, v); partner.doing = 'Walking'; left = stay; }
    else { partner.yaw = turnTo(partner.yaw, Math.atan2(at[0] - partner.x, at[1] - partner.z), 1 - Math.exp(-dt * 4)); partner.stand(0.35); partner.doing = name; left -= dt; if (left < 0) { job = (job + 1) % jobs.length; } }
  };
  return { you, partner, hold, get inHand() { return you.grip.want; }, get hits() { return hits; }, edge: (v) => you.grip.edge(v), wrist: (v = new THREE.Vector3()) => B.WristL.getWorldPosition(v), figure: () => figureOf(a),
    // where to stand to fell a tree: [x, z], a point to face, the bearing from the trunk. sight: the bearing it is watched from
    // (they stand beside the trunk to it), or null (seen through their own eyes: on the side they came from)
    spot(t, sight = null, free) { const T = trunkOf(t), G = you.grip, own = Math.atan2(you.x - T.x, you.z - T.z), b = sight == null ? own : besideOf(sight, own, (k) => !free || free(...G.spot(k, T))), [x, z, yaw] = G.spot(b, T); return [x, z, [x + Math.sin(yaw), z + Math.cos(yaw)], b]; }, chop: (t, n, seed, bearing) => you.grip.chop(trunkOf(t), n, seed, bearing),
    update(dt, idle) { if (!idle) errand(dt); hits = you.step(dt); partner.step(idle ? 0 : dt); } };
}
// (a tree's trunk where it is cut, metres)
const trunkOf = (t) => ({ x: t.x + t.mid[0], z: t.z + t.mid[1], y: t.y, radius: t.girth });

// ── THE FIGURE: the person's own body as they stand, taken once, its far triangles for the lines, shown as a wireframe ──
const FV = `attribute vec3 aBary; varying vec3 vB, vN, vE; varying float vY; void main() { vB = aBary; vN = normalMatrix * normal; vec4 e = modelViewMatrix * vec4( position, 1.0 ); vE = -e.xyz; vY = position.y; gl_Position = projectionMatrix * e; }`;
const FF = `varying vec3 vB, vN, vE; varying float vY; uniform float uPx, uAlpha, uTime, uOpen; uniform vec2 uScan;
void main() {
  vec3 w = vB / max( fwidth( vB ), vec3( 1e-5 ) ); float q = min( min( w.x, w.y ), w.z ), big = 1.0 / max( max( max( fwidth( vB.x ), fwidth( vB.y ) ), fwidth( vB.z ) ), 1e-5 ), few = smoothstep( 1.0, 9.0, big ), line = ( 1.0 - smoothstep( uPx * 0.25, uPx * 0.25 + 0.95, q ) ) * mix( 0.14, 0.62, few );
  float rim = pow( 1.0 - abs( dot( normalize( vN ), normalize( vE ) ) ), 2.2 ), sweep = exp( -pow( ( vY - fract( uTime * 0.16 ) * 2.3 + 0.2 ) * 9.0, 2.0 ) ) * uScan.y;
  if ( vY > uOpen * 2.0 ) discard;
  float k = 0.05 + line * 0.75 + rim * 0.75 + sweep * ( 0.12 + line * 0.7 ); gl_FragColor = vec4( mix( vec3( 0.16, 0.55, 1.0 ), vec3( 0.7, 0.92, 1.0 ), clamp( rim + line * 0.4, 0.0, 1.0 ) ) * k, 0.18 + k * 0.3 ) * uAlpha;
}`;
function figureOf(c) {
  c.setFar(true); c.root.updateMatrixWorld(true); const inv = c.root.matrixWorld.clone().invert(), pos = [], v = new THREE.Vector3();
  c.root.traverse((o) => { if (!o.isMesh || !o.visible) return; const g = o.geometry, ix = g.index, n = ix ? ix.count : g.attributes.position.count, m = inv.clone().multiply(o.matrixWorld), start = g.drawRange.start, end = Math.min(n, start + g.drawRange.count), at = g.attributes.position;
    const all = new Float32Array(at.count * 3); for (let i = 0; i < at.count; i++) { v.fromBufferAttribute(at, i); if (o.isSkinnedMesh) o.applyBoneTransform(i, v); v.applyMatrix4(m); v.toArray(all, i * 3); }
    for (let i = start; i < end; i++) { const k = (ix ? ix.getX(i) : i) * 3; pos.push(all[k], all[k + 1], all[k + 2]); } });
  c.setFar(false); let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g = mergeVertices(g, 0.0015); g.computeVertexNormals(); g = g.toNonIndexed(); const n = g.attributes.position.count, b = new Float32Array(n * 3); for (let i = 0; i < n; i++) b[i * 3 + i % 3] = 1; g.setAttribute('aBary', new THREE.BufferAttribute(b, 3));
  const u = { uAlpha: { value: 1 }, uOpen: { value: 1 }, uPx: PX, uTime: HU.uTime, uScan: HU.uScan }, group = new THREE.Group(), first = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ colorWrite: false, transparent: true })), body = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u, vertexShader: FV, fragmentShader: FF, ...LIGHT, depthFunc: THREE.LessEqualDepth }));
  first.renderOrder = 1; body.renderOrder = 2; first.frustumCulled = body.frustumCulled = false; group.add(first, body); group.userData = { u, first, body, triangles: n / 3 }; return group;
}
