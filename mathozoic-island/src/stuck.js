// WHAT IS IN THE AIR, AND WHERE IT STAYS: arrows, spears, bullets and bolts on their way (flight.js), each with a thin line of light behind it for a moment; arrows and spears stay where they stick, glint now and then, and are
// taken up again. Only so many arrows stay (a dial): the oldest sinks away first.
//   const K = makeStuck({ scene, isle, mesh(id), reach(p, way, long), had, saved })
//   K.shoot({ from, at, per, d, speed, id (what stays: 'arrow', 'dart', 'shortdart', 'spear', or null), thick, on(hit) })     let go; on(): what it met, on the frame it is seen
//   K.near(p, r) -> those within r; K.take(L) they are lifted out (gone); K.most = n, K.trail = 0..1       K.update(dt, camera)       K.plain()
import * as THREE from 'three';
import { launch, step } from './flight.js?v=2';

const Y = new THREE.Vector3(0, 1, 0), clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), GOLD = new THREE.Color(1.0, 0.93, 0.74);
export function makeStuck({ scene, isle, mesh, reach = null, had = [], most = 14, saved = () => {} }) {
  const flying = [], stuck = [], V = new THREE.Vector3(), Q = new THREE.Quaternion(), K = { most, trail: 1, flying, stuck };
  // the line behind what flies: one strip each, turned to the eye
  const lineGeo = new THREE.BufferGeometry(); lineGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, -0.5, 0, 0, 0.5, 0, 0, -0.5, 1, 0, 0.5, 1]), 3)); lineGeo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 0, 1, 1, 0, 1, 1]), 2)); lineGeo.setIndex([0, 2, 1, 1, 2, 3]);
  const lineMat = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uK: { value: 1 }, uC: { value: new THREE.Color(0.86, 0.93, 1) } }, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }', fragmentShader: 'varying vec2 vUv; uniform float uK; uniform vec3 uC; void main() { float a = vUv.x * vUv.x * ( 1.0 - abs( vUv.y * 2.0 - 1.0 ) ) * uK; gl_FragColor = vec4( uC, a ); }' });
  // (a glint: a small cross of light over what lies there)
  const glintMat = new THREE.SpriteMaterial({ map: star(), color: GOLD, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 });
  function star() { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 30); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.16, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.save(); for (const [a, b] of [[1, 0.09], [0.09, 1]]) { g.save(); g.translate(32, 32); g.scale(a, b); g.translate(-32, -32); g.fillRect(0, 0, 64, 64); g.restore(); } g.restore(); return new THREE.CanvasTexture(c); }
  const place = (s) => { V.fromArray(s.way); Q.setFromUnitVectors(Y, V); s.mesh.quaternion.copy(Q); s.mesh.position.fromArray(s.p).addScaledVector(V, -(s.tip - s.deep)); };
  const tipOf = (id) => { const g = mesh.shape(id); g.boundingBox || g.computeBoundingBox(); return g.boundingBox.max.y; };
  function stick(id, p, way, deep = 0.12, t = 0) {
    const m = mesh(id), s = { id, p: [...p], way: [...way], deep, tip: tipOf(id), mesh: m, t, sink: 0, shake: t ? 0 : 1, at: Math.random() * 5 }; m.castShadow = true; scene.add(m); place(s); const g = new THREE.Sprite(glintMat.clone()); g.scale.setScalar(0.4); g.renderOrder = 3; scene.add(g); s.glint = g; stuck.push(s); trim(); return s;
  }
  const small = (s) => /^(arrow|dart|shortdart)$/.test(s.id) && !s.sink; function trim() { let n = stuck.filter(small).length; for (const s of stuck) if (n > K.most && small(s)) { s.sink = 1e-3; n--; } }
  function gone(s) { const i = stuck.indexOf(s); if (i >= 0) stuck.splice(i, 1); scene.remove(s.mesh, s.glint); s.glint.material.dispose(); }
  for (const s of had || []) if (Array.isArray(s) && mesh.shape(s[0])) stick(s[0], s.slice(1, 4), s.slice(4, 7), s[7] || 0.12, 1);
  K.shoot = ({ from, at, per = 0, d = 40, speed = 0, id = null, thick = 0.02, on = () => {}, not = null, fast = false }) => {
    const F = launch({ from, at, per, d, speed, r: thick }), L = new THREE.Mesh(lineGeo, lineMat()); L.frustumCulled = false; L.renderOrder = 4; scene.add(L); const f = { F, id, mesh: id ? mesh(id) : null, tip: id ? tipOf(id) : 0, on, L, over: 0, was: [...F.p], not, fast }; if (f.mesh) { f.mesh.castShadow = true; scene.add(f.mesh); lay(f); } flying.push(f); return f;
  };
  function lay(f) { V.fromArray(f.F.v).normalize(); f.mesh.quaternion.setFromUnitVectors(Y, V); f.mesh.position.fromArray(f.F.p).addScaledVector(V, -f.tip); }
  // (what is about the stretch it flies this frame)
  function world(F, dt) { const l = Math.hypot(...F.v) * dt / 2, x = F.p[0] + F.v[0] * dt / 2, z = F.p[2] + F.v[2] * dt / 2, N = isle.near(x, z, l + 7); for (const a of N.animals) { const m = isle.minds?.mouth?.(a.id); if (m) a.mouth = m; } return { animals: N.animals, trunks: N.trunks, boulders: N.boulders, walls: [...N.fences, ...(N.built || [])], ground: isle.heightAt, water: isle.waterDepthAt, room: reach }; }
  K.world = world;
  // the strip behind it: from where it was to where it is, no longer than 9 m of it
  const lateral = new THREE.Vector3(), along = new THREE.Vector3(), M = new THREE.Matrix4(); function trail(f, camera, dt) {
    const p = V.fromArray(f.F.p), l = Math.min(f.F.far, f.fast ? 26 : 7) * (f.over ? 1 : 1); if (K.trail <= 0 || l < 0.05) { f.L.visible = false; return; } f.L.visible = true; along.fromArray(f.way || f.F.v).normalize(); const a = p.clone().addScaledVector(along, -l - f.tip); lateral.copy(camera.position).sub(p).cross(along).normalize(); const w = f.fast ? 0.035 : 0.022; M.makeBasis(along.clone().cross(lateral), lateral.clone().multiplyScalar(w), along.clone().multiplyScalar(l)); M.setPosition(a); f.L.matrixAutoUpdate = false; f.L.matrix.copy(M); f.L.material.uniforms.uK.value = 0.5 * K.trail * (f.over ? 1 - clamp(f.over / 0.35) : 1); void dt;
  }
  K.update = (dt, camera, now = true) => {
    for (let i = flying.length - 1; i >= 0; i--) {
      const f = flying[i]; if (!f.over) {
        if (now) { const W = world(f.F, dt); if (f.not) for (const a of W.animals) if (f.not(a)) a.not = true; const h = step(f.F, dt, W); if (f.mesh) lay(f); if (h || f.F.t > 9) { f.over = 1e-3; f.way = h ? h.way : f.F.v; if (f.mesh) { scene.remove(f.mesh); f.mesh = null; } if (h) { if (f.id) land(f, h); f.on(h); } } }
      } else if ((f.over += dt) > 0.35) { scene.remove(f.L); f.L.material.dispose(); flying.splice(i, 1); continue; } trail(f, camera, dt);
    }
    for (const s of [...stuck]) {
      s.t += dt; if (s.shake > 0) { s.shake = Math.max(0, s.shake - dt / 0.5); place(s); s.mesh.rotateZ(Math.sin(s.t * 70) * 0.03 * s.shake); s.mesh.rotateX(Math.cos(s.t * 63) * 0.02 * s.shake); } if (s.fall) falls(s, dt);
      if (s.id === 'bolt' && s.t > 60 && !s.sink) s.sink = 1e-3;          // (a ballista's bolt is not picked up: it goes into the ground after a minute)
      if (s.sink) { s.sink += dt / 1.4; s.mesh.position.y -= dt * 0.5; if (s.sink >= 1) { gone(s); continue; } }
      const d = camera.position.distanceTo(s.mesh.position), u = (s.t + s.at) % 5, on = Math.sin(clamp((u - 3.6) / 0.9) * Math.PI) * clamp((34 - d) / 8) * (s.sink || s.id === 'bolt' ? 0 : 1); s.glint.visible = on > 0.01; if (on > 0.01) { s.glint.material.opacity = on * 0.85; s.glint.position.copy(s.mesh.position).addScaledVector(V.fromArray(s.way), -s.tip * 0.72); s.glint.scale.setScalar(0.22 + 0.012 * d + 0.12 * on); }
    }
  };
  // (what struck an animal drops from it to the ground beside it, turning over once, and lies there to be taken; in wood and earth it stays as it went in; off a stone it falls)
  function land(f, h) {
    if (h.what === 'water') { const s = stick(f.id, h.at, h.way, 0.1); s.sink = 1e-3; return; } if (h.what === 'ground' || h.what === 'tree' || h.what === 'wall') { stick(f.id, h.at, h.what === 'ground' && h.way[1] > -0.2 ? tipped(h.way) : h.way, f.id === 'spear' ? 0.16 : f.id === 'shortdart' ? 0.05 : 0.12); saved(); return; }
    const s = stick(f.id, h.at, h.way, 0); s.shake = 0; const k = Math.hypot(h.way[0], h.way[2]) || 1, ux = h.way[0] / k, uz = h.way[2] / k, on = (Math.random() - 0.5) * 0.7, out = [-ux * 2 + uz * on, 1.6, -uz * 2 - ux * on];          // (a good step clear of it, back the way it came: an animal that lies down there would lie on it, and nothing behind a body can be reached)
    s.fall = { v: out, spin: 5 + Math.random() * 3, q: s.mesh.quaternion.clone(), t: 0 };
  }
  const tipped = (w) => { const v = [w[0], -0.32, w[2]], l = Math.hypot(...v); return v.map((q) => q / l); }, X = new THREE.Vector3(1, 0, 0);
  function falls(s, dt) { const f = s.fall, p = s.mesh.position; f.t += dt; f.v[1] -= 9.8 * dt; p.x += f.v[0] * dt; p.y += f.v[1] * dt; p.z += f.v[2] * dt; s.mesh.rotateOnAxis(X, f.spin * dt); const g = isle.heightAt(p.x, p.z) + 0.03; if (p.y <= g && f.v[1] < 0) { const a = Math.random() * 6.28, e = 0.4, gx = (isle.heightAt(p.x + e, p.z) - isle.heightAt(p.x - e, p.z)) / (2 * e), gz = (isle.heightAt(p.x, p.z + e) - isle.heightAt(p.x, p.z - e)) / (2 * e), w = [Math.sin(a), gx * Math.sin(a) + gz * Math.cos(a), Math.cos(a)], l = Math.hypot(...w); s.way = w.map((v) => v / l); s.p = [p.x + s.way[0] * s.tip, g + s.way[1] * s.tip, p.z + s.way[2] * s.tip]; s.deep = 0; s.fall = null; place(s); saved(); } }
  K.near = (p, r) => stuck.filter((s) => s.id !== 'bolt' && !s.sink && !s.fall && Math.hypot(s.mesh.position.x - p.x, s.mesh.position.z - p.z) < r && Math.abs(s.mesh.position.y - p.y) < 2.6);
  K.there = (L) => L.filter((s) => stuck.includes(s) && !s.sink);
  K.take = (L) => { for (const s of L) gone(s); saved(); }; K.set = (o) => { if (o.most != null) { K.most = o.most; trim(); } if (o.trail != null) K.trail = o.trail; };
  // (for the save: what lies there, and what is still in the air or dropping off an animal as if it had come down already: a page may be shut in that very second. held: the spear thrown last is still in the pack)
  const down = (id, p0, v0, g) => { const p = [...p0], v = [...v0]; for (let i = 0; i < 240 && p[1] > isle.heightAt(p[0], p[2]); i++) { v[1] -= g / 30; for (let k = 0; k < 3; k++) p[k] += v[k] / 30; } p[1] = isle.heightAt(p[0], p[2]) + 0.02; return { id, p, way: tipped(norm(v)), deep: 0.12 }; }, norm = (v) => { const l = Math.hypot(...v) || 1; return v.map((q) => q / l); };
  K.plain = (held = false) => { const L = [...stuck.filter((s) => s.id !== 'bolt' && !s.sink).map((s) => (s.fall ? down(s.id, s.mesh.position.toArray(), s.fall.v, 9.8) : s)), ...flying.filter((f) => f.id && f.id !== 'bolt' && !f.over).map((f) => down(f.id, f.F.p, f.F.v, f.F.g))]; if (held) { const i = L.map((s) => s.id).lastIndexOf('spear'); if (i >= 0) L.splice(i, 1); } return L.map((s) => [s.id, ...s.p.map((v) => +v.toFixed(2)), ...s.way.map((v) => +v.toFixed(3)), s.deep]); };
  return K;
}
