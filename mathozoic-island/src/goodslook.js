// HOW THE GAME'S NEW THINGS LOOK (goods.js): each its shade along the storage bar, its model in the slots (labs/holo-ui/items.js BUILD: a wire that fills with its texture), and a tool's
// in the hand (HELD, with its measures in swing.js TOOLS). One that has no model yet is a plain block, so that nothing waits for a picture.
import { BUILD, T, CELL } from '../../labs/holo-ui/items.js?v=4';
import { SHADE } from '../../labs/holo-ui/inventory.js?v=7';
import { ITEMS } from './goods.js?v=1';
import * as THREE from 'three';

Object.assign(SHADE, { rock: '#2f6fc8', copperore: '#3a6ad0', sulfur: '#9ad4ff', iron: '#6f9fe8', copper: '#58a0e0', board: '#a6e4ff', pick: '#7fb2f0', ironpick: '#5f8be6', bow: '#4fb0e0', arrow: '#8accf6', rifle: '#4a86d8', round: '#a8c8ff', gauss: '#70e0ff' });
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const block = (m) => { const [a, b, c] = [0.42, 0.3, 0.3], q = (p, n) => m.quad(...p.map((v) => V(...v)), CELL.wood, undefined, null); m.at(T(0, 0, 0, 0.35, 0.5, 0)); q([[-a, -b, c], [a, -b, c], [a, b, c], [-a, b, c]]); q([[a, -b, -c], [-a, -b, -c], [-a, b, -c], [a, b, -c]]); q([[a, -b, c], [a, -b, -c], [a, b, -c], [a, b, c]]); q([[-a, -b, -c], [-a, -b, c], [-a, b, c], [-a, b, -c]]); q([[-a, b, c], [a, b, c], [a, b, -c], [-a, b, -c]]); q([[-a, -b, -c], [a, -b, -c], [a, -b, c], [-a, -b, c]]); m.end(); };
for (const id of Object.keys(ITEMS)) { BUILD[id] ||= block; SHADE[id] ||= '#7fb8f0'; }
export { block };
