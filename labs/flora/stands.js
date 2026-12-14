// THE FLORA LAB'S STAND-INS FOR WHAT A VINE GROWS ON (FLORA VINES): plain 1880s things drawn from a support's own numbers
// (lib/support.js), so what the lab shows is exactly what the vine was grown on. A field-stone wall of the Stone Lab's
// rock (stonetex.js, a copy); weathered boards for posts, rails, beams and planks (the water wheel's board and plank
// pictures, labs/waterwheel/lib/wood.js); dark iron wire; pale twine. A game draws its own wall, post or tree instead.
import * as THREE from 'three';
import { boardTexture, plankTexture } from '../waterwheel/lib/wood.js';
import { makeRubbleTexture } from './stonetex.js?v=1';

const TILE = 0.7;          // (the Stone Lab's: metres to one repeat of its rock)
let MATS = null;
function mats() {
  if (MATS) return MATS;
  const rock = makeRubbleTexture(), board = boardTexture(11, [150, 132, 110]), planks = plankTexture(7, [128, 108, 84]);
  MATS = {
    stone: new THREE.MeshStandardMaterial({ map: rock.map, normalMap: rock.normalMap, color: 0xc8beb0, roughness: 0.95 }),
    planks: new THREE.MeshStandardMaterial({ map: planks, roughness: 0.9 }),
    wood: new THREE.MeshStandardMaterial({ map: board, color: 0xb0a490, roughness: 0.9 }),
    wire: new THREE.MeshStandardMaterial({ color: 0x3a3a38, roughness: 0.6, metalness: 0.5 }),
    string: new THREE.MeshStandardMaterial({ color: 0xc8b890, roughness: 1 }),
  };
  return MATS;
}
// a box's picture laid on at its true size (TILE metres to one repeat), every face, so a long wall is not one stretched stone
function boxGeo(b) {
  const sx = b[3] - b[0], sy = b[4] - b[1], sz = b[5] - b[2], g = new THREE.BoxGeometry(sx, sy, sz), uv = g.attributes.uv;
  const faces = [[sz, sy], [sz, sy], [sx, sz], [sx, sz], [sx, sy], [sx, sy]];          // (three.js's order: +x, -x, +y, -y, +z, -z)
  for (let f = 0; f < 6; f++) for (let i = 0; i < 4; i++) { const k = f * 4 + i; uv.setXY(k, uv.getX(k) * faces[f][0] / TILE, uv.getY(k) * faces[f][1] / TILE); }
  g.translate((b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2); return g;
}
// a round rod from a to b (a post, a wire, a string); `flat`: sawn square, as a fence post is
function rodGeo(P) {
  const a = new THREE.Vector3(...P.a), b = new THREE.Vector3(...P.b), L = a.distanceTo(b), r1 = P.r1 ?? P.r;
  const g = P.flat ? new THREE.CylinderGeometry(r1, P.r, L, 6, 1) : new THREE.CylinderGeometry(r1, P.r, L, P.r < 0.01 ? 4 : 10, 1, P.r < 0.01);
  const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i) * L / 1.5, uv.getX(i) * 0.25);          // (the board's grain runs up the post)
  const m = new THREE.Matrix4().lookAt(a, b, new THREE.Vector3(Math.abs(b.x - a.x) + Math.abs(b.z - a.z) < 1e-6 ? 1 : 0, Math.abs(b.x - a.x) + Math.abs(b.z - a.z) < 1e-6 ? 0 : 1, 0));
  g.rotateX(Math.PI / 2); g.applyMatrix4(m); g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); return g;
}
// -> a THREE.Group of the support's drawn parts (not its ghost surfaces, nor the limbs of a tree, which the tree draws)
export function standOf(S) {
  const M = mats(), grp = new THREE.Group();
  for (const P of S.parts || []) {
    if (P.ghost || P.hidden || P.ground || P.dome || P.look === 'limb') continue;
    const look = P.look || (P.box ? 'stone' : 'wood'), mat = M[look] || M.wood;
    const mesh = new THREE.Mesh(P.box ? boxGeo(P.box) : rodGeo(P), mat);
    grp.add(mesh);
  }
  return grp;
}
export function disposeStand(g) { g.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); }
