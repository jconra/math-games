// (A copy of the Montana project's loose-rock maker, assets/ground-detail.js rockGeometry, unchanged below this note
// but for spacing, so this shared tool needs nothing from that project. The fire ring's stones are made with it.)
// A loose field rock: an icosahedron pushed about by a few waves (by position, so shared corners stay together), its
// top cut flatter on a slant and its foot cut flat, with a grey shade per corner (a little lichen).
import * as THREE from 'three';

export function rockGeometry(seed, detail = 2) {
  const g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position, col = new Float32Array(p.count * 3);
  // Deform by coordinate, not by vertex index: duplicated triangle corners stay
  // coincident, avoiding cracks in the old randomly displaced dodecahedron.
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const n = Math.sin(x * 4.1 + seed) * Math.sin(z * 3.7 - seed * .3) * .13 + Math.cos(y * 5 + seed) * .08;
    const top = Math.min(.62, .62 - x * .22 + z * .15, .7 + x * .18 - z * .25);
    p.setXYZ(i, x * (1 + n) * (1 + seed % 3 * .12), Math.max(-.55, Math.min(top, y * (.7 + n))), z * (1 + n));
    const lichen = Math.max(0, Math.sin(x * 13 + z * 11 + seed) * Math.cos(y * 17 - x * 8) - .2), shade = .79 + .1 * Math.sin(x * 7 + z * 9 + seed) + .08 * y;
    col.set([shade + lichen * .14, shade + lichen * .14, shade * .97 + lichen * .07], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals(); g.computeBoundingSphere(); return g;
}
