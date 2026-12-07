// THE STONE PIERS, laid stone by stone by Mathwood's Stone Lab wall maker (stonewall.js, copied unchanged) and drawn
// the way the Stone Lab draws its walls: its rock texture (stonetex.js), the Material Lab's weathering shader (weather.js:
// moss, grime, the damp dark band low down) and the Stone Lab's darker rounded stone edges (stoneEdges). Nothing in
// those files is changed: the pier is one more shape put in the wall maker's list of shapes (a battered block with a
// course of cap stones), and the damp on the faces toward the wheel and the tail race is told to the shader through the
// two numbers each corner already carries (how open to the sky it is, and its colour).
//   const P = makePiers(S, specs)   specs from build.js buildStand (g.piers)   ->  { mesh, triangles, stones, ms }
//   stoneLook({ moss, wet })        the weathering's amounts (shared by every weathered material on the page)
//   stoneReady                      a promise: the weathering's noise picture is painted
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { buildStoneWall, stoneEdges, SHAPES } from './stonewall.js';
import { makeRubbleTexture } from './stonetex.js';
import { U, weather } from './weather.js';
import { makeTextures } from './textures.js';

const smooth = (x, a, b) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const rect = (W, D) => [[-W / 2, D / 2], [W / 2, D / 2], [W / 2, -D / 2], [-W / 2, -D / 2]];
const ALL = { x0: 1, x1: 1, z0: 1, z1: 1 };

// the material: made once for the page, as the Stone Lab makes it
let M = null;
export let stoneReady = Promise.resolve();
export function stoneMaterial() {
  if (M) return M;
  const t0 = performance.now(), RT = makeRubbleTexture();
  // the Stone Lab's own weathering settings, with the moss and damp kept low down by the water
  U.uMossUp.value = 0.55; U.uMossShade.value = 0.15; U.uMossLow.value = 1.0; U.uMossHeight.value = 1.1; U.uMossTuck.value = 0.7; U.uMossBreak.value = 0.8;
  U.uMossColor.value.set('#5d6236'); U.uMossSoft.value = 0.07;
  U.uStreakLen.value = 0.7; U.uStreakScale.value = 1.15; U.uSplashH.value = 0.45; U.uCornerDirt.value = 0.3;
  U.uEdgeDark.value = 0.25; U.uEdgeDarkW.value = 0.02; U.uBevel.value = 0.4; U.uAOAmt.value = 1.0; U.uSkyGrey.value = 0.75;
  const mat = stoneEdges(weather(new THREE.MeshStandardMaterial({ map: RT.map, normalMap: RT.normalMap, roughness: 0.93 }), { tint: true, ao: true }));
  mat.shadowSide = THREE.FrontSide;
  // the weathering's noise picture is the Material Lab's (painted with its other pictures; only the noise is used here)
  stoneReady = makeTextures({}).then((T) => { U.uNoise.value = T.noise; M.noiseMs = T.ms; });
  M = { mat, mean: RT.mean, ms: performance.now() - t0, noiseMs: 0 };
  return M;
}
export function stoneLook({ moss = 0.5, wet = 0.7 } = {}) {
  U.uMossAmt.value = 0.12 + 0.5 * moss; U.uGrimeAmt.value = 0.45; U.uDirtBand.value = 0.25 + 0.55 * wet;
}

// how big the stones are at each quality (bigger stones: fewer of them, fewer triangles)
const SIZE = { potato: 0.48, normal: 0.36, gaming: 0.3 };

export function makePiers(S, specs) {
  const t0 = performance.now(), mat = stoneMaterial(), parts = [];
  let stones = 0;
  specs.forEach((p, i) => {
    const H = p.top - p.by, ct = 0.2, over = 0.05;
    // the pier as a shape of the wall maker: a block battered on all four faces, a course of cap stones on top
    SHAPES.waterwheelPier = { label: 'Water wheel pier', note: 'a battered stone pier with a cap course', make: () => ({
      H, sections: [{ loop0: rect(2 * p.bx, 2 * p.hzb), loop1: rect(2 * p.tx, 2 * p.hz), y0: 0, y1: H - ct }], openings: [],
      top: { y: H, t: ct, over, rects: [{ x0: -p.tx - over, x1: p.tx + over, z0: -p.hz - over, z1: p.hz + over, open: ALL, ov: { x0: over, x1: over, z0: over, z1: over } }] } }) };
    const w = buildStoneWall({ shape: 'waterwheelPier', style: S.stone, seed: S.seed * 13 + i * 7 + 3, size: SIZE[S.quality] || 0.36, bulge: 0.6 }, { texMean: mat.mean });
    stones += w.stones;
    for (const g of [w.stone, w.mortar]) {
      g.translate(0, p.by, p.zc);
      const pos = g.attributes.position, nrm = g.attributes.normal, ao = g.attributes.aAO, tint = g.attributes.aTintPaint, drip = g.attributes.aDrip;
      for (let k = 0; k < pos.count; k++) {
        // the drip edges move with the pier (the rain streaks start under the cap stones)
        if (drip.getX(k) > -0.5) drip.setX(k, drip.getX(k) + p.by);
        // damp: the faces toward the wheel and toward the tail race, more so low down by the water
        const y = pos.getY(k), toWheel = Math.max(0, -nrm.getZ(k) * p.side), toRace = Math.max(0, nrm.getX(k));
        const damp = Math.min(1, 0.75 * toWheel + 0.4 * toRace) * (0.35 + 0.65 * (1 - smooth(y, 0.3, 2.6)));
        ao.setX(k, ao.getX(k) * (1 - 0.55 * damp));
        tint.setXYZ(k, tint.getX(k) * (1 - 0.2 * damp), tint.getY(k) * (1 - 0.18 * damp), tint.getZ(k) * (1 - 0.15 * damp));
      }
      parts.push(g);
    }
  });
  delete SHAPES.waterwheelPier;
  const geo = mergeGeometries(parts);
  for (const g of parts) g.dispose();
  geo.computeBoundingSphere();
  const mesh = new THREE.Mesh(geo, mat.mat); mesh.name = 'stone piers';
  return { mesh, triangles: geo.index ? geo.index.count / 3 : geo.attributes.position.count / 3, stones, ms: performance.now() - t0 };
}
