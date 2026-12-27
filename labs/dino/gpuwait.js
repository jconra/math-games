// WHAT THE GRAPHICS CARD STILL HAS TO DO, waited for without the page standing still. Three things hold a page up while a world is made ready, and none of them is work of its own:
//   a program used for the first time before the card has finished it; the first question about a program (three.js asks what it holds, as it is first drawn with), which is answered only
//   when all that was drawn before it is done; and a wait for the picture itself. Each was some hundredths of a second, some four hundred times over: half of the island's loading.
//   await done(renderer, frame)        all the card was given is done: looked at once a frame (`frame`: a promise of the next one), the page free meanwhile
//   await known(renderer, frame)       and every program that is finished asked for what it holds, in one go, while the card has nothing else to do
//   programs(renderer, list, camera, scene, target) -> promise   the programs for a list of things, asked for all at once (each thing once by what it is made of, its children left out)
//   sure(renderer)                 from then on compileAsync itself never waits for a material that was let go of meanwhile (three.js 158 throws then, and its promise never comes)
//   rehearse(renderer, fn) -> promise                            fn run with every picture in it left out and only what it would be drawn by asked for. A picture kept for later (drawn into a target) is drawn as ever
// No three.js here: the renderer is handed in.
const ASKED = new WeakSet();
export async function done(renderer, frame) {
  const gl = renderer.getContext(); if (!gl.fenceSync) return; const s = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); if (!s) return; gl.flush();
  for (const t0 = performance.now(); performance.now() - t0 < 10000;) { await frame(); if (gl.isContextLost() || gl.getSyncParameter(s, gl.SYNC_STATUS) === gl.SIGNALED) break; } gl.deleteSync(s);
}
export async function known(renderer, frame) {
  const fresh = () => renderer.info.programs.filter((p) => !ASKED.has(p) && p.isReady()); if (!fresh().length) return; await done(renderer, frame);
  let t0 = performance.now(); for (const p of fresh()) { if (ASKED.has(p)) continue; ASKED.add(p); p.getUniforms(); p.getAttributes(); if (performance.now() - t0 > 24) { await frame(); t0 = performance.now(); } }
}
export function programs(renderer, list, camera, scene, target = null) {
  const seen = new Set(), some = [], was = renderer.getRenderTarget();
  for (const o of list) { const k = [].concat(o.material).map((m) => m.uuid).join() + !!o.isInstancedMesh + !!o.instanceColor + !!o.isSkinnedMesh; if (!seen.has(k)) { seen.add(k); some.push(o); } }
  // (handed over as one thing that is walked through: three.js then looks up the scene's lights once, not once for each)
  const lot = { traverse: (f) => some.forEach(f), traverseVisible() {} }; let waits; if (target) renderer.setRenderTarget(target); try { waits = renderer.compile(lot, camera, scene); } finally { if (target) renderer.setRenderTarget(was); }
  return there(renderer, waits);
}
// (one let go of meanwhile has no program any more: not waited for. Nor any longer than twenty seconds: it is then made as it is first drawn, as ever)
const there = (renderer, waits) => new Promise((go) => { const t0 = performance.now(), look = () => { for (const m of [...waits]) { const p = renderer.properties.get(m).currentProgram; if (!p || p.isReady()) waits.delete(m); } if (!waits.size || performance.now() - t0 > 20000) go(); else setTimeout(look, 10); }; look(); });
export function rehearse(renderer, fn) {
  const own = Object.prototype.hasOwnProperty.call(renderer, 'render'), was = renderer.render, waits = [];
  renderer.render = (scene, camera) => { if (renderer.getRenderTarget()) return was.call(renderer, scene, camera); const list = []; scene.traverseVisible((o) => { if (o.material && o.layers.test(camera.layers)) list.push(o); }); waits.push(programs(renderer, list, camera, scene)); };
  try { fn(); } finally { if (own) renderer.render = was; else delete renderer.render; } return Promise.all(waits);
}
export function sure(renderer) { renderer.compileAsync = (thing, camera, scene = null) => there(renderer, renderer.compile(thing, camera, scene)).then(() => thing); }
