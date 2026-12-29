// A BABY'S COAT, wet and dry; and one of its own colour, for a baby that is drawn with another kind's model (`own`: shares of red, green and blue, kept on dry too).
// A WET COAT: a baby just out of its egg is darker and it shines, and dries by and by. The kind's own material is lent out to every one of them, so the wet one wears a copy of it till it is dry (the same programme on the graphics card: nothing new to make).
//   const C = makeCoat()     C.wear(body, k, own)   each frame, k 1 wet .. 0 dry (given back its own, the copy thrown away)     C.off()
const DARK = 0.86, SMOOTH = 0.34, mix = (a, b, k) => a + (b - a) * k;
export function makeCoat() {
  let on = null, was = [];
  function off() { for (const w of was) { if (w.mesh.material === w.wet) w.mesh.material = w.own; w.wet.dispose(); } was = []; on = null; }
  return {
    off, wear(body, k, tint = null) {
      if (!body || (k <= 0 && !tint)) { if (on) off(); return; } if (on !== body) { off(); on = body; for (const mesh of body.meshes) { const own = mesh.material; if (!own || !own.color) continue; const wet = own.clone(); wet.onBeforeCompile = own.onBeforeCompile; wet.customProgramCacheKey = own.customProgramCacheKey; mesh.material = wet; was.push({ mesh, own, wet }); } }
      for (const { own, wet } of was) { wet.color.copy(own.color).multiplyScalar(mix(1, DARK, k)); if (tint) { wet.color.r *= tint[0]; wet.color.g *= tint[1]; wet.color.b *= tint[2]; } if (own.roughness !== undefined) wet.roughness = k <= 0 ? own.roughness : mix(own.roughness, Math.min(own.roughness, SMOOTH), k); if (own.envMapIntensity !== undefined) wet.envMapIntensity = own.envMapIntensity * mix(1, 1.6, k); }
    },
  };
}
