// YOU AND YOUR PARTNER: two of Pi Nebula's crew (kit/crew.js) in its field researchers' clothes, stand-ins until the game's
// own people are chosen. The one in hand is the tool picked last; the partner goes about the clearing on small errands,
// which the marker over them names. And the wireframe figure for the inventory: this same person, drawn as lines.
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { loadCrew, makeCrew } from '../../pi-nebula/kit/crew.js';
import { solidMaterial, toolModel, PX } from './items.js?v=1';
import { HU, LIGHT } from './holo.js?v=1';
import { heightAt, SPOT } from './stage.js?v=1';

const WHO = { you: { suit: 'fieldResearcherMan', head: 't2', hair: 'crop', colours: { job: 'explorer' } }, partner: { suit: 'fieldResearcherWoman', head: 't3', hair: 'ponytail', colours: { job: 'explorer' } } };
export const PARTNER = 'Mara';                      // (a stand-in name)
const turnTo = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;

class Body {
  constructor(c) { this.c = c; this.root = c.root; this.x = 0; this.z = 0; this.yaw = 0; this.clip = ''; this.speed = 0; c.root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = false; o.frustumCulled = false; } }); this.play('Idle', 0); }
  // (v: metres a second, for a walk or a run: the legs keep step with the ground)
  play(name, fade = 0.22, v = 0, at = 1) { const sp = at !== 1 ? at : v && this.c.stride[name] ? Math.round(v / this.c.stride[name] * 20) / 20 : 1; if (name === this.clip && sp === this.pace) return; this.clip = name; this.pace = sp; this.c.play(name, { fade, speed: sp }); }
  // walking there by itself, or by the player's hand: v metres a second along yaw
  step(dt) { this.root.position.set(this.x, heightAt(this.x, this.z), this.z); this.root.rotation.y = this.yaw; this.c.update(dt); }
}
export async function makePeople(scene) {
  const lib = await loadCrew(); const [a, b] = await Promise.all([makeCrew(lib, WHO.you, { far: true }), makeCrew(lib, WHO.partner)]);
  const you = new Body(a), partner = new Body(b); scene.add(you.root, partner.root); [you.x, you.z] = SPOT.start; you.yaw = Math.PI;
  // ── the tool in the hand: along the line from the little finger to the first, its blade away from the knuckles ──
  const tools = {}, held = new THREE.Group(); scene.add(held); let inHand = null; const B = a.bones, p1 = new THREE.Vector3(), p2 = new THREE.Vector3(), p3 = new THREE.Vector3(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), m4 = new THREE.Matrix4();
  function hold(id) { inHand = id; for (const k in tools) tools[k].visible = k === id; if (id && !tools[id]) { const g = toolModel(id); if (g) { const m = tools[id] = new THREE.Mesh(g, solidMaterial()); m.castShadow = true; held.add(m); } } }
  function carry() {
    held.visible = !!inHand && you.root.visible; if (!held.visible) return; B.WristR.getWorldPosition(p1); B.Middle1R.getWorldPosition(p2); X.copy(p2).sub(p1).normalize(); B.Index1R.getWorldPosition(p3); B.Pinky1R.getWorldPosition(Y); Y.subVectors(p3, Y).normalize(); Z.crossVectors(X, Y).normalize(); Y.crossVectors(Z, X);
    m4.makeBasis(X, Y, Z); held.quaternion.setFromRotationMatrix(m4); held.position.copy(p1).lerp(p2, 0.95);
  }
  // ── the partner's errands ──
  const jobs = [['Warming by the fire', SPOT.fire[0] + 1.35, SPOT.fire[1] - 0.95, 9, SPOT.fire], ['Looking for berries', 7.0, -2.6, 8, [9, -5]], ['Sorting logs', SPOT.pile[0] + 1.2, SPOT.pile[1] - 0.5, 8, SPOT.pile], ['Keeping watch', 0.6, -7.6, 8, [2, -20]]]; let job = 0, left = 9; [partner.x, partner.z] = jobs[0].slice(1, 3); partner.doing = jobs[0][0]; partner.yaw = -1.9;
  const errand = (dt) => {
    const [name, x, z, stay, at] = jobs[job], dx = x - partner.x, dz = z - partner.z, d = Math.hypot(dx, dz);
    if (d > 0.12) { const v = Math.min(1.25, d * 2 + 0.2); partner.yaw = turnTo(partner.yaw, Math.atan2(dx, dz), 1 - Math.exp(-dt * 6)); partner.x += dx / d * v * dt; partner.z += dz / d * v * dt; partner.play('Walk', 0.22, v); partner.doing = 'Walking'; left = stay; }
    else { partner.yaw = turnTo(partner.yaw, Math.atan2(at[0] - partner.x, at[1] - partner.z), 1 - Math.exp(-dt * 4)); partner.play('Idle_Neutral', 0.35); partner.doing = name; left -= dt; if (left < 0) { job = (job + 1) % jobs.length; } }
  };
  return { you, partner, hold, get inHand() { return inHand; }, axeAt: (v = new THREE.Vector3()) => held.localToWorld(v.set(0.1, 0.52, 0)), wrist: (v = new THREE.Vector3()) => B.WristL.getWorldPosition(v), figure: () => figureOf(a),
    update(dt, idle) { if (!idle) errand(dt); you.step(dt); partner.step(idle ? 0 : dt); carry(); } };
}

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
