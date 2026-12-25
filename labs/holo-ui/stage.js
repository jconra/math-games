// THE STAGE: a clearing to try the screens in, and nothing more: gently rolling ground, a sky, a few of the Flora Library's
// trees and ferns, the lab's crate with the emitter in its lid, a fire pit, a stump, some logs. Three of the trees can be
// felled. All sizes are metres; the trees' trunks are as thick as their questions say (their radius in inches).
import * as THREE from 'three';
import { makeCloudSky } from '../../pi-nebula/src/planet/cloudSky.js';
import { Flora } from '../flora/lib/flora.js?v=55';
import { makeFire, FIRE_U } from '../../shared/fire/fire.js?v=1';
import { on } from './dials.js?v=2';
import { CUT } from './swing.js?v=1';
import { solidMaterial, logModel, modelOf } from './items.js?v=3';
import { outline } from './frame.js?v=1';

export const SPOT = { crate: [-2.2, -0.6], fire: [3.7, 0.6], pile: [-0.7, -4.6], stump: [-5.2, 1.2], start: [-0.4, 4.4] };
export const TREES = [{ radius: 2, x: 1.3, z: -2.5, seed: 7 }, { radius: 3, x: 4.6, z: -5.6, seed: 12 }, { radius: 2, x: -5.3, z: -3.6, seed: 21 }];
// two stand-ins to hang the other gathering questions on (the real ones are the island's own): a boulder and a berry bush
export const THINGS = [{ kind: 'stone', x: -5.0, z: -1.0, wide: 0.62, high: 0.8, gives: 6, word: 'Split' }, { kind: 'berries', x: -3.0, z: -3.3, wide: 0.55, high: 1.0, gives: 24, word: 'Pick' }];
export const SUN = new THREE.Vector3(0.55, 0.72, 0.5).normalize();
const INCH = 0.0254;
// (the notch the axe makes: the bark gone and pale wood showing, a wedge on the side it is cut from, taller with every blow;
// uNotch: that side's way across, how far along the work is 0 to 1, the height of the cut)
const NOTCH = `  if ( uNotch.z > 0.0 ) { float side = dot( normalize( vCutL.xz - uMid ), uNotch.xy ), tall = uNotch.w * 0.095 * ( 0.45 + 0.55 * uNotch.z ) * smoothstep( 0.62 - 0.8 * uNotch.z, 1.0, side ), up = ( vCutL.y - uNotch.w ) / max( tall, 1e-4 );
    if ( abs( up ) < 1.0 && length( vCutL.xz - uMid ) < uNotch.w * 0.4 ) gl_FragColor.rgb = mix( vec3( 0.36, 0.22, 0.11 ), up > 0.0 ? vec3( 0.62, 0.44, 0.25 ) : vec3( 0.86, 0.66, 0.4 ), smoothstep( 0.0, 0.3, abs( up ) ) ); }
`;
// the shape of the ground: nearly level in the clearing, rolling up into low hills round it
const hash = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); };
const noise = (x, z) => { const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return (hash(i, j) * (1 - a) + hash(i + 1, j) * a) * (1 - b) + (hash(i, j + 1) * (1 - a) + hash(i + 1, j + 1) * a) * b; };
export const REACH = 42;                 // the land the map shows: this far each way
export const heightAt = (x, z) => { const r = Math.hypot(x, z), k = Math.min(1, Math.max(0, (r - 10) / 30)), hills = (noise(x * 0.055 + 9, z * 0.055 + 4) * 0.72 + noise(x * 0.13, z * 0.13 + 7) * 0.28); return (noise(x * 0.3, z * 0.3) - 0.5) * 0.05 + k * k * (3 - 2 * k) * (hills * 9.5 - 1.6); };

