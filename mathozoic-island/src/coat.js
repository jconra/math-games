// A WET COAT: a baby just out of its egg is darker and it shines, and dries by and by. The kind's own material is lent out to every one of them, so the wet one wears a copy of it till it is dry (the same programme on the graphics card: nothing new to make).
//   const C = makeCoat()     C.wear(body, k)   each frame, k 1 wet .. 0 dry (given back its own, the copy thrown away)     C.off()
//   C.inside(on)   it is in its shell: drawn only where the shell's masks are (shell.js open)
const EQUAL = 514, ALWAYS = 519;          // (three.js EqualStencilFunc, AlwaysStencilFunc)
const DARK = 0.62, SMOOTH = 0.34, mix = (a, b, k) => a + (b - a) * k;
export function makeCoat() {
  let on = null, was = [], shut = false;
  function off() { for (const w of was) { if (w.mesh.material === w.wet) w.mesh.material = w.own; w.wet.dispose(); } was = []; on = null; }
  return {
    off, inside(v) { shut = !!v; }, wear(body, k) {
      if (!body || k <= 0) { if (on) off(); return; } if (on !== body) { off(); on = body; for (const mesh of body.meshes) { const own = mesh.material; if (!own || !own.color) continue; const wet = own.clone(); wet.onBeforeCompile = own.onBeforeCompile; wet.customProgramCacheKey = own.customProgramCacheKey; mesh.material = wet; was.push({ mesh, own, wet }); } }
      for (const { own, wet } of was) { if (wet.stencilWrite !== shut) { wet.stencilWrite = shut; wet.stencilFunc = shut ? EQUAL : ALWAYS; wet.stencilRef = 1; wet.stencilWriteMask = 0; } wet.color.copy(own.color).multiplyScalar(mix(1, DARK, k)); if (own.roughness !== undefined) wet.roughness = mix(own.roughness, Math.min(own.roughness, SMOOTH), k); if (own.envMapIntensity !== undefined) wet.envMapIntensity = own.envMapIntensity * mix(1, 1.6, k); }
    },
  };
}