export function makeStage({ renderer, scene, tier, inTests }) {
  const group = new THREE.Group(); scene.add(group);
  // ── light and sky ──
  const sky = makeCloudSky({ horizon: 0xc3d6dc, zenith: 0x4f8cc4, radius: 700 }); sky.uniforms.sunDirSky.value.copy(SUN); sky.uniforms.cloudCover.value = 0.42; group.add(sky.mesh);
  const sun = new THREE.DirectionalLight(0xfff0d8, 3.1), hemi = new THREE.HemisphereLight(0xcfe0ee, 0x54523a, 1.0); sun.position.copy(SUN).multiplyScalar(40); const c = sun.shadow.camera; c.left = c.bottom = -11; c.right = c.top = 11; c.near = 5; c.far = 80; sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.02; group.add(sun, sun.target, hemi);
  on('shadows', (v) => { renderer.shadowMap.enabled = v > 0; sun.castShadow = v > 0; if (v) { sun.shadow.mapSize.setScalar(v); sun.shadow.map?.dispose(); sun.shadow.map = null; } scene.traverse((o) => { if (o.material && !o.material.isShaderMaterial) o.material.needsUpdate = true; }); });
  // ── the ground: grass and trodden earth, worked out a pixel at a time (from the Wormhole Lab's grass), and the planning grid thrown on it ──
  const G = { uGrid: { value: 0 }, uAt: { value: new THREE.Vector2() }, uGlow: { value: 1 }, uTime: { value: 0 }, uHaze: { value: new THREE.Color(0xc3d6dc) } }; on('grid', (v) => { G.uGlow.value = v; });
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.97, metalness: 0 }), spots = [[...SPOT.crate, 1.5], [...SPOT.fire, 2.0], [...SPOT.stump, 1.0], [...SPOT.start, 1.3], [0.4, 1.4, 1.7]].map((s) => `d = max( d, 1.0 - smoothstep( ${(s[2] * 0.35).toFixed(2)}, ${s[2].toFixed(2)}, distance( p, vec2( ${s[0].toFixed(2)}, ${s[1].toFixed(2)} ) ) + ( mid - 0.5 ) * 1.6 ) );`).join('\n');
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, G); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vG;').replace('#include <project_vertex>', '#include <project_vertex>\nvG = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vG; uniform float uGrid, uGlow, uTime; uniform vec2 uAt; uniform vec3 uHaze;
float h2( vec2 p ) { p = fract( p * vec2( 0.1031, 0.1030 ) ); p += dot( p, p.yx + 33.33 ); return fract( ( p.x + p.y ) * p.x ); }
float n2( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( h2( i ), h2( i + vec2( 1, 0 ) ), f.x ), mix( h2( i + vec2( 0, 1 ) ), h2( i + vec2( 1, 1 ) ), f.x ), f.y ); }
float f2( vec2 p ) { return n2( p ) * 0.5 + n2( p * 2.1 + 7.3 ) * 0.27 + n2( p * 4.3 + 1.7 ) * 0.15 + n2( p * 8.9 ) * 0.08; }
float lines( vec2 p, float s, float w ) { vec2 q = p / s, f = fwidth( q ), d = abs( fract( q - 0.5 ) - 0.5 ) / max( f, vec2( 1e-5 ) ); vec2 k = 1.0 - smoothstep( w, w + 1.0, d ); return max( k.x, k.y ) * clamp( 0.35 / max( f.x, f.y ), 0.0, 1.0 ); }`).replace('#include <color_fragment>', `
  vec2 p = vG.xz; float away = length( p - cameraPosition.xz ), near = 1.0 - smoothstep( 5.0, 30.0, distance( vG, cameraPosition ) );
  float broad = f2( p * 0.05 ), mid = f2( p * 0.45 + 3.1 ), clump = n2( p * 3.1 ), blade = n2( vec2( p.x * 46.0, p.y * 19.0 ) ) * 0.55 + n2( vec2( p.y * 52.0 + 5.0, p.x * 17.0 ) ) * 0.45;
  vec3 c = mix( vec3( 0.062, 0.098, 0.03 ), vec3( 0.13, 0.155, 0.055 ), smoothstep( 0.2, 0.8, broad * 0.7 + mid * 0.3 ) ); c *= 0.8 + 0.4 * clump; c *= mix( 1.0, 0.45 + 1.1 * blade, near * 0.8 );
  float d = 0.0; ${spots}
  float clod = n2( p * 9.0 ) * 0.6 + n2( p * 27.0 ) * 0.4; vec3 soil = vec3( 0.155, 0.112, 0.072 ) * ( 0.62 + 0.75 * clod ); d = max( d * 0.9, smoothstep( 0.66, 0.8, mid ) * 0.45 ); c = mix( c, soil, smoothstep( 0.25, 0.75, d + ( clod - 0.5 ) * 0.5 ) );
  diffuseColor.rgb = mix( c, uHaze * 0.42, smoothstep( 45.0, 260.0, away ) * 0.9 );`).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  // THE PLANNING GRID: blue light thrown down on the land, spreading out from the pointer; a brighter line every five metres
  if ( uGrid > 0.001 ) {
    float r = distance( vG.xz, uAt ), open = uGrid * 26.0, k = ( 1.0 - smoothstep( open - 3.0, open, r ) ) * exp( -r * 0.075 );
    float a = lines( vG.xz, 1.0, 0.35 ), b = lines( vG.xz, 5.0, 0.9 ), soft = 0.0, wave = 0.0;
    if ( uGlow > 0.5 ) { vec2 q = abs( fract( vG.xz - 0.5 ) - 0.5 ); soft = exp( -min( q.x, q.y ) * 26.0 ) * 0.28; wave = exp( -pow( ( r - open + 1.6 ) * 0.9, 2.0 ) ) * ( 1.0 - smoothstep( 0.86, 1.0, uGrid ) ) * 1.4; }
    // (light on the ground: it takes away the daylight's yellow there as it adds its blue)
    diffuseColor.rgb *= 1.0 - ( 0.42 + 0.5 * max( a, b ) ) * k; totalEmissiveRadiance += vec3( 0.012, 0.15, 1.0 ) * ( a * 0.9 + b * 1.35 + soft + 0.05 ) * k * 1.15 + vec3( 0.2, 0.6, 1.0 ) * wave * exp( -r * 0.05 ) * ( 0.25 + a );
  }`);
  };
  const N = 150, gg = new THREE.PlaneGeometry(2 * 95, 2 * 95, N, N).rotateX(-Math.PI / 2), gp = gg.attributes.position; for (let i = 0; i < gp.count; i++) { let x = gp.getX(i) / 95, z = gp.getZ(i) / 95; x = Math.sign(x) * Math.pow(Math.abs(x), 1.6) * 95; z = Math.sign(z) * Math.pow(Math.abs(z), 1.6) * 95; gp.setXYZ(i, x, heightAt(x, z), z); } gg.computeVertexNormals();
  const ground = new THREE.Mesh(gg, mat); ground.receiveShadow = true; ground.name = 'ground'; group.add(ground);
  const skirt = new THREE.Mesh(new THREE.RingGeometry(94, 690, 48, 1).rotateX(-Math.PI / 2), mat); skirt.position.y = 1.2; group.add(skirt);

  // ── the plants ──
  const BACK = [['banyan', 7, 15, 34, 0.75], ['roundCrown', 12, 14, 38, 0.72], ['eucalyptus', 9, 17, 40, 0.8], ['palm', 9, 10, 26, 0.85]], NEAR = [['treeFern', 9, 7.5, 20, 1], ['banana', 7, 8, 18, 1], ['elephantEar', 10, 6, 16, 1], ['groundFern', 46, 3.5, 17, 1.25], ['tuftTall', 150, 2.2, 20, 0.8], ['tuftShort', 260, 1.6, 15, 1.1]];
  const flora = new Flora({ renderer, plants: ['aspen', 'blueberry', ...BACK.map((b) => b[0]), ...NEAR.map((b) => b[0])], scale: tier === 'gaming' ? 1 : 0.5, barkDepth: tier === 'potato' ? 1 : 2 });
  flora.setSun(SUN); flora.setWind(1, 0.4, 0.5);
  const R = (() => { let a = 91; return () => { a = (a * 16807) % 2147483647; return a / 2147483647; }; })(), kept = [...Object.values(SPOT).map((s) => [...s, 1.7]), ...TREES.map((t) => [t.x, t.z, 0.5]), ...THINGS.map((t) => [t.x, t.z, t.wide + 0.3]), [0.5, 1.5, 2.2], [-1, 2.4, 1.6], [6.4, -1.6, 0.9]], taken = [];
  const big = [];
  const put = (list, solid) => list.map(([id, n, r0, r1, size]) => {
    const f = flora.field(id, n, { quality: tier === 'potato' ? 'potato' : 'normal', seed: 5, growth: 1 }), at = [];
    for (let tries = 0; at.length < n && tries < n * 60; tries++) { const a = R() * Math.PI * 2, r = r0 + (r1 - r0) * Math.sqrt(R()), x = Math.cos(a) * r, z = Math.sin(a) * r, k = solid ? 3.4 : 0; if (kept.some((q) => Math.hypot(q[0] - x, q[1] - z) < q[2] + k * 0.3) || (solid && taken.some((q) => Math.hypot(q[0] - x, q[1] - z) < k))) continue; if (solid) { taken.push([x, z]); big.push({ x, z, id }); } at.push([x, z]); }
    at.sort((p, q) => Math.hypot(...p) - Math.hypot(...q)); at.forEach(([x, z], i) => f.place(i, x, heightAt(x, z) - 0.03, z, R() * 6.28, size * (0.8 + 0.4 * R()))); f.count = at.length; f.placed(); group.add(f); if (f.userData.shadow) { f.userData.shadow.count = at.length; if (!solid) group.add(f.userData.shadow); } f.userData.all = at.length; return f;
  });
  put(BACK, true); const small = put(NEAR, false); on('plants', (v) => { for (const f of small) { f.count = Math.ceil(f.userData.all * v); if (f.userData.shadow) f.userData.shadow.count = f.count; } });

  // ── the trees that can be felled: the library's own shader, told where to stop drawing: `foot` (the stump is left below
  // it) and the plane of the beam that takes the fallen tree away (chop.js) ──
  const wood = solidMaterial();
  const trees = TREES.map((T, i) => {
    const plant = flora.plant('aspen', { quality: tier === 'potato' ? 'normal' : 'gaming', seed: T.seed, growth: 0.5 }), p = plant.geometry.attributes, y = heightAt(T.x, T.z);
    // (its trunk's thickness at the cut, measured, then the whole tree sized so that it is what the question says)
    let r = 0, n = 0; for (let k = 0; k < p.position.count; k++) { const h = p.position.getY(k), d = Math.hypot(p.position.getX(k), p.position.getZ(k)); if (p.aWind.getW(k) > 0.75 && h > 0.2 && h < 1.1 && d < 0.16) { r += d; n++; } } r = n ? r / n : 0.064;
    const size0 = T.radius * INCH / r; let cx = 0, cz = 0, cn = 0, cr = 0; const near = (k) => { const h = p.position.getY(k) * size0; return p.aWind.getW(k) > 0.75 && Math.abs(h - CUT) < 0.16 && Math.hypot(p.position.getX(k), p.position.getZ(k)) < 0.2; };
    // (the trunk's own middle and thickness at the cut, for the axe: trunks are never quite straight)
    for (let k = 0; k < p.position.count; k++) if (near(k)) { cx += p.position.getX(k); cz += p.position.getZ(k); cn++; } if (cn) { cx /= cn; cz /= cn; for (let k = 0; k < p.position.count; k++) if (near(k)) cr += Math.hypot(p.position.getX(k) - cx, p.position.getZ(k) - cz); cr /= cn; } else cr = r;
    const size = T.radius * INCH / r, was = plant.material, m = was.clone(), U = { uFoot: { value: -1 }, uPlane: { value: new THREE.Vector4(0, 0, 0, 1e6) }, uNotch: { value: new THREE.Vector4(1, 0, 0, CUT / size) }, uMid: { value: new THREE.Vector2(cx, cz) } }; m.uniforms = { ...was.uniforms, ...U }; m.defines = { ...was.defines }; m.extensions = { ...was.extensions };
    m.vertexShader = was.vertexShader.replace('void main() {', 'varying vec3 vCutP, vCutL; varying float vFoot;\nvoid main() {').replace(/\}\s*$/, '  vCutP = vW; vCutL = position; vFoot = position.y;\n}');
    m.fragmentShader = was.fragmentShader.replace('void main() {', 'varying vec3 vCutP, vCutL; varying float vFoot; uniform float uFoot; uniform vec4 uPlane, uNotch; uniform vec2 uMid;\nvoid main() {\n  float beamed = dot( vCutP, uPlane.xyz ) - uPlane.w; if ( vFoot < uFoot || beamed > 0.0 ) discard;').replace(/\}\s*$/, `${NOTCH}  gl_FragColor.rgb = mix( gl_FragColor.rgb, vec3( 0.45, 0.85, 1.0 ), exp( beamed * 5.0 ) * 0.92 );\n}`);
    plant.material = m; const hinge = new THREE.Group(); hinge.position.set(T.x, y + CUT, T.z); plant.scale.setScalar(size); plant.position.y = -CUT; hinge.add(plant); group.add(hinge); const shade = plant.children[0]; if (shade) { plant.remove(shade); shade.scale.setScalar(size); shade.position.set(T.x, y, T.z); group.add(shade); }
    // (the stump is the same tree's own foot, drawn only below the cut, with the cut's rings on it)
    const sm = m.clone(); sm.uniforms = { ...m.uniforms, uFoot: { value: CUT / size } }; sm.defines = { ...m.defines }; sm.extensions = { ...m.extensions }; sm.vertexShader = m.vertexShader; sm.fragmentShader = m.fragmentShader.replace('vFoot < uFoot', 'vFoot > uFoot').replace('beamed > 0.0', 'false').replace(/  gl_FragColor.rgb = mix\( gl_FragColor.rgb, vec3\( 0.45[^\n]*\n/, '');
    const stump = new THREE.Group(), foot = new THREE.Mesh(plant.geometry, sm), top = new THREE.Mesh(logModel(0.05, cr * size * 0.82, 30 + i), wood); foot.scale.setScalar(size); foot.frustumCulled = false; foot.onBeforeRender = plant.onBeforeRender; top.position.set(cx * size, CUT - 0.021, cz * size); stump.add(foot, top); stump.position.set(T.x, y, T.z); stump.rotation.y = 0; stump.visible = false; group.add(stump);
    return { ...T, i, y, cut: CUT, mid: [cx * size, cz * size], girth: cr * size, high: plant.userData.plant.height * size, hinge, plant, shade, stump, foot: U.uFoot, plane: U.uPlane, footAt: CUT / size, state: 'up', shake: 0, at: new THREE.Vector3(T.x, y, T.z),
      notch(k, dx = U.uNotch.value.x, dz = U.uNotch.value.y) { const l = Math.hypot(dx, dz) || 1; U.uNotch.value.set(dx / l, dz / l, k, CUT / size); },
      stand() { this.state = 'up'; this.notch(0); hinge.quaternion.identity(); hinge.visible = true; stump.visible = false; if (shade) shade.visible = true; U.uFoot.value = -1; U.uPlane.value.set(0, 0, 0, 1e6); this.shake = 0; } };
  });

  // ── the boulder and the bush ── (take(u): how much of it has gone, 0 to 1; stand(): back as it was)
  const things = THINGS.map((T, i) => {
    const y = heightAt(T.x, T.z), g = new THREE.Group(); g.position.set(T.x, y, T.z); group.add(g); let take; const stone = T.kind === 'stone';
    if (stone) { const lumps = [[0, 0.27, 0, 1.28, 0.4], [0.52, 0.1, 0.3, 0.42, 2.1], [-0.55, 0.08, 0.22, 0.34, 4.0]].map(([x, h, z, s, a]) => { const q = new THREE.Mesh(modelOf('stone'), wood); q.position.set(x, h, z); q.rotation.set(a * 0.3, a, 0); q.scale.setScalar(s); q.castShadow = q.receiveShadow = true; g.add(q); return [q, s]; }); take = (u) => lumps.forEach(([q, s], j) => { const k = Math.max(0, Math.min(1, u * 1.6 - (2 - j) * 0.3)); q.scale.setScalar(s * Math.sqrt(1 - k) || 1e-4); q.visible = k < 1; }); }
    else { const plant = flora.plant('blueberry', { quality: tier === 'potato' ? 'potato' : 'normal', seed: 4, growth: 1 }), s = T.high / plant.userData.plant.height; plant.scale.setScalar(s); g.add(plant); const N = 46, dots = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.021, 1), new THREE.MeshStandardMaterial({ color: 0x3a4a9c, roughness: 0.45 }), N), m = new THREE.Matrix4(); for (let k = 0; k < N; k++) { const a = k * 2.39996, up = 0.28 + 0.62 * ((k * 0.618) % 1), r = T.wide * (0.5 + 0.24 * hash(k, 2)) * Math.sqrt(Math.max(0.1, 1 - Math.pow((up - 0.62) * 2.2, 2))); dots.setMatrixAt(k, m.makeTranslation(Math.cos(a) * r, up * T.high, Math.sin(a) * r)); } dots.castShadow = true; dots.frustumCulled = plant.frustumCulled = false; g.add(dots); take = (u) => { dots.count = Math.round(N * (1 - u)); }; }
    return { ...T, i, y, at: new THREE.Vector3(T.x, y, T.z), group: g, state: 'up', shake: 0, bits: stone ? [0x8d8f91, 0xa9abad, 0x6d6f70] : [0x6f8f45, 0x86a552, 0x3a4a9c], take(u) { take(u); if (u >= 1) this.state = 'down'; }, stand() { this.state = 'up'; this.shake = 0; take(0); g.rotation.set(0, 0, 0); }, update(dt) { if (this.shake > 0) { this.shake = Math.max(0, this.shake - dt * 2.5); g.rotation.z = Math.sin(this.shake * 30) * 0.03 * this.shake; } } };
  });

  // ── the crate: the lab's own, its corners cut at 45 degrees as the holograms' are, tied round with island rope ──
  const crate = new THREE.Group(); const white = new THREE.MeshStandardMaterial({ color: 0xc9cfd3, roughness: 0.5, metalness: 0.15 }), dark = new THREE.MeshStandardMaterial({ color: 0x23292e, roughness: 0.6, metalness: 0.35 }), blue = new THREE.MeshStandardMaterial({ color: 0x0a2a44, emissive: 0x3fb2ff, emissiveIntensity: 1.5, roughness: 0.3 });
  const slab = (w, h, d, cut, m, x = 0, y = 0, z = 0) => { const s = new THREE.Shape(outline(-w / 2, -h / 2, w, h, { cut }).map((q) => new THREE.Vector2(q[0], q[1]))), g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 1, steps: 1 }).translate(0, 0, -d / 2), q = new THREE.Mesh(g, m); q.position.set(x, y, z); q.castShadow = q.receiveShadow = true; crate.add(q); return q; };
  slab(1.12, 0.46, 0.66, 0.07, white, 0, 0.31); slab(1.18, 0.09, 0.72, 0.02, dark, 0, 0.09); slab(1.16, 0.1, 0.7, 0.03, dark, 0, 0.58); for (const x of [-0.44, 0.44]) { slab(0.1, 0.5, 0.74, 0.02, dark, x, 0.32); }
  for (const z of [0.352, -0.352]) { slab(0.5, 0.2, 0.012, 0.05, dark, 0, 0.32, z); slab(0.38, 0.018, 0.02, 0.004, blue, 0, 0.255, z * 1.012); }
  const ring = (r0, r1, h, m, y) => { const q = new THREE.Mesh(new THREE.LatheGeometry([[r0, 0], [r0, h], [r1, h], [r1 + 0.012, h * 0.6], [r1 + 0.012, 0]].map((v) => new THREE.Vector2(...v)), 24), m); q.position.y = y; q.castShadow = true; crate.add(q); return q; };
  ring(0.075, 0.13, 0.035, dark, 0.638); const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.074, 0.074, 0.02, 24), blue.clone()); lens.position.y = 0.654; crate.add(lens); ring(0.155, 0.165, 0.012, blue, 0.638);
  const rope = (pts, r) => { const q = new THREE.Mesh(tubeOf(pts, r), wood); q.castShadow = true; crate.add(q); };
  for (const dx of [-0.27, -0.235]) rope([[dx, 0.0, 0.375], [dx, 0.6, 0.375], [dx, 0.645, 0.33], [dx, 0.645, -0.33], [dx, 0.6, -0.375], [dx, 0.0, -0.375], [dx, 0.02, 0], [dx, 0.0, 0.375]].map((v) => new THREE.Vector3(...v)), 0.013);
  crate.position.set(SPOT.crate[0], heightAt(...SPOT.crate), SPOT.crate[1]); crate.rotation.y = 0.34; group.add(crate); crate.updateMatrixWorld(true); const emitter = new THREE.Vector3(0, 0.67, 0).applyMatrix4(crate.matrixWorld);
  function tubeOf(pts, r) { const cv = new THREE.CurvePath(); for (let i = 0; i + 1 < pts.length; i++) cv.add(new THREE.LineCurve3(pts[i], pts[i + 1])); const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(cv.getSpacedPoints(60)), 90, r, 6).toNonIndexed(), n = g.attributes.position.count; g.setAttribute('aCell', new THREE.Float32BufferAttribute(new Float32Array(n).fill(14), 1)); const uv = g.attributes.uv; for (let i = 0; i < n; i++) uv.setXY(i, uv.getY(i), uv.getX(i) * 34); return g; }

  // ── the fire pit, its ring of stones, the stump to sit on ──
  const fy = heightAt(...SPOT.fire), fire = makeFire({ width: 0.72, logs: 6, lay: 'tent', flames: 1, sparks: 0.7, quality: tier, ground: (x, z) => heightAt(SPOT.fire[0] + x, SPOT.fire[1] + z) - fy }); FIRE_U.uBright.value = 1.7; fire.group.position.set(SPOT.fire[0], fy, SPOT.fire[1]); group.add(fire.group);
  for (let i = 0; i < 11; i++) { const a = i / 11 * 6.283, q = new THREE.Mesh(modelOf('stone'), wood), s = 0.27 + 0.07 * hash(i, 3); q.scale.setScalar(s); q.position.set(SPOT.fire[0] + Math.cos(a) * 0.66, fy + 0.07, SPOT.fire[1] + Math.sin(a) * 0.66); q.rotation.set(i, i * 2.3, i * 0.7); q.castShadow = q.receiveShadow = true; group.add(q); }
  const seat = new THREE.Mesh(logModel(0.5, 0.24, 61), wood); seat.position.set(SPOT.stump[0], heightAt(...SPOT.stump) + 0.2, SPOT.stump[1]); seat.castShadow = seat.receiveShadow = true; group.add(seat);
  return { group, sky, sun, hemi, ground, grid: G, flora, trees, things, big, crate, lens, emitter, fire, wood,
    update(t, dt, camera) { G.uTime.value = t; flora.update(t); sky.update(camera, dt); fire.update(camera); } };
}
