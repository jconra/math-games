// THE FLORA LAB (a shared tool, not part of either game): every plant the Flora Library can grow, one at a time on a
// plain ground, with its growth, its quality or triangle budget, its seed, each lighting lesson on and off, the wind,
// and the painted leaf pictures themselves. The library is lib/ (nothing in it knows about this page).
// The camera (orbit.js, the labs' camera): orbit by default (drag turns round a point, wheel or pinch zooms, right-drag
// or two fingers slide, double-click a spot to orbit it), or fly (WASD, Space up, C down, Shift faster, drag to look).
// The wind (FLORA 7): the world's one wind (lib/wind.js, the same waves as the Grass Lab and Mathwood's grass) leans
// every plant and tuft the same way at the same place, its gusts rolling across as waves; the Wind window sets its
// way, strength and gusts, and the Field (top of the screen) is many kinds of plant and grass together in it.
//   ?wind=1 (0 calm, 1 a breeze, 2 a strong wind)  &gusts=0.7  &windto=31 (the way it blows, degrees)
//   ?plant=oak&growth=1&quality=normal|potato|gaming&tris=1200&seed=3&style=low    start with these
//   ?page=atlas      the painted pictures as one sheet (for checking them)       ?studio=oak   the plant alone, two views, no menus
// The Flower Maker (FLORA MAKER): every setting of a flower (lib/flower.js FLOWER_SETTINGS) as a slider or a colour, the
// flower changing as you go, its recipe copied as text (?plant=maker&mfrom=tulip). The Looks window: a plant dusty or
// lush, the Patch's copies each with their own flower colour, leaf tint and dustiness (one draw call), night and glow.
//   ?pool=8 (a water plant's pool that wide, for a patch of them)  ?dust=0.6  ?cdust=1&dspread=1 (the patch from lush to dusty)  ?f2=%23e8c018&f2share=0.5  ?night=1  ?pn=400&pr=2 (the patch's count and reach)
import * as THREE from 'three';
import { Flora, FAR } from './lib/flora.js?v=53';
import { RECIPES, RECIPE, FAMILIES, inAutumn, outOfBloom, harvested } from './lib/recipes.js?v=49';
import { FLOWERS, flowerOf, randomFlower, asPlant, FLOWER_SETTINGS, settingOf, withSetting, shapeDefault } from './lib/flower.js?v=49';
import { CELLS, BARKS, BARK_WHAT, BARK } from './lib/cells.js?v=50';
import { coverage } from './lib/mips.js?v=46';
import { makeMenus } from './windows.js?v=12';
import { makeCamera } from './orbit.js?v=1';
import { WIND_START } from './lib/wind.js?v=46';
import { exampleSupport, treeSupport, betweenTrees, onSupport } from './lib/support.js?v=46';
import { woodOf } from './lib/grow.js?v=50';
import { standOf, disposeStand } from './stands.js?v=1';

const Q = new URLSearchParams(location.search);
const phone = matchMedia('(pointer: coarse)').matches && Math.min(innerWidth, innerHeight) < 820;
const canvas = document.getElementById('c');
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const groupIds = Q.get('group') ? Q.get('group').split(',') : null;
if ('ontouchstart' in window || navigator.maxTouchPoints > 0) document.body.classList.add('touch');          // (no WASD on a touch screen: its hint is hidden)
const studio = Q.get('studio') || (groupIds ? groupIds[0] : null), sheetIds = studio && studio.includes(',') ? studio.split(',') : null;
if (studio) document.body.classList.add('studio');
const KEYED = Q.get('key') === '1', ONE = Q.get('one') === '1', EYE = Q.get('eye') && Q.get('at') ? [Q.get('eye').split(',').map(Number), Q.get('at').split(',').map(Number)] : null;          // (for the rigs: the plant alone on flat magenta, to measure its colours; one studio view instead of two)

// ---- the settings ----
const S = {
  plant: (sheetIds ? sheetIds[0] : studio) || Q.get('plant') || 'oak', growth: +(Q.get('growth') || 1), quality: Q.get('quality') || 'normal', budget: Q.get('tris') ? +Q.get('tris') : 0, seed: +(Q.get('seed') || 1),
  style: Q.get('style') || 'real', season: +(Q.get('season') || 0), harvest: Q.get('harvest') === '1' ? 1 : 0,          // (harvest: a crop after it is reaped, picked or cut: FLORA CROPS)
  vary: Q.get('vary') != null ? +Q.get('vary') : 1,          // (how much one copy's colour differs from the next: 0 none, 1 the usual)
  flower: Q.get('flower') || '', flowerShare: +(Q.get('fshare') || 0.6), bloom: +(Q.get('bloom') || 1), flowerHue: +(Q.get('fhue') || 0), flowerSeed: +(Q.get('fseed') || 1),          // (the Flowers window: which flower is in the plant's socket, how many ends carry it, bud to over, its colours turned, the other-world seed)
  painted: Q.get('ground') === 'plain' ? 0 : 1,
  lod: Q.get('lod') === '0' ? 0 : 1, farWay: Q.get('far') === 'old' ? 'old' : 'new',          // (FLORA FAR: far trees as their own picture, or ?far=old as before: grown again simpler, then a small card)
  farPx: +(Q.get('farpx') || FAR.normal.px),          // (FLORA NEAR 2: where a far tree's picture takes over, by how many pixels tall the tree stands on the screen; the library's own at every quality, 100)
  lodScale: +(Q.get('lodscale') || 1), lodTint: Q.get('lodtint') === '1' ? 1 : 0, step: Q.get('step') || 'auto',
  sunHeight: +(Q.get('sunh') || 46), sunTurn: +(Q.get('sunt') || 220), wind: Q.get('wind') != null ? +Q.get('wind') : WIND_START.strength, gusts: Q.get('gusts') != null ? +Q.get('gusts') : WIND_START.gusts, windTo: Q.get('windto') != null ? +Q.get('windto') : Math.round(Math.atan2(WIND_START.dir[1], WIND_START.dir[0]) * 180 / Math.PI), grid: Q.get('grid') !== '0',
  dust: +(Q.get('dust') || 0), copyDust: +(Q.get('cdust') || 0), dustSpread: Q.get('dspread') === '1' ? 1 : 0, flower2: Q.get('f2') || '#e8c018', flower2Share: +(Q.get('f2share') || 0), leafTint: Q.get('lt') || '#7a9a3a', leafShare: +(Q.get('ltshare') || 0), leafAmount: +(Q.get('ltamount') || 1),          // (the Looks window, FLORA MAKER)
  visitor: Q.get('visitor') || '', visitNear: Q.get('vnear') != null ? +Q.get('vnear') : 0,          // (FLORA FANTASY 1: a visitor the fantasy plants notice)
  on: Q.get('on') || '',          // (FLORA VINES: what a vine grows on, ?on=wall|planks|post|tree|wires|fence|strings|pergola|hang|heap; none: its first)
  night: Q.get('night') === '1' ? 1 : 0, glow: Q.get('glow') != null ? +Q.get('glow') : 1,
  crownNormals: 1, innerDark: 1, lightThrough: 1, tintPerCopy: 1, selfShade: 1, edgeFade: 1, turnCards: Q.get('turncards') === '0' ? 0 : 1, groundShadow: Q.get('key') === '1' ? 0 : 1,
  barkDepth: Q.get('barkdepth') === '0' ? 0 : 1,
  // (FLORA BARK 2: moss and lichen on the bark, and the oak's own finer strip; ?moss=0 off, ?damp=0..3, ?mossamt=, ?lichen=, ?barkfine=0)
  mossOn: Q.get('moss') === '0' ? 0 : 1, damp: Q.get('damp') != null ? +Q.get('damp') : 1, mossAmt: Q.get('mossamt') != null ? +Q.get('mossamt') : 1, lichenAmt: Q.get('lichen') != null ? +Q.get('lichen') : 1, barkFine: Q.get('barkfine') === '0' ? 0 : 1,          // (FLORA BARK: off, the bark as it was before; on, with its depth at the level the Quality pick asks; ?barklevel=1|2|3 a level whatever the quality)
};
const BARK_AT = { map: 1, potato: 1, normal: 2, gaming: 3 }, barkLevel = () => (!S.barkDepth ? 0 : +Q.get('barklevel') || BARK_AT[S.quality] || 2);
const mossNow = () => ({ damp: S.damp, moss: S.mossAmt, lichen: S.lichenAmt, mossOn: !!S.mossOn });
for (const k of ['crownNormals', 'innerDark', 'lightThrough', 'selfShade', 'edgeFade', 'groundShadow']) if (Q.get(k) != null) S[k] = +Q.get(k);

// ---- three.js: the renderer, the sky, the ground ----
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!navigator.webdriver });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, phone ? 1.5 : 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
const SKY_TOP = new THREE.Color(0x5f8fc9), SKY_LOW = new THREE.Color(0xc4d6e6), GROUND = new THREE.Color(0x6b6748); const NIGHT_GROUND = new THREE.Color(0x6b6748).multiplyScalar(0.05), NIGHT_TOP = new THREE.Color(0x03060f), NIGHT_LOW = new THREE.Color(0x0a1020);
scene.fog = new THREE.Fog(SKY_LOW.clone(), 140, 900);
const camera = new THREE.PerspectiveCamera(42, 1, 0.05, 2000);
const dome = new THREE.Mesh(new THREE.SphereGeometry(1500, 24, 12), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { top: { value: SKY_TOP }, low: { value: SKY_LOW } },
  vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: 'uniform vec3 top; uniform vec3 low; varying vec3 vP; void main(){ float h = clamp(normalize(vP).y, 0.0, 1.0); gl_FragColor = vec4(mix(low, top, pow(h, 0.55)), 1.0);\n#include <colorspace_fragment>\n}' }));
dome.renderOrder = -10; scene.add(dome);
if (Q.get('key') === '1') { dome.visible = false; scene.background = new THREE.Color(1, 0, 1); scene.fog = null; }
const groundMat = new THREE.ShaderMaterial({ fog: true, uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), col: { value: GROUND }, grid: { value: 1 }, tex: { value: null }, painted: { value: 0 }, canopy: { value: null }, canopyOn: { value: 0 }, canopyReach: { value: 300 }, canopyFar: { value: 420 }, cA: { value: new THREE.Color('#5c602a') }, cB: { value: new THREE.Color('#bcae5e') }, lit: { value: new THREE.Color(1, 1, 1) } },
  vertexShader: '#include <fog_pars_vertex>\nvarying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n}',
  fragmentShader: '#include <fog_pars_fragment>\nuniform vec3 col; uniform float grid; uniform sampler2D tex; uniform float painted; uniform sampler2D canopy; uniform float canopyOn; uniform float canopyReach; uniform float canopyFar; uniform vec3 cA; uniform vec3 cB; uniform vec3 lit; varying vec3 vW; void main(){ vec2 g = abs(fract(vW.xz - 0.5) - 0.5) / fwidth(vW.xz); float line = 1.0 - min(min(g.x, g.y), 1.0); float far = exp(-length(vW.xz - cameraPosition.xz) * 0.035);'
    + ' vec4 t = texture2D(tex, vW.xz / 3.6); vec4 t2 = texture2D(tex, vW.zx / 23.0 + 0.37); vec3 alb = mix(cA, cB, t.g) * (t.r * 1.55 + 0.14) * (0.8 + 0.4 * t2.r); vec3 c = mix(col, alb * lit, painted) * (1.0 - 0.12 * line * grid * far); vec4 cv = texture2D(canopy, vW.xz / (2.0 * canopyReach) + 0.5); c = mix(c, pow(cv.rgb, vec3(2.2)) * lit, cv.a * canopyOn * smoothstep(canopyFar * 0.8, canopyFar, length(vW - cameraPosition))); gl_FragColor = vec4(c, 1.0);\n#include <colorspace_fragment>\n#include <fog_fragment>\n}' });
groundMat.extensions = { derivatives: true };
const ground = new THREE.Mesh(new THREE.PlaneGeometry(3000, 3000).rotateX(-Math.PI / 2), groundMat); ground.renderOrder = -5; scene.add(ground); if (Q.get('key') === '1') ground.visible = false;
// a pool of still water under a plant that grows in it (a recipe's `water: { r }`: the water lily, FLORA NEW 1): dark,
// with the sky's colour faint in it, a little lighter at its rim where it is shallow
const pool = new THREE.Mesh(new THREE.CircleGeometry(1, 64).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ fog: true, transparent: true, depthWrite: false,
  uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog) },
  vertexShader: 'varying vec2 vP; varying vec3 vW;\n#include <fog_pars_vertex>\nvoid main() { vP = position.xz; vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); vW = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n}',
  fragmentShader: 'varying vec2 vP; varying vec3 vW;\n#include <fog_pars_fragment>\nvoid main() { float r = length(vP); vec3 V = normalize(cameraPosition - vW); float fr = pow(1.0 - clamp(V.y, 0.0, 1.0), 3.0);\n vec3 deep = vec3(0.07, 0.11, 0.1), sky = vec3(0.42, 0.52, 0.62); vec3 c = mix(deep, sky, 0.18 + 0.6 * fr); c = mix(c, vec3(0.3, 0.3, 0.2), smoothstep(0.82, 1.0, r) * 0.6);\n gl_FragColor = vec4(c, smoothstep(1.0, 0.95, r));\n#include <fog_fragment>\n}' }));
pool.position.y = 0.004; pool.renderOrder = -4; pool.visible = false; scene.add(pool);
// a paddy (FLORA CROPS): the same still water as a rectangle under a crop field of a plant that grows in water (rice), with
// a low earth bank round it; shallow, so the soil shows through it a little
const paddy = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), pool.material.clone());
const MUD = (f) => f.replace('vec3 deep = vec3(0.07, 0.11, 0.1)', 'vec3 deep = vec3(0.2, 0.21, 0.15)').replace('vec3 c = mix(deep, sky, 0.18 + 0.6 * fr);', 'vec3 c = mix(deep, sky * 1.15, 0.35 + 0.55 * fr);');          // (a paddy's water: shallow and muddy, olive-brown with the sky in it, not a dark pool)
paddy.material.fragmentShader = MUD(pool.material.fragmentShader.replace('float r = length(vP);', 'float r = max(abs(vP.x), abs(vP.y));'));
const pondMat = pool.material, mudMat = pool.material.clone(); mudMat.fragmentShader = MUD(pool.material.fragmentShader);          // (one rice plant stands in the same muddy water)
paddy.position.y = 0.006; paddy.renderOrder = -4; paddy.visible = false; scene.add(paddy);

// ---- the library ----
let flora = null, plant = null, info = null;
function makeFlora() {
  if (flora) { if (plant) { scene.remove(plant); flora.dispose(plant); plant = null; } flora.atlas.dispose(); if (flora.atlas2) flora.atlas2.dispose(); flora.bark.dispose(); flora.material.dispose(); }
  flora = new Flora({ style: S.style, scale: phone ? 0.5 : 1, coverage: true, renderer, barkDepth: barkLevel(), ...mossNow(), barkFine: !!S.barkFine });
  applyLight();
}
function applyLight() {
  const elv = S.sunHeight * Math.PI / 180, az = S.sunTurn * Math.PI / 180, dir = new THREE.Vector3(Math.cos(az) * Math.cos(elv), Math.sin(elv), Math.sin(az) * Math.cos(elv));
  const low = 1 - Math.min(1, S.sunHeight / 30);          // a low sun is warmer and weaker
  flora.setSun(dir, S.night ? new THREE.Color(0.05, 0.065, 0.11) : new THREE.Color(1.0, 0.95 - 0.2 * low, 0.86 - 0.42 * low).multiplyScalar(0.98 - 0.25 * low));          // (night: a faint blue moon where the sun was)
  dome.material.uniforms.top.value = S.night ? NIGHT_TOP : SKY_TOP; dome.material.uniforms.low.value = S.night ? NIGHT_LOW : SKY_LOW; if (scene.fog && !KEYED) scene.fog.color.copy(S.night ? NIGHT_LOW : SKY_LOW);
  flora.setGlow(S.night ? S.glow : S.glow * 0.25); flora.setNight(S.night ? 1 : 0);          // (night: a flower that closes in the dark closes: FLORA FANTASY 1)          // (a glow shows at night; by day a quarter of it)
  // the ground: plain, or (under a meadow) painted with the same blades and colours as the tufts; tuft roots take its colour
  const U = groundMat.uniforms, paintedNow = S.painted && (fill === 'meadow' || fill === 'field');
  U.painted.value = paintedNow ? 1 : 0; if (paintedNow) U.tex.value = flora.groundTexture();
  if (S.night) flora.setSky(new THREE.Color(0.025, 0.035, 0.06), new THREE.Color(0.01, 0.01, 0.012));          // (night: the sky's light first, so the ground's light below is the night's)
  else flora.setSky(new THREE.Color(0.36, 0.43, 0.55), new THREE.Color(0.2, 0.18, 0.13));
  U.col.value = S.night ? NIGHT_GROUND : GROUND;
  U.lit.value.copy(flora.groundLight());
  flora.setSky(S.night ? new THREE.Color(0.025, 0.035, 0.06) : new THREE.Color(0.36, 0.43, 0.55), S.night ? new THREE.Color(0.01, 0.01, 0.012) : new THREE.Color(0.2, 0.18, 0.13), paintedNow ? flora.groundColour(U.cA.value, U.cB.value) : new THREE.Color(GROUND).multiplyScalar(S.night ? 0.08 : 1));
  for (const k of ['crownNormals', 'innerDark', 'lightThrough', 'tintPerCopy', 'selfShade', 'edgeFade', 'turnCards', 'groundShadow']) flora.lessons[k] = S[k];
  flora.lessons.tintPerCopy = S.tintPerCopy * S.vary;          // (the copies in a meadow or forest differ by the same amount)
  flora.setBarkDepth(barkLevel()); flora.setBarkFine(!!S.barkFine);
  { const m = mossNow(); flora.setMoss({ damp: m.damp, moss: m.moss, lichen: m.lichen, on: m.mossOn }); }
  flora.setWind(Math.cos(S.windTo * Math.PI / 180), Math.sin(S.windTo * Math.PI / 180), S.wind, S.gusts);
}
// ---- the flower socket: the showing plant with the Flowers window's flower in it ----
const recipeById = (id) => (id === 'maker' ? makerRecipe() : RECIPE[id] || (String(id).startsWith('flower-') && FLOWERS[String(id).slice(7)] ? asPlant(String(id).slice(7)) : RECIPES[0]));          // ('flower-<name>': that flower alone on its stalk; 'maker': the Flower Maker's)
const turnHue = (c, by) => { const [r, g, b] = toRGB(c).map((v) => v / 255), mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn; let h = 0, sat = 0; if (d) { sat = d / (1 - Math.abs(2 * l - 1)); h = 60 * (mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4); }
  h = (h + by + 720) % 360; const ch = (1 - Math.abs(2 * l - 1)) * sat, x = ch * (1 - Math.abs((h / 60) % 2 - 1)), m = l - ch / 2, q = h < 60 ? [ch, x, 0] : h < 120 ? [x, ch, 0] : h < 180 ? [0, ch, x] : h < 240 ? [0, x, ch] : h < 300 ? [x, 0, ch] : [ch, 0, x]; return '#' + q.map((v) => Math.round((v + m) * 255).toString(16).padStart(2, '0')).join(''); };
function withFlower(r) {
  if (!S.flower && !S.flowerHue) return r;
  if (S.flower === 'none') return { ...r, flowers: null };
  const own = r.flowers && !Array.isArray(r.flowers) ? r.flowers : null;
  let f = S.flower === 'other' ? flowerOf(randomFlower(S.flowerSeed)) : S.flower && FLOWERS[S.flower] ? flowerOf(S.flower) : own ? flowerOf(own.flower) : null; if (!f) return r;
  if (S.flowerHue) f = { ...f, colours: { ...f.colours, tip: turnHue(f.colours.tip, S.flowerHue), base: turnHue(f.colours.base, S.flowerHue), streak: turnHue(f.colours.streak, S.flowerHue) } };
  return { ...r, flowers: { ...(own || {}), flower: f, share: S.flower ? S.flowerShare : own ? own.share : S.flowerShare } };
}
// ---- what a vine grows on (FLORA VINES): the Plants window's "Grows on", each a plain stand-in (stands.js) ----
const ON_LIST = [['wall', 'Stone wall', 'wall'], ['planks', 'Plank wall', 'wall'], ['post', 'Post', 'post'], ['tree', 'An oak', 'tree'], ['wires', 'Vineyard wires', 'wires'], ['fence', 'Rail fence', 'wires'], ['strings', 'Strings', 'wires'], ['pergola', 'Pergola', 'pergola'], ['hang', 'Between two trees', 'hang'], ['heap', 'Nothing (a heap)', 'heap']];
const ON_TREE = { tree: Q.get('tree') || 'oak', hang: Q.get('trees') || 'roundCrown' };
const onChoices = (r) => (r && r.vine ? ON_LIST.filter(([, , k]) => k === 'heap' || r.vine.on.includes(k)) : []);
let extras = [], standLights = null;
function lightStands() {          // (the stand-ins are plain three.js materials: lit by a sun and sky of their own, set as the plants' are)
  if (!standLights) { standLights = [new THREE.DirectionalLight(0xfff0d8, 3.2), new THREE.HemisphereLight(0xc4d4e8, 0x6a6450, 2.2)]; scene.add(...standLights); }
  standLights[0].position.copy(flora.uniforms.uSunDir.value).multiplyScalar(20);
}
function supportFor(name) {
  for (const o of extras) { scene.remove(o); if (o.userData.plant) flora.dispose(o); else disposeStand(o); } extras = [];
  if (name === 'tree') { const t = flora.plant(ON_TREE.tree, { seed: 1, quality: S.quality }); extras.push(t); return treeSupport(woodOf(RECIPE[ON_TREE.tree], { seed: 1 })); }
  if (name === 'hang') { const w = woodOf(RECIPE[ON_TREE.hang], { seed: 1 }), w2 = woodOf(RECIPE[ON_TREE.hang], { seed: 2 }), B = betweenTrees(w, w2, { gap: +(Q.get('gap') || 10) });
    B.trees.forEach((tr, i) => { const t = flora.plant(ON_TREE.hang, { seed: i + 1, quality: S.quality }); t.position.set(...tr.at); extras.push(t); }); return B.support; }
  return exampleSupport(name);
}
function growNow() {
  if (plant) { scene.remove(plant); flora.dispose(plant); }
  const t0 = performance.now(), opts = { seed: S.seed, growth: S.growth, bloom: S.bloom, vary: S.vary };
  if (S.budget > 0) opts.triangles = S.budget; else opts.quality = S.quality;
  let recipe = withFlower(recipeById(S.plant));
  if ((recipe.style || 'real') !== S.style && !Q.get('style')) { S.style = recipe.style || 'real'; makeFlora(); built.cells = null; }          // (a low-poly variety brings its own bold pictures)
  if (Q.get('rest') === '1') recipe = outOfBloom(recipe);          // (?rest=1: the plant out of flower, as most copies of a field stand: an agave without its pole; FLORA DESERT)
  if (S.harvest) recipe = harvested(recipe);          // (?harvest=1: a crop after its harvest, its stubble or dry stalks or pumpkins on bare ground: FLORA CROPS)
  recipe = inAutumn(recipe, S.season);          // (its autumn colours, and a larch's needles falling late in the season: FLORA CONIFERS)
  if (S.dust > 0) recipe = { ...recipe, dust: S.dust };          // (the Looks window: the whole plant dusty, baked into it)
  if (recipe.vine) { const ch = onChoices(recipe), name = ch.some((c) => c[0] === S.on) ? S.on : ch[0][0], sup = supportFor(name); S.onShown = name; recipe = onSupport(recipe, sup); const st = standOf(sup); extras.push(st);
    const copies = +(Q.get('copies') || 1), rows = +(Q.get('rows') || 1), step = sup.len || sup.w || 3, gapZ = +(Q.get('rowgap') || 2.6);          // (?copies=6&rows=3: the vine and its support set end to end in rows, a vineyard: each copy its own seed)
    for (let rI = 0; rI < rows; rI++) for (let c = 0; c < copies; c++) { if (!rI && !c) continue; const o = { seed: S.seed + rI * 31 + c * 7, growth: S.growth, bloom: S.bloom, vary: S.vary }; if (S.budget > 0) o.triangles = S.budget; else o.quality = S.quality;
      const m = flora.plant(recipe, o), sm = standOf(sup); m.position.set(c * step, 0, -rI * gapZ); sm.position.copy(m.position); extras.push(m, sm); }
    for (const o of extras) scene.add(o); lightStands(); }
  else supportFor('heap');
  shown = recipe;
  plant = flora.plant(recipe, opts); scene.add(plant);
  pool.visible = !!recipe.water; pool.material = recipe.crop ? mudMat : pondMat; if (recipe.water) pool.scale.setScalar(+Q.get('pool') || recipe.water.r);          // (?pool=8: a wider pool, for a raft or a skin of them, FLORA JUNGLE)          // (the water is the place's, not the plant's: it does not grow with it)          // (its pool, as wide as a grown plant's pads reach)
  if (fill && FILLS[fill].kinds === 'self') setFill(fill);          // (a patch is of the plant on show, as it is now: its flower, its dust, its copies' looks)
  info = { ...plant.userData.plant, ms: performance.now() - t0 };
  if (extras.length) { const box = new THREE.Box3(); for (const o of [plant, ...extras]) box.expandByObject(o); info.height = Math.max(info.height, box.max.y); info.cx = (box.min.x + box.max.x) / 2; info.cz = (box.min.z + box.max.z) / 2; info.radius = Math.max(info.radius, (box.max.x - box.min.x) / 2, (box.max.z - box.min.z) / 2); }          // (a vine is framed with what it grows on)
  setSolo();
  refreshNumbers();
}
const toRGB = (c) => (Array.isArray(c) ? c : [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)]);
const mixHex = (a, b, t) => { const p = toRGB(a), q = toRGB(b); return p.map((v, i) => Math.round(v + (q[i] - v) * t)); };

// ---- fill: a meadow of 5,000 tufts or a forest of 2,000 trees round the plant, every kind one draw call (and one for its shadows) ----
// the meadow's flowers: two or three kinds in big sweeps of colour (the game's maker's choice), or, to compare, eight kinds in
// small drifts as before (?meadow=drifts|two|three). A sweep: [x, z, length, width, turn, share of the kind's plants]
const MEADOW_FLOWERS = {
  drifts: { drifts: [['lupine', 260], ['paintbrush', 240], ['balsamroot', 150], ['yarrow', 180], ['tuftFlower', 280], ['columbine', 110], ['marshMarigold', 140], ['thistle', 50]] },
  two: { sweeps: [['lupine', 1150, [[-5.5, 1.5, 19, 6, 0.45, 0.45], [6.5, -11, 16, 5.5, -0.2, 0.35], [-14, 20, 18, 6, 1.1, 0.2]]], ['balsamroot', 700, [[6.5, 3, 17, 5.5, -0.5, 0.45], [-7.5, -12, 15, 5, 0.25, 0.35], [18, 18, 16, 6, -1.0, 0.2]]]] },
  three: { sweeps: [['lupine', 900, [[-6.5, 0.5, 15, 4.8, 0.5, 0.45], [9, -13, 14, 4.5, -0.3, 0.35], [-16, 18, 16, 5, 1.1, 0.2]]], ['balsamroot', 560, [[6.5, 1, 13, 4.6, -0.45, 0.45], [-9, -12, 13, 4.5, 0.2, 0.35], [18, 16, 15, 5, -1.0, 0.2]]], ['paintbrush', 900, [[0.5, 8.5, 17, 3.3, 0.08, 0.45], [0.5, -8, 17, 3.8, 0.12, 0.3], [-18, -2, 14, 4, 1.4, 0.25]]]] },
};
const MEADOW = MEADOW_FLOWERS[Q.get('meadow')] ? Q.get('meadow') : 'three';
const FILLS = {
  meadow: { label: 'Meadow', tip: 'Five thousand tufts round the plant, every one three crossed cards, close up too: dry tufts, seed heads, broad-leaf weeds, short and tall grass, sparse and in clumps of a few sizes, with a wall of tall dark grass along a row of bushes, and flowers in big sweeps of colour: blue-purple lupine, yellow balsamroot and scarlet paintbrush, each kind in long broad bands of its own. Each kind is one draw call. The ground is painted with the same blades and colours.', kinds: [['tuftDry', 0.36], ['tuftSeed', 0.22], ['tuftShort', 0.2], ['weedBroad', 0.1], ['tuftTall', 0.12]], count: 4600, reach: 34, clear: 0.6, quality: 'normal', clumps: 150, wall: ['grassWall', 170], bushes: ['hazel', 14], ...MEADOW_FLOWERS[MEADOW] },          // (sweeps: each kind in long broad bands, thick in the middle and thinning to the edge; drifts: each in three small patches)
  field: { label: 'Field', tip: 'Many kinds of plant and grass together in the one wind: tufts of every kind, paintbrush, lupine, yarrow, thistles, sunflowers and bracken in patches, sagebrush and hazel bushes, and a few aspens and birches. Every one leans the same way at the same place, and the gusts roll across as waves (the Wind window sets the wind).', kinds: [['tuftTall', 0.2], ['tuftDry', 0.16], ['tuftSeed', 0.12], ['tuftShort', 0.12], ['tuftFlower', 0.08], ['weedBroad', 0.06], ['paintbrush', 0.07], ['lupine', 0.06], ['yarrow', 0.05], ['thistle', 0.025], ['sunflower', 0.02], ['bracken', 0.025]], count: 3000, reach: 30, clear: 0.6, quality: 'normal', clumps: 170, more: [['sagebrush', 16, 0], ['hazel', 7, 2.4], ['aspen', 4, 7], ['birch', 3, 9]] },          // (FLORA 7)
  forest: { label: 'Forest', tip: 'Two thousand trees of eight kinds round the plant, each drawn by how far away it is: whole near you, and once it stands only so many pixels tall on your screen, as its own picture (a picture of that very tree, so its shape and colour stay as they were); beyond that only the ground wearing the forest\'s colour. The Distance window switches this off, or back to the way it was before, to compare.', stand: true, kinds: ['oak', 'beech', 'poplar', 'birch', 'aspen', 'spruce', 'scotsPine', 'ponderosa'], count: 2000, reach: 300, clear: 14, quality: 'normal' },
  row: { label: 'Row', tip: 'Sixteen of this plant in one straight row, as a farmer plants a crop, each its own seed and a little different in size, as it is now (its growth, its season, after its harvest).', kinds: 'self', rows: 1, count: +(Q.get('fn') || 16), reach: 10, quality: 'normal' },
  crop: { label: 'Crop', tip: 'A field of this plant in straight rows, as a farmer sows a crop (a wheat field, a corn field, a rice paddy), as it is now: young, green, ripe or harvested, all together. Its rows are as far apart as the crop\'s own (a recipe\'s crop spacing); a water crop stands in a flooded paddy.', kinds: 'self', rows: true, count: +(Q.get('fn') || 0), reach: 10, quality: 'normal' },
  patch: { label: 'Patch', tip: 'Forty of this plant set about it, as a game would sow them, each of its own seed and size. A plant whose flowers are seldom up (a yucca) shows its flower stalk on only a share of them, as in the wild. The Looks window gives the copies their own flower colours, leaf tints and dust.', kinds: 'self', count: +(Q.get('pn') || 40), reach: +(Q.get('pr') || 7.5), clear: Q.get('pr') ? Math.min(1.4, +Q.get('pr') * 0.15) : 1.4, quality: 'normal' },
  map: { label: 'Map', tip: 'A hundred thousand trees of eight kinds over six square kilometres. The ones near you are whole (their Potato form, about 600 triangles), the rest their own pictures, one card each, and beyond that the ground wears the forest\'s colour. (Before, in the Distance window: every one in its Map form, about 100 triangles, then a small flat card.)', stand: true, kinds: ['oak', 'beech', 'poplar', 'birch', 'aspen', 'spruce', 'scotsPine', 'ponderosa'], count: 100000, reach: 1400, clear: 14, quality: 'map', near: 'potato', simple: 'map', far: [650, 3200] },
};
let fill = null, fillMeshes = [], stands = [], solo = null, shown = null;
// a copy's own look in the Patch (the Looks window): a share of them in the second flower colour, a share with tinted
// leaves, and each as dusty as asked (or from lush on one side to dusty on the other); none asked: the recipe's own looks
const hashU = (i, k) => { const v = Math.sin((i + 1) * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v); };
function lookOf(i, x, reach) {
  const L = {}; let any = false;
  if (S.flower2Share > 0 && hashU(i, 1) < S.flower2Share) { L.flower = S.flower2; any = true; }
  if (S.leafShare > 0 && hashU(i, 2) < S.leafShare) { L.leaf = S.leafTint; L.leafAmount = S.leafAmount; any = true; }
  const d = S.dustSpread ? S.copyDust * Math.min(1, Math.max(0, (x + reach) / (2 * reach))) : S.copyDust; if (d > 0) { L.dust = d; any = true; }
  return any ? L : undefined;
}
const STEPS = ['whole', 'simple', 'standin'];
function setFill(kind) {
  for (const m of fillMeshes) { scene.remove(m); if (m.userData.shadow) scene.remove(m.userData.shadow); flora.dispose(m); m.dispose(); }
  for (const st of stands) { scene.remove(st.group); st.dispose(); }
  fillMeshes = []; stands = []; fill = FILLS[kind] ? kind : null; groundMat.uniforms.canopyOn.value = 0;
  { const big = !!(fill && FILLS[fill].far); scene.fog.near = big ? 1200 : 140; scene.fog.far = big ? 7000 : 900; camera.far = big ? 9000 : 2000; camera.updateProjectionMatrix(); dome.scale.setScalar(big ? 5 : 1); }          // (a map is seen from far off)
  if (!fill) return;
  const F = FILLS[fill]; let seed = 12345;
  const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const put = (id, n, where) => {
    if (F.stand) {          // copies drawn by distance (every kind gone at the same 420 m, where the ground takes over)
      // (FLORA FAR: whole, then its own picture, where the tree on the screen is no taller than the picture shows it, and
      // gone where the ground takes over; as before (Distance: "Grown again"), a simpler tree grown again in the middle,
      // then the small old card. far: [metres to the old card, metres to the ground's colour])
      const old = S.farWay === 'old', gone = F.far ? F.far[1] : 420;
      const st = old ? flora.stand(id, n, { quality: Q.get('fq') || F.quality, simple: F.simple || 'potato', far: 'old', seed: 3 }) : flora.stand(id, n, { quality: Q.get('fq') || F.near || F.quality, gone: gone / flora.recipeOf(id).height, seed: 3 });
      if (old) st.steps = F.far ? [F.far[0] / st.H * 0.5, F.far[0] / st.H, F.far[1] / st.H] : [4.5, 11, 420 / st.H]; else st.gone = gone / st.H;
      if (F.far) st.stride = F.far[0] * 0.04;
      if (!old) st.handPx = S.farPx;          // (the Distance window's "Pictures from")
      for (let i = 0; i < n; i++) { const [x, z, size] = where(i); st.place(i, x, 0, z, rand() * 6.2832, size, rand()); }
      st.placed(); scene.add(st.group); stands.push(st); return;
    }
    // (a patch, a row or a crop of the plant on show takes its season and growth too, so a drift of fireweed can be shown in seed and a field young or ripe: FLORA CROPS)
    const m = flora.field(id, n, { quality: Q.get('fq') || F.quality, seed: 3, ...(F.kinds === 'self' ? { bloom: S.bloom, growth: S.growth } : {}) }); for (let i = 0; i < n; i++) { const [x, z, size] = where(i); m.place(i, x, 0, z, rand() * 6.2832, size, rand(), F.kinds === 'self' ? lookOf(i, x, F.reach) : undefined); } m.placed(); scene.add(m); if (m.userData.shadow) scene.add(m.userData.shadow); fillMeshes.push(m); };
  // (a meadow is sparse and clumped, its tufts in a few sizes; a forest is scattered evenly)
  const spots = []; for (let i = 0; i < (F.clumps || 0); i++) { const a = rand() * 6.2832, d = F.reach * Math.sqrt(rand()); spots.push([Math.cos(a) * d, Math.sin(a) * d, 0.5 + rand() * 1.5]); }
  const SIZES = [0.6, 0.6, 0.95, 0.95, 0.95, 1.4];
  paddy.visible = false;
  if (F.rows) {          // a crop in straight rows: one row, or a field about square, the shown plant one of them (FLORA CROPS)
    const r = shown || RECIPE[S.plant] || RECIPES[0], sq = (Q.get('sp') || '').split(',').map(Number), sp = sq.length === 2 && sq[0] > 0 ? { along: sq[0], apart: sq[1] } : r.crop || { along: 0.4, apart: 0.8, field: 400 },          // (?sp=along,apart: another spacing, so a grass can be laid out as a crop's field to compare their costs)
    n = F.rows === 1 ? F.count : F.count || sp.field || 400;
    const nr = F.rows === 1 ? 1 : Math.max(1, Math.round(Math.sqrt(n * sp.along / sp.apart))), per = Math.ceil(n / nr), x0 = -(per - 1) * sp.along / 2, z0 = F.rows === 1 ? 0 : -(nr - 1) * sp.apart * 0.85;
    const spots = []; for (let j = 0; j < nr; j++) for (let i = 0; i < per && spots.length < n; i++) { const x = x0 + i * sp.along + (rand() - 0.5) * sp.along * 0.35, z = z0 + j * sp.apart + (rand() - 0.5) * sp.apart * 0.12; spots.push([x, z, 0.88 + rand() * 0.24]); }
    put(r, spots.length, (i) => spots[i]);
    if (r.water) { paddy.visible = true; paddy.scale.set(per * sp.along / 2 + sp.along, 1, (nr * sp.apart) / 2 + sp.apart * 0.6); paddy.position.set(0, 0.006, z0 + (nr - 1) * sp.apart / 2); }
    applyLight(); return;
  }
  for (const k of F.kinds === 'self' ? [[shown || S.plant, 1]] : F.kinds) {
    const [id, share] = Array.isArray(k) ? k : [k, 1 / F.kinds.length];
    put(id, Math.round((+(Q.get('fn') || 0) || F.count) * share), () => {
      if (spots.length) { for (;;) { const s = spots[Math.floor(rand() * spots.length)], a = rand() * 6.2832, d = s[2] * Math.sqrt(-2 * Math.log(1 - rand() * 0.98)) * 0.7, x = s[0] + Math.cos(a) * d, z = s[1] + Math.sin(a) * d; if (Math.hypot(x, z) > F.clear) return [x, z, SIZES[Math.floor(rand() * SIZES.length)] * (0.88 + rand() * 0.24)]; } }
      const a = rand() * 6.2832, d = F.clear + (F.reach - F.clear) * Math.sqrt(rand()); return [Math.cos(a) * d, Math.sin(a) * d, 0.75 + rand() * 0.5];
    });
  }
  // the far edge of the meadow: a row of bushes, and tall dark grass standing against them as a wall
  const edge = (i, n, back) => { const a = Math.PI * (1.12 + 0.76 * (i + rand()) / n), d = 13 + back + rand() * 1.6 + 2.5 * Math.sin(a * 5); return [Math.cos(a) * d, Math.sin(a) * d]; };
  // flowers in drifts: each kind in a few patches of its own, thick in the middle and thinning out (never salt and pepper)
  for (const [id, n] of F.drifts || []) { const cs = []; for (let i = 0; i < 3; i++) { const a = rand() * 6.2832, d = F.clear + 3 + (F.reach * 0.7 - F.clear - 3) * Math.sqrt(rand()); cs.push([Math.cos(a) * d, Math.sin(a) * d, 1.5 + rand() * 1.9]); } { const k = (F.drifts || []).findIndex((q) => q[0] === id); cs[0] = [-9.5 + ((k * 5.3) % 17) + (rand() - 0.5) * 2, -10 + ((k * 7.1) % 15) + (rand() - 0.5) * 2, 1.5 + rand()]; }          // (one patch of each kind where the lab's camera looks, each in a place of its own)
    put(id, n, () => { for (;;) { const c = cs[Math.floor(rand() * cs.length)], a = rand() * 6.2832, d = c[2] * Math.sqrt(-2 * Math.log(1 - rand() * 0.98)) * 0.6, x = c[0] + Math.cos(a) * d, z = c[1] + Math.sin(a) * d; if (Math.hypot(x, z) > F.clear) return [x, z, 0.9 + rand() * 0.5]; } }); }
  // flowers in big sweeps: each kind in a few long broad bands, thick along the middle and thinning to the edges, one of
  // each kind where the lab's camera looks, so the meadow reads as broad strokes of colour
  for (const [id, n, sw] of F.sweeps || []) put(id, n, () => { for (;;) {
    let u = rand(), s = sw[sw.length - 1]; for (const q of sw) { if (u < q[5]) { s = q; break; } u -= q[5]; }
    const g = () => Math.sqrt(-2 * Math.log(1 - rand() * 0.995)) * Math.cos(6.2832 * rand()), a = g() * s[2] * 0.26, b = g() * s[3] * 0.26;
    const x = s[0] + Math.cos(s[4]) * a - Math.sin(s[4]) * b, z = s[1] + Math.sin(s[4]) * a + Math.cos(s[4]) * b;
    if (Math.hypot(x, z) > F.clear + 0.4) return [x, z, 0.9 + rand() * 0.5]; } });
  if (F.wall) put(F.wall[0], F.wall[1], (i) => [...edge(i, F.wall[1], 0), 0.8 + rand() * 0.45]);
  if (F.bushes) put(F.bushes[0], F.bushes[1], (i) => [...edge(i, F.bushes[1], 2.6), 0.8 + rand() * 0.4]);
  for (const [id, n, back] of F.more || []) put(id, n, (i) => [...edge(i, n, back), 0.8 + rand() * 0.4]);          // (the field's bushes and trees, along its far edge)
  if (stands.length) {          // the forest's colour laid on the ground from above, for the land beyond the last step
    const N = 128, d = new Uint8Array(N * N * 4), sum = new Float32Array(N * N * 4), reach = F.reach * 1.05;
    for (const st of stands) for (let i = 0; i < st.count; i++) {
      const cx = (st.P[i * 4] / (2 * reach) + 0.5) * N, cz = (st.P[i * 4 + 2] / (2 * reach) + 0.5) * N, r = Math.max(1.2, st.plant.radius * st.P[i * 4 + 3] / (2 * reach) * N * 1.3);
      for (let y = Math.max(0, Math.floor(cz - r)); y <= Math.min(N - 1, Math.ceil(cz + r)); y++) for (let x = Math.max(0, Math.floor(cx - r)); x <= Math.min(N - 1, Math.ceil(cx + r)); x++) {
        const w = Math.max(0, 1 - Math.hypot(x - cx, y - cz) / r); if (w <= 0) continue; const o = (y * N + x) * 4; sum[o] += st.cover.r * w; sum[o + 1] += st.cover.g * w; sum[o + 2] += st.cover.b * w; sum[o + 3] += w;
      }
    }
    for (let i = 0; i < N * N; i++) { const w = sum[i * 4 + 3]; if (w > 0) for (let c = 0; c < 3; c++) d[i * 4 + c] = Math.round(255 * Math.pow(sum[i * 4 + c] / w, 1 / 2.2)); d[i * 4 + 3] = Math.round(255 * Math.min(1, w * 1.4)); }
    const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
    if (groundMat.uniforms.canopy.value) groundMat.uniforms.canopy.value.dispose();
    groundMat.uniforms.canopy.value = t; groundMat.uniforms.canopyReach.value = reach; groundMat.uniforms.canopyOn.value = 1;
  }
  applyLight();
}
// the plant in front of you at one distance step, close up (the Distance window's "This plant as")
function setSolo() {
  if (solo) { scene.remove(solo.group); solo.dispose(); solo = null; }
  if (plant) plant.visible = S.step === 'auto';
  if (S.step === 'auto' || !plant) return;
  solo = flora.stand(RECIPE[S.plant] || RECIPES[0], 1, { quality: S.budget > 0 ? 'normal' : S.quality, seed: S.seed, vary: S.vary, ...(S.farWay === 'old' ? { simple: 'potato', far: 'old' } : {}) });          // (one plant: its seed's own shade, as asked; seed 1 is its measured colours)
  if (!solo.old) solo.handPx = S.farPx;
  solo.place(0, 0, 0, 0, 0, 1, 0.5); solo.placed(); solo.force = Math.max(0, STEPS.indexOf(S.step)); scene.add(solo.group);          // (FLORA GROUND: these were left inside the comment above since FLORA GROW, so "This plant as" drew nothing for any plant)
}

// ---- the camera: fly, and frame the plant ----
const cam = { pos: new THREE.Vector3(0, 4, 20), yaw: 0, pitch: 0 };
let CAM = null;   // (the camera's controls, orbit.js: made once the menus are)
function frame(turn = 0.6, lift = 0.16, back = 1) {
  const h = info ? info.height : 5, r = info ? info.radius : 3, size = Math.max(h, r * 1.7), d = size * 1.75 * back / Math.tan(camera.fov * Math.PI / 360) * 0.5 + r;
  const target = new THREE.Vector3(0, h * 0.5, 0);
  cam.pos.set(Math.sin(turn) * d, h * 0.5 + d * lift, Math.cos(turn) * d);
  const to = target.clone().sub(cam.pos); cam.yaw = Math.atan2(-to.x, -to.z); cam.pitch = Math.atan2(to.y, Math.hypot(to.x, to.z));
  if (CAM) CAM.lookFrom(cam.pos.toArray(), target.toArray());          // (orbit turns round the plant's middle)
}
function placeCamera(c = camera, p = cam) { c.position.copy(p.pos); c.rotation.set(p.pitch, p.yaw, 0, 'YXZ'); }
// (the camera's controls are orbit.js, made below once the menus are: orbit by default, fly beside it)
const speed = () => Math.max(1.5, (info ? Math.max(info.height, info.radius) : 5) * 0.9);
canvas.addEventListener('pointerdown', () => hideTip());

// ---- the menus ----
const pct = (v) => Math.round(v * 100) + '%', deg = (v) => Math.round(v) + '°', x2 = (v) => (+v).toFixed(2);
const WIN = {
  flowers: { label: 'Flowers', items: [
    ['flower', 'Flower', 'pick', [['', 'Its own'], ['none', 'None'], ...Object.keys(FLOWERS).map((k) => [k, FLOWERS[k].label || k])], null, 'Every plant has a socket for a flower at the ends of its stems, branches or twigs. Its own: what the plant carries by nature (most trees: nothing). Pick any flower to put it in the socket.'],
    ['flowerShare', 'Amount', 0.05, 1, 0.05, 'How many of the plant\'s ends carry the picked flower.', pct],
    ['bloom', 'Season', 0, 2, 0.05, 'The flowers\' season: buds (left), full flower (middle), faded and over (right). Each flower is a little ahead of or behind the others. A tree in blossom carries few leaves; they come as the flowers go.', (v) => (v < 0.4 ? 'buds' : v < 1.2 ? 'in flower' : v < 1.9 ? 'fading' : 'over')],
    ['flowerHue', 'Colour', 0, 355, 5, 'Turns the flower\'s colours round the colour wheel (0: its own colours).', deg],
    ['flowerSeed', 'Another world', 'seed', null, null, 'Gives the showing plant a flower made at random: its shape, its colours and how it is carried. Another: a new one. (Pick "Its own" above to go back.)'],
  ] },
  grow: { label: 'Growth and detail', items: [
    ['vary', 'Colour by copy', 0, 2, 0.05, 'No two copies of a plant are one colour: each is a little darker or lighter, warmer or greyer, by its seed (its bark and its leaves each their own). 0: every copy the same; 1: the usual; 2: twice as much. Press Another (the seed) to see the next copy.', x2],
    ['growth', 'Growth', 0.03, 1, 0.005, 'From a seed (left) to full grown (right). It is the same plant all the way: the same limbs in the same places, fewer and smaller when young.', pct],
    ['seed', 'Seed', 'seed', null, null, 'Another plant of the same kind: a different seed, a different shape.'],
    ['quality', 'Quality', 'pick', [['map', 'Map'], ['potato', 'Potato'], ['normal', 'Normal'], ['gaming', 'Gaming']], null, 'How much detail. Map: the cheapest form, about 100 triangles a tree, for a map of a hundred thousand of them (for another number, set the triangle budget below to a few dozen or more). Potato for weak phones, Gaming for the full plant. The outline is kept and the fine detail goes first.'],
    ['budget', 'Triangle budget', 0, 8000, 10, 'Or ask for a number of triangles and the plant is built to it (0: use the quality above). Fewer, bigger leaf cards first; then fewer sides on the wood; then the thinnest twigs are left out. Below the least a plant can be made that way, it is built in its Map form: a plain trunk and a few big leaf cards.', (v) => (v > 0 ? Math.round(v) + ' triangles' : 'off')],
    ['season', 'Autumn', 0, 1, 0.01, 'Turns the leaves toward their autumn colours (for plants that have them); a larch\'s needles fall late in it, bare at the far right. The leaf pictures hold only light and shade: the colour comes from the plant.', pct],
    ['harvest', 'After harvest', 'toggle', null, null, 'A crop after its harvest: wheat and rice cut to stubble, corn picked and left as dry stalks, pumpkins cut and lying on bare ground, cabbages cut to their stumps, cotton picked. Plants that are not crops do not change.'],
  ] },
  light: { label: 'Light', items: [
    ['crownNormals', 'Light from the crown\'s middle', 'toggle', null, null, 'On: every leaf card is lit as part of one round crown, so the tree has a sunny side and a shaded side. Off: each card is lit by its own facing, and the tree flickers like a pile of flat pictures.'],
    ['innerDark', 'Darker inside and low down', 'toggle', null, null, 'On: leaves deep in the crown and under it are darker, as they are in the shade of the rest. Off: every leaf as bright as the outside ones.'],
    ['selfShade', 'The crown shades itself', 'toggle', null, null, 'On: the side away from the sun falls into the crown\'s own shadow (worked out from its shape, no shadow map). Off: only each leaf\'s own facing counts.'],
    ['groundShadow', 'Shadow on the ground', 'toggle', null, null, 'On: a soft shadow in the plant\'s own shape, laid where the sun would throw it (a small blurred picture, no shadow map). Off: none.'],
    ['lightThrough', 'Light through the leaves', 'toggle', null, null, 'On: looking toward the sun, the outer leaves glow yellow-green with the light coming through them. Off: leaves are solid.'],
    ['turnCards', 'Turn edge cards to face you', 'toggle', null, null, 'On: a leaf card at the rim of a crown, which you would see edge-on as a dark streak, swings about its middle to face you, so the outline is made of leaves. Off: the streaks.'],
    ['edgeFade', 'Fade cards seen edge-on', 'toggle', null, null, 'On: a leaf card turned edge-on to you fades away instead of showing as a thin line (what gives flat cards away). Off: you see the lines.'],
    ['barkDepth', 'Bark depth', 'toggle', null, null, 'On: the bark has depth. Its furrows and cracks are darker where little light gets in, and the light falls across its ridges, plates and strings as on real bark (painted from the shapes of the real trees). How much depends on the Quality above: Potato and Map shade the furrows only; Normal also lights the ridges; Gaming also lets the furrows shade themselves close up. A twig stays smooth. Off: the bark as it was before, flat paint on a tube, to compare.'],
    ['mossOn', 'Moss and lichen', 'toggle', null, null, 'On: moss and lichen grow on the bark, worked out by the shader where they grow on real trees. Moss gathers low on the trunk and the roots, on the upper side of leaning trunks and limbs and on the shady side, first down in the furrows and then over the ridges, in soft green cushions; lichen in pale grey-green, grey and a little orange crusty patches with a raised edge, on the open, lit bark. How much depends on the kind of plant (a live oak or a tree fern much, a birch a little, a desert plant none) and on the sliders below. Off: clean bark, exactly as before.'],
    ['damp', 'Damp', 0, 3, 0.05, 'How damp the whole wood is, the one number a game gives for a forest. 0: dry, no moss at all; 1: each kind as mossy as it usually is; 2: a damp wood; 3: a rainforest, moss up the shady side of every trunk and along the tops of the limbs. A kind that never has moss (a cactus) gets none however damp.', (v) => (+v).toFixed(2)],
    ['mossAmt', 'Moss', 0, 2, 0.05, 'More or less moss on every plant at once (1: as the damp and the kind of plant say; 0: none; 2: twice).', (v) => '×' + (+v).toFixed(2)],
    ['lichenAmt', 'Lichen', 0, 2, 0.05, 'More or less lichen on every plant at once (1: as the kind of plant says, more on old trees; 0: none; 2: twice).', (v) => '×' + (+v).toFixed(2)],
    ['barkFine', 'Trees\' own bark', 'toggle', null, null, 'On (at Normal and Gaming, on WebGL2): the oak, the beech, the ponderosa pine and the cottonwood draw their trunks from strips of their own at twice the detail: the oak with broken blocky ridges, warm deep cracks and a finer layer of cracks, the beech with fine crazing, pores and old branch scars ringed with folds, the ponderosa with big plates of curly scales between dark furrows, the cottonwood with thick corky ridges round long uneven diamonds. Off, and always at Potato: the shared bark strips, as before.'],
    ['sunHeight', 'Sun height', 4, 88, 0.5, 'How high the sun stands. Low: long shadows, warm light.', deg],
    ['sunTurn', 'Sun direction', 0, 360, 1, 'Where the sun stands round the compass. Put it behind the plant to see the light come through the leaves.', deg],
    ['grid', 'Metre squares', 'toggle', null, null, 'Faint lines on the ground a metre apart, to judge a plant\'s size.'],
    ['painted', 'Painted ground', 'toggle', null, null, 'Under the meadow: the ground painted with the same grass blades and the same colours as the tufts, so a tuft grows out of it with no visible foot. Off: plain ground.'],
  ] },
  distance: { label: 'Distance', items: [
    ['lod', 'Steps by distance', 'toggle', null, null, 'On: each tree of the Forest and the Map is drawn whole near you, and once it stands only so many pixels tall on your screen, as its own picture: a picture of that very tree from your side, lit by the same sun and leaning in the same wind, so its shape and colour stay as they were. Beyond that it is not drawn at all (the ground wears the forest\'s colour). Each hand-over is a fine dither. Off: every tree whole, to compare the counts.'],
    ['farWay', 'Far trees', 'pick', [['new', 'Their own picture'], ['old', 'Grown again (before)']], null, 'Their own picture (now): a far tree is a picture of the very tree drawn near, taken from 144 to 256 directions. Grown again (as it was before): in the middle distance a simpler tree grown again with fewer pieces, whose limbs go other ways than the near tree\'s, then a small flat card of 64 directions lit its own way.'],
    ['farPx', 'Pictures from', 40, 260, 5, 'Where a far tree turns into its picture: once it stands this many pixels tall on your screen or less. Smaller: whole trees further out, so the picture is only ever seen small and sharp, but more whole trees to draw (the count below). The library\'s own is ' + FAR.normal.px + ' at every quality (it was 150 to 180, where the picture looked a little soft just before the tree turned whole).', (v) => Math.round(v) + ' px tall'],
    ['lodScale', 'Distances', 0.15, 3, 0.01, 'Stretches or shrinks every step. A small number brings the pictures and the bare coloured ground close, so you can look at them.', (v) => '×' + (+v).toFixed(2)],
    ['lodTint', 'Show the steps in colour', 'toggle', null, null, 'Whole trees keep their own colour; pictures are tinted orange (and, the way before, the simpler trees blue).'],
    ['step', 'This plant as', 'pick', [['auto', 'Itself'], ['whole', 'Whole'], ['simple', 'Simple (before)'], ['standin', 'Its picture']], null, 'See the plant in front of you as each distance step draws it, close up: whole, or its picture (walk round it: it turns to face you and shows the views nearest your side; close up it is soft, as it is only ever seen small). Simple is the way before only: the plant grown again at its Potato tier.'],
  ] },
  looks: { label: 'Looks', items: [
    ['dust', 'Dusty', 0, 1, 0.01, 'The whole plant greyed and paled by sun and dust, as a desert plant in a dry summer: 0 lush, 1 dusty. Only its green parts (leaves, needles, sepals); its flowers keep their colours. Baked into the plant (a recipe\'s `dust`).', pct],
    ['copyDust', 'Dusty copies', 0, 1, 0.01, 'In the Patch: each copy\'s own dustiness, in the shader, all still one draw call (a field\'s `place(..., { dust })`).', pct],
    ['dustSpread', 'Lush to dusty', 'toggle', null, null, 'In the Patch: the copies go from lush on one side to as dusty as "Dusty copies" on the other.'],
    ['flower2Share', 'Second colour', 0, 1, 0.05, 'In the Patch: this share of the copies have their flowers in the colour beside (each copy\'s own flower tint; the leaves stay as they are). The violet has half of its copies yellow of itself.', pct],
    ['flower2', 'Flower colour', 'colour', null, null, 'The second flower colour.'],
    ['leafShare', 'Tinted leaves', 0, 1, 0.05, 'In the Patch: this share of the copies have their leaves tinted the colour beside (their flowers keep theirs).', pct],
    ['leafTint', 'Leaf colour', 'colour', null, null, 'The leaf tint.'],
    ['leafAmount', 'Tint strength', 0, 1, 0.05, 'How far the tinted copies\' leaves go to that colour.', pct],
    ['night', 'Night', 'toggle', null, null, 'A dark night with a faint moon, to see what glows (a plant\'s or a flower\'s glow: the Moonbell).'],
    ['glow', 'Glow', 0, 2, 0.05, 'How strongly the glowing parts glow at night (by day a quarter of it: a game might raise it as night falls).', pct],
  ] },
  visit: { label: 'Visitors', items: [
    ['visitor', 'Visitor', 'pick', [['', 'None'], ['drag', 'One you move'], ['walk', 'One that walks by']], null, 'Some of the Fantasy plants notice someone coming: the Shy spiral winds down into its base and comes back slowly after they have gone, the Eye flower turns its head to follow them, the Tentacle vine reaches toward them, the Coral bush pulls its glowing polyps into its tips. One you move: a figure on the ground; drag it about. One that walks by: a figure that walks past the plant and away, again and again. A game hands the library the places of up to four (the player, animals).'],
    ['visitNear', 'Noticed from', 0, 6, 0.1, 'How near a visitor must come to be noticed, in metres (0: what each plant\'s own recipe says).', (v) => (+v ? (+v).toFixed(1) + ' m' : 'its own')],
  ] },
  wind: { label: 'Wind', items: [
    ['wind', 'Strength', 0, 2.5, 0.01, 'How hard the world\'s wind blows: 0 calm, 1 a breeze, 2 a strong wind. Every plant leans the same way where it stands, a grass blade far, a flower stalk some, a shrub little, a tree\'s trunk hardly and its outer branches more; each stem sways a little of its own, and each leaf turns a little on its stalk.', x2],
    ['gusts', 'Gusts', 0, 1, 0.01, 'How gusty: 0 a steady wind; 1 strong gusts that roll across the land as waves, so you see a gust cross a field, the plants leaning further as it passes.', pct],
    ['windTo', 'Blows toward', 0, 359, 1, 'The way the wind blows, in degrees round from the red grid line. Every plant and tuft leans this way.', deg],
  ] },
};
const MENU = [
  { id: 'plants', label: 'Plants', title: 'Pick a plant, by kind' }, { id: 'grow', label: 'Grow', title: 'Growth, seed, quality or a triangle budget' }, { id: 'flowers', label: 'Flowers', title: 'The flower in the plant\'s socket: which, how many, its season and colours; and a random one for another world' }, { id: 'light', label: 'Light', title: 'The lighting lessons, each on and off; the sun' },
  { id: 'maker', label: 'Maker', title: 'The Flower Maker: start from a named flower and change any of its settings' }, { id: 'looks', label: 'Looks', title: 'Dusty or lush; each copy its own flower colour and leaf tint; night and glow' },
  { id: 'wind', label: 'Wind', title: 'The wind' }, { id: 'visit', label: 'Visitors', title: 'Someone the Fantasy plants notice: drag one about, or let one walk by' }, { id: 'distance', label: 'Distance', title: 'Far-away plants: simple trees, stand-in cards, the ground\'s colour' }, { id: 'pictures', label: 'Pictures', title: 'The leaf and bark pictures, all painted in code' }, { id: 'numbers', label: 'Counts', title: 'Triangles, draw calls, frame time, memory' },
];
const menus = studio ? null : makeMenus({ items: MENU, title: 'Flora Lab', store: 'floralab.windows.v1', onOpen: (id, on) => { if (on) refresh(id); }, top: () => document.getElementById('top').getBoundingClientRect().bottom });
// the camera's controls (orbit.js, the labs' camera; the choice at the foot of the master menu): orbit round the plant,
// or fly
const ray3 = new THREE.Raycaster();
CAM = studio ? null : makeCamera({
  canvas, cam, axes: 'three', fov: () => camera.fov * Math.PI / 180, ground: () => 0, clear: 0.05, store: 'floralab.camera', menus, hint: document.querySelector('.sl-hint'),
  pick: (cx, cy, R) => { ray3.set(new THREE.Vector3(...R.o), new THREE.Vector3(...R.d)); ray3.far = 3000; const h = ray3.intersectObjects(scene.children, true).find((i) => i.object.visible && i.object !== dome); return h ? h.point.toArray() : null; },
  near: 0.3, far: () => camera.far * 0.5, reach: () => Math.max(3, cam.pos.length()), speed,
  fly: { fast: 4, wheel: () => speed() * 0.004, pinch: () => speed() * 0.012, slide: () => speed() * 0.0072, look: 0.0042, lookY: -1, level: false, floor: true },
});
// THE VISITOR (FLORA FANTASY 1): a figure the Fantasy plants notice (flora.setVisitors), dragged about on the ground, or
// walking past the plant and away again and again. ?visitor=drag|walk, ?vx=&vz= (where it stands), ?vnear= (metres)
const visitor = new THREE.Group(); visitor.visible = false; scene.add(visitor);
{ const m = new THREE.MeshBasicMaterial({ color: 0x4a5468 }), skin = new THREE.MeshBasicMaterial({ color: 0xb08870 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.17, 0.75, 10), m); body.position.y = 0.42; const head = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 8), skin); head.position.y = 0.92;
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.22, 0.27, 24), new THREE.MeshBasicMaterial({ color: 0xffe9a8, transparent: true, opacity: 0.7 })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.01; visitor.add(body, head, ring); }
const vis = { x: Q.get('vx') != null ? +Q.get('vx') : 1.6, z: Q.get('vz') != null ? +Q.get('vz') : 1.2, drag: null };
function setVisitor() { visitor.visible = !!S.visitor; for (const m of flora._fxMats ? flora._fxMats.values() : []) { const n = m.uniforms.uFxB.value; if (n.userNear == null) n.userNear = n.x; n.x = S.visitNear > 0 ? S.visitNear : n.userNear; } }
function moveVisitor(t, dt) {
  setVisitor();
  if (!S.visitor) { flora.setVisitors([]); return; }
  if (S.visitor === 'walk') {          // past the plant at a walk, 7 m out to 7 m out the other side, a pause, and back the other way
    const R = Math.max(2.5, (info ? info.radius : 1) + 2), leg = 2 * R / 1.1 + 4, k = (t % (2 * leg)) / leg, dir = k < 1 ? 1 : -1, f = Math.min(1, (k % 1) * leg / (2 * R / 1.1));
    vis.x = dir * (-R + 2 * R * f); vis.z = (Q.get('vz') != null ? +Q.get('vz') : 0.45) + 0.25 * Math.sin(t * 0.3);
  }
  visitor.position.set(vis.x, 0, vis.z); visitor.rotation.y = Math.atan2(-vis.x, -vis.z);
  flora.setVisitors([[vis.x, 0.9, vis.z]]);
}
{ const ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), at = (e) => { const r = canvas.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1), camera); return ray; };
  canvas.addEventListener('pointerdown', (e) => { if (S.visitor !== 'drag' || !visitor.visible) return; const hit = at(e).intersectObject(visitor, true)[0]; if (!hit) return; vis.drag = e.pointerId; try { canvas.setPointerCapture(e.pointerId); } catch (_) { /* a synthetic pointer */ } e.stopImmediatePropagation(); e.preventDefault(); }, { capture: true });
  canvas.addEventListener('pointermove', (e) => { if (vis.drag !== e.pointerId) return; const p = at(e).ray.intersectPlane(plane, new THREE.Vector3()); if (p) { vis.x = p.x; vis.z = p.z; } e.stopImmediatePropagation(); }, { capture: true });
  const up = (e) => { if (vis.drag !== e.pointerId) return; vis.drag = null; e.stopImmediatePropagation(); }; canvas.addEventListener('pointerup', up, { capture: true }); canvas.addEventListener('pointercancel', up, { capture: true }); }
const tipBox = document.getElementById('tip');
let mossTimer = 0;
let tipTimer = 0;
// a control's plain description: on hover (its title) and, for a phone, on a tap of its name
function showTip(text) { tipBox.textContent = text; tipBox.hidden = false; clearTimeout(tipTimer); tipTimer = setTimeout(hideTip, 9000); }
function hideTip() { tipBox.hidden = true; }
tipBox.onclick = hideTip;
const built = {};
function control(it) {
  const [k, label, a, b, step, tip, fmt] = it, row = el('div', 'cw-slider'); row.title = tip || '';
  const name = el('span', 'kl-label', label); name.onclick = () => showTip(label + ': ' + tip); name.style.cursor = 'help';
  if (a === 'toggle') {
    const c = el('button', 'chip', label); c.title = tip; const sync = () => { c.classList.toggle('on', !!S[k]); c.setAttribute('aria-pressed', String(!!S[k])); };
    c.onclick = () => { S[k] = S[k] ? 0 : 1; sync(); changed(k); }; sync();
    const q = el('button', 'chip sub', '?'); q.title = tip; q.setAttribute('aria-label', 'What ' + label + ' does'); q.onclick = () => showTip(label + ': ' + tip);
    row.append(c, q); return { row, sync };
  }
  if (a === 'pick') {
    const chips = b.map(([v, text]) => { const c = el('button', 'chip', text); c.title = tip; c.onclick = () => { S[k] = v; if (k === 'quality') S.budget = 0; sync(); changed(k); refresh('grow'); }; return [v, c]; });
    const sync = () => { for (const [v, c] of chips) c.classList.toggle('on', S[k] === v && !(k === 'quality' && S.budget > 0)); };
    sync(); row.append(name, ...chips.map((c) => c[1])); return { row, sync };
  }
  if (a === 'colour') {
    const c = el('input', 'kl-colour'); c.type = 'color'; c.title = tip; const sync = () => { c.value = S[k]; };
    c.oninput = () => { S[k] = c.value; changed(k); }; sync(); row.append(name, c); return { row, sync };
  }
  if (a === 'seed') {
    const val = el('span', 'kl-val', String(S[k])), next = el('button', 'chip', 'Another'), prev = el('button', 'chip sub', 'Back'); next.title = prev.title = tip;
    const sync = () => { val.textContent = String(S[k]); };
    next.onclick = () => { S[k]++; sync(); changed(k); }; prev.onclick = () => { S[k] = Math.max(1, S[k] - 1); sync(); changed(k); };
    row.append(name, prev, next, val); return { row, sync };
  }
  const input = el('input'); input.type = 'range'; input.min = a; input.max = b; input.step = step; input.setAttribute('aria-label', label);
  const val = el('span', 'kl-val'), sync = () => { input.value = S[k]; val.textContent = fmt ? fmt(S[k]) : S[k]; };
  input.oninput = () => { S[k] = +input.value; val.textContent = fmt ? fmt(S[k]) : S[k]; changed(k); };
  sync(); row.append(name, input, val); return { row, sync };
}
function refresh(id) {
  if (!menus) return;
  const body = menus.body(id);
  if (WIN[id]) {
    if (!built[id]) { built[id] = WIN[id].items.map(control); const sec = el('div', 'cw-sec'); for (const c of built[id]) sec.append(c.row); body.append(sec);
      if (id === 'grow') { built.growNote = el('div', 'cw-sum'); body.append(built.growNote); } }
    for (const c of built[id]) c.sync();
    if (id === 'grow') built.growNote.textContent = growText();
    if (id === 'distance') { if (!built.distNote) { built.distNote = el('div', 'cw-sum'); body.append(built.distNote); } built.distNote.textContent = distText(); }
  } else if (id === 'plants') {
    if (!built.plants) {
      built.plants = [];
      for (const fam of FAMILIES) {
        const sec = el('div', 'cw-sec'), row = el('div', 'cw-row'); sec.append(el('div', 'fl-fam', fam), row);
        for (const r of RECIPES.filter((q) => q.family === fam && !q.hidden)) { const c = el('button', 'chip', r.label); c.title = r.label + (r.from ? ' (after ' + r.from + ')' : ''); c.onclick = () => { S.plant = r.id; changed('plant'); frame(); refresh('plants'); }; row.append(c); built.plants.push([r.id, c]); }
        body.append(sec);
      }
      const sec = el('div', 'cw-sec'), row = el('div', 'cw-row'); sec.append(el('div', 'fl-fam', 'Style'), row);
      for (const [v, text, tip] of [['real', 'Realistic', 'Fine leaf pictures, many cards.'], ['low', 'Low-poly', 'Bold simple leaf pictures with a solid heart, for few big cards.']]) { const c = el('button', 'chip', text); c.title = tip; c.onclick = () => { S.style = v; makeFlora(); growNow(); refresh('plants'); built.cells = null; }; row.append(c); built.plants.push(['style:' + v, c]); }
      body.append(sec);
    }
    for (const [id2, c] of built.plants) c.classList.toggle('on', id2 === S.plant || id2 === 'style:' + S.style);
    if (!built.onSec) { built.onSec = el('div', 'cw-sec'); built.onRow = el('div', 'cw-row'); built.onSec.append(el('div', 'fl-fam', 'Grows on'), built.onRow); body.prepend(built.onSec); }          // (FLORA VINES: what the vine on show climbs)
    const ch = onChoices(RECIPE[S.plant]); built.onSec.hidden = !ch.length; built.onRow.replaceChildren(...ch.map(([v, text]) => { const c = el('button', 'chip' + (v === S.onShown ? ' on' : ''), text); c.title = 'Grow the vine on ' + text.toLowerCase() + ' (a plain stand-in; a game hands the vine its own)'; c.onclick = () => { S.on = v; growNow(); refresh('plants'); }; return c; }));
  } else if (id === 'maker') makerWindow(body);
  else if (id === 'pictures') picturesWindow(body);
  else if (id === 'numbers') { if (!built.numbers) { built.numbers = el('div', 'cw-sum'); body.append(built.numbers); } refreshNumbers(); }
}
const distText = () => { const mb = (b) => (b / 1048576).toFixed(0); if (!stands.length) return solo ? `This plant as drawn now: ${solo.stats.triangles.toLocaleString()} triangles. ${solo.old ? 'The old stand-in is one card (2 triangles) with two pictures of ' + mb(solo.imposter.bytes) + ' MB together.' : 'Its picture is one card (8 triangles, in bands so it bends in the wind) from ' + solo.imposter.views * solo.imposter.views + ' directions, its pictures ' + mb(solo.imposter.bytes) + ' MB together.'}` : 'Switch the Forest on (top of the screen) to see the steps at work.'; const t = stands.reduce((a, st) => ({ whole: a.whole + st.stats.whole, simple: a.simple + st.stats.simple, standIn: a.standIn + st.stats.standIn, gone: a.gone + st.stats.gone, triangles: a.triangles + st.stats.triangles }), { whole: 0, simple: 0, standIn: 0, gone: 0, triangles: 0 }), pics = new Set(stands.map((st) => st.imposter)), from = stands.filter((st) => !st.old && st.stats.from).map((st) => st.stats.from * st.H);
  return stands[0].old ? `Forest now (as before): ${t.whole} whole, ${t.simple} grown again simpler, ${t.standIn} small cards, ${t.gone} left to the ground's colour: ${t.triangles.toLocaleString()} triangles of trees. Card pictures: ${mb([...pics].reduce((n, p) => n + p.bytes, 0))} MB.` : `Forest now: ${t.whole} whole, ${t.standIn} as their own pictures, ${t.gone} left to the ground's colour: ${t.triangles.toLocaleString()} triangles of trees. The pictures take over from about ${from.length ? Math.round(Math.min(...from)) + ' to ' + Math.round(Math.max(...from)) : '?'} m away (where each kind stands ${stands[0].handPx ? Math.round(stands[0].handPx) : '?'} pixels tall or less on this screen). Pictures: ${mb([...pics].reduce((n, p) => n + p.bytes, 0))} MB.`; };
const growText = () => (info ? `${info.triangles.toLocaleString()} triangles now (full detail: ${info.stats.full.toLocaleString()}); wood ${info.stats.wood.toLocaleString()}, leaves ${info.stats.leaf.toLocaleString()}; ${info.height.toFixed(1)} m tall; built in ${info.ms.toFixed(0)} ms` : '');
function changed(k) {
  if (k === 'flowerSeed') { S.flower = 'other'; refresh('flowers'); }          // ("Another world": the showing plant takes a flower made at random)
  if (['dust', 'copyDust', 'dustSpread', 'flower2Share', 'flower2', 'leafShare', 'leafTint', 'leafAmount'].includes(k)) { growNow(); return; }
  if (k === 'night' || k === 'glow') { applyLight(); return; }
  if (['mossOn', 'damp', 'mossAmt', 'lichenAmt', 'barkFine'].includes(k)) { clearTimeout(mossTimer); mossTimer = setTimeout(() => { flora.setBarkFine(!!S.barkFine); const m = mossNow(); flora.setMoss({ damp: m.damp, moss: m.moss, lichen: m.lichen, on: m.mossOn }); }, k === 'mossOn' || k === 'barkFine' ? 0 : 120); return; }          // (FLORA BARK 2: far pictures drawn again once the slider rests)
  if (k === 'visitor' || k === 'visitNear') return;          // (taken up next frame)
  if (k === 'quality') flora.setBarkDepth(barkLevel());
  if (['plant', 'growth', 'seed', 'quality', 'budget', 'season', 'harvest', 'flower', 'flowerShare', 'bloom', 'flowerHue', 'flowerSeed', 'vary'].includes(k)) { if (k === 'vary') applyLight(); growNow(); if (built.growNote) built.growNote.textContent = growText(); syncTop(); }
  else if (k === 'step') setSolo();
  else if (k === 'farPx') { for (const st of stands) if (!st.old) st.handPx = S.farPx; if (solo && !solo.old) solo.handPx = S.farPx; }
  else if (k === 'farWay') { setSolo(); if (fill && FILLS[fill].stand) setFill(fill); applyLight(); }
  else applyLight();
  groundMat.uniforms.grid.value = S.grid ? 1 : 0;
}
// the growth slider along the top
const gIn = document.getElementById('growth'), gVal = document.getElementById('growthv');
function syncTop() { gIn.value = S.growth; gVal.textContent = pct(S.growth); }
gIn.oninput = () => { S.growth = +gIn.value; changed('growth'); if (built.grow) for (const c of built.grow) c.sync(); };
{ const top = document.getElementById('views');
  const b = el('button', 'chip sub', 'Frame it'); b.title = 'Bring the whole plant back into view'; b.onclick = () => frame(); top.append(b);
  for (const k of Object.keys(FILLS)) { const c = el('button', 'chip', FILLS[k].label); c.title = FILLS[k].tip; c.onclick = () => { setFill(fill === k ? null : k); applyLight(); for (const q of top.querySelectorAll('[data-fill]')) q.classList.toggle('on', q.dataset.fill === fill); if (fill) showTip(FILLS[k].label + ': ' + FILLS[k].tip); }; c.dataset.fill = k; top.append(c); }
  const s = el('button', 'chip sub', 'Sheet'); s.title = 'All the painted leaf pictures as one sheet'; s.onclick = () => { location.search = '?page=atlas' + (S.style !== 'real' ? '&style=' + S.style : ''); }; top.append(s); }

// ---- THE FLOWER MAKER (FLORA MAKER): start from a named flower, change any setting, see it at once, copy the recipe ----
const MK = { from: FLOWERS[Q.get('mfrom')] ? Q.get('mfrom') : 'tulip', f: null, alone: Q.get('malone') === '0' ? 0 : 1, host: RECIPE[S.plant] ? S.plant : 'violet', rows: [] };
MK.f = structuredClone(FLOWERS[MK.from]);
function makerRecipe() {
  const f = { ...MK.f, name: 'maker', label: (MK.f.label || MK.from) + ' (made)' };
  if (MK.alone) return asPlant(f);
  const r = RECIPE[MK.host]; return { ...r, id: r.id + '-maker', flowers: { ...(r.flowers && !Array.isArray(r.flowers) ? r.flowers : { share: 0.6 }), flower: f } };
}
const SECTION = (k) => (/^(colours|vary)/.test(k) ? 'Colours' : /^(centre|filaments|pistil)/.test(k) ? 'The middle: disc, stamens, filaments, pistil' : /^(sepal|bract|cap|spurs)/.test(k) ? 'Behind the head: sepals, bracts, cap, spurs'
  : /^(stageVary|bud|fade|seed)/.test(k) ? 'Its season: bud, fading, seed head' : /^(shade|glow|jitter)/.test(k) ? 'Shading, glow, unevenness' : /^carry/.test(k) ? 'How the stem carries the heads' : /^card/.test(k) ? 'Heads drawn as crossed cards' : 'Shape and size');
const SETTING_DEFAULT = Object.fromEntries(FLOWER_SETTINGS.map((q) => [q[0], q[1]]));
function makerValue(key) { const own = settingOf(MK.f, key); if (own !== undefined && own !== null) return own; const full = flowerOf(MK.f), v = settingOf(full, key); if (v !== undefined && v !== null) return v; const d = shapeDefault(full, key); return d ?? SETTING_DEFAULT[key]; }
function makerSet(key, v, reframe = false) { MK.f = withSetting(MK.f, key, v); if (S.plant !== 'maker') { S.plant = 'maker'; reframe = true; } MK.reframe = MK.reframe || reframe; clearTimeout(MK.t); MK.t = setTimeout(() => { growNow(); if (MK.reframe) frame(); MK.reframe = false; if (MK.text) MK.text.value = recipeText(); }, 40); }
const recipeText = () => MK.from + ': ' + JSON.stringify(MK.f, (k, v) => (typeof v === 'number' ? +v.toFixed(4) : v)).replace(/"(\w+)":/g, '$1: ').replace(/,(?=\S)/g, ', ');
function makerWindow(body) {
  if (built.maker) { for (const r of MK.rows) r.sync(); return; }
  built.maker = true; body.textContent = '';
  const top = el('div', 'cw-sec'), row1 = el('div', 'cw-slider'), sel = el('select', 'mk-sel'); sel.title = 'The named flower to start from: every setting below starts at its value.';
  for (const k of Object.keys(FLOWERS)) { const o = el('option', null, FLOWERS[k].label || k); o.value = k; sel.append(o); } sel.value = MK.from;
  sel.onchange = () => { MK.from = sel.value; MK.f = structuredClone(FLOWERS[MK.from]); for (const r of MK.rows) r.sync(); makerSet('name', MK.from, true); };
  row1.append(el('span', 'kl-label', 'Start from'), sel);
  const row2 = el('div', 'cw-row'), alone = el('button', 'chip', 'On its own stalk'), inP = el('button', 'chip', 'In ' + (RECIPE[MK.host].label || MK.host));
  alone.title = 'The flower alone on a stalk with two leaves.'; inP.title = 'The flower in the plant that was showing when the Maker opened, at its own stems\' ends.';
  const syncA = () => { alone.classList.toggle('on', !!MK.alone); inP.classList.toggle('on', !MK.alone); };
  alone.onclick = () => { MK.alone = 1; syncA(); makerSet('name', MK.f.name, true); }; inP.onclick = () => { MK.alone = 0; syncA(); makerSet('name', MK.f.name, true); }; syncA();
  const copy = el('button', 'chip', 'Copy recipe'), reset = el('button', 'chip sub', 'Start again'); copy.title = 'The flower\'s recipe as text (onto the clipboard, and in the box below): give it to flowerOf(), or a plant\'s flowers socket.'; reset.title = 'Back to the named flower as it is.';
  copy.onclick = () => { MK.text.value = recipeText(); MK.text.hidden = false; MK.text.select(); try { navigator.clipboard.writeText(MK.text.value).catch(() => {}); } catch (_) { /* no clipboard: the box is selected */ } };
  reset.onclick = () => { MK.f = structuredClone(FLOWERS[MK.from]); for (const r of MK.rows) r.sync(); makerSet('name', MK.from, true); };
  const show = el('button', 'chip', 'Show it'); show.title = 'Show the flower being made (any change shows it too).'; show.onclick = () => { S.plant = 'maker'; growNow(); frame(); };
  row2.append(show, alone, inP, copy, reset);
  MK.text = el('textarea'); MK.text.rows = 4; MK.text.readOnly = true; MK.text.hidden = true;
  top.append(el('div', 'cw-note', 'Every setting of a flower, each starting at the named flower\'s own value. Change any: the flower on show changes at once. Hover (or tap) a name for what it does.'), row1, row2, MK.text); body.append(top);
  let sec = null, secName = '';
  for (const [key, , kind, a, b, note] of FLOWER_SETTINGS) {
    if (key === 'name') continue;
    const sn = SECTION(key); if (sn !== secName) { secName = sn; sec = el('div', 'cw-sec'); sec.append(el('div', 'cw-h', sn)); body.append(sec); }
    const row = el('div', 'cw-slider'), lab = el('span', 'kl-label', key.replace(/^colours\./, '').replace(/\./g, ' ')); row.title = note; lab.style.cursor = 'help'; lab.onclick = () => showTip(key + ': ' + note);
    let sync;
    if (kind === 'n' || kind === 'i') {
      const input = el('input'), val = el('span', 'kl-val'); input.type = 'range'; input.min = a; input.max = b; input.step = kind === 'i' ? 1 : (b - a) / 400; input.setAttribute('aria-label', key);
      const fmt = (v) => (v == null ? '-' : kind === 'i' ? String(Math.round(v)) : (+v).toFixed(Math.abs(v) < 0.1 ? 3 : 2));
      sync = () => { const v = makerValue(key); input.value = v ?? a; val.textContent = fmt(v); };
      input.oninput = () => { const v = +input.value; val.textContent = fmt(v); makerSet(key, v); };
      row.append(lab, input, val);
    } else if (kind === 'c') {
      const c = el('input', 'kl-colour'); c.type = 'color'; c.title = note; sync = () => { const v = makerValue(key); c.value = typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v : '#808080'; };
      c.oninput = () => makerSet(key, c.value); row.append(lab, c);
    } else if (kind === 'p') {
      const s2 = el('select', 'mk-sel'); for (const o of a) { const op = el('option', null, o); op.value = o; s2.append(op); } s2.title = note;
      sync = () => { s2.value = makerValue(key) ?? a[0]; }; s2.onchange = () => makerSet(key, s2.value); row.append(lab, s2);
    } else if (kind === 'b') {
      const c = el('button', 'chip', 'yes'); c.title = note; sync = () => { const v = !!makerValue(key); c.classList.toggle('on', v); c.textContent = v ? 'yes' : 'no'; };
      c.onclick = () => { makerSet(key, !makerValue(key)); sync(); }; row.append(lab, c);
    } else {
      const t = el('input', 'mk-text'); t.type = 'text'; t.title = note + ' (written as in a recipe, e.g. [1.2, 1.5] or { "n": 5, "len": 1.3 }; empty: none)';
      sync = () => { const v = makerValue(key); t.value = v == null ? '' : JSON.stringify(v); t.classList.remove('bad'); };
      t.onchange = () => { const x = t.value.trim(); if (!x) { makerSet(key, undefined); return; } try { makerSet(key, JSON.parse(x.replace(/([{,]\s*)([A-Za-z_]\w*)\s*:/g, '$1"$2":'))); t.classList.remove('bad'); } catch (e) { t.classList.add('bad'); } };
      row.append(lab, t);
    }
    sync(); MK.rows.push({ sync }); sec.append(row);
  }
}

// ---- the leaf pictures, shown in colour (a picture holds light, yellowness and a third-colour mask: here given plain greens) ----
const VIEW = { a: [0.07, 0.2, 0.05], b: [0.36, 0.5, 0.12], c: [0.5, 0.36, 0.2] };
function tinted(level, x0, y0, w, h, out, bg) {          // one cell of one mip level -> RGBA bytes over a background colour (or clear)
  const d = level.data, enc = (v) => Math.round(255 * Math.pow(Math.max(0, Math.min(1, v)), 1 / 2.2));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const o = ((y0 + y) * level.width + x0 + x) * 4, r = d[o] / 255, g = d[o + 1] / 255, b = d[o + 2] / 255, a = d[o + 3] / 255, lum = r * 1.55 + 0.14, p = (y * w + x) * 4;
    const solid = a > 0.45 ? 1 : 0;
    for (let c = 0; c < 3; c++) { const leaf = (VIEW.a[c] + (VIEW.b[c] - VIEW.a[c]) * g) * lum, v = leaf + (VIEW.c[c] * (r * 1.4 + 0.2) - leaf) * b; out[p + c] = bg ? (solid ? enc(v) : bg[c]) : enc(v); }
    out[p + 3] = bg ? 255 : solid ? 255 : 0;
  }
}
function cellCanvas(name, level = 0, bg = null, px = null) {
  const c = flora.atlasCells.find((q) => q.name === name), lv = flora.chainOf(c.page)[level], x = c.x >> level, y = c.y >> level, w = Math.max(1, c.w >> level), h = Math.max(1, c.h >> level);
  const cv = el('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d'), img = g.createImageData(w, h); tinted(lv, x, y, w, h, img.data, bg); g.putImageData(img, 0, 0);
  if (!px) return cv;
  const big = el('canvas'); big.width = px; big.height = Math.round(px * h / w); const bgx = big.getContext('2d'); bgx.imageSmoothingEnabled = false; bgx.drawImage(cv, 0, 0, big.width, big.height); return big;
}
function mipStrip(name) {          // the picture at full size and at 1/4, 1/16, 1/64 of it, against sky and against dark, with the share that stays solid
  const c = flora.atlasCells.find((q) => q.name === name), S0 = 150, H0 = Math.round(S0 * c.h / c.w), cv = el('canvas'); cv.width = 4 * (S0 + 6) + 6; cv.height = 2 * (H0 + 6) + 28; cv.className = 'fl-mips';
  const g = cv.getContext('2d'); g.fillStyle = '#111a12'; g.fillRect(0, 0, cv.width, cv.height); g.font = '11px system-ui, sans-serif'; g.imageSmoothingEnabled = false;
  [0, 2, 4, 6].forEach((lv, i) => {
    const ch = flora.chainOf(c.page), L = Math.min(lv, ch.length - 1), cov = coverage(ch[L], c, 0.45, L);
    [[183, 205, 228], [26, 34, 28]].forEach((bg, j) => g.drawImage(cellCanvas(name, L, bg), 6 + i * (S0 + 6), 6 + j * (H0 + 6), S0, H0));
    g.fillStyle = '#cdeb9a'; g.fillText((lv ? '1/' + (1 << lv) + ' size: ' : 'full size: ') + Math.round(cov * 100) + '% solid', 8 + i * (S0 + 6), cv.height - 9);
  });
  return cv;
}
function picturesWindow(body) {
  if (built.cells) return;
  body.textContent = ''; built.cells = true;
  const m = flora.memory(), note = el('div', 'cw-note', `Every picture is painted by code when the page loads (${Math.round(flora.times.paint + flora.times.mips + flora.times.bark)} ms). ${m.size2 ? `Two atlas pages, ${m.size[0]} × ${m.size[1]} and ${m.size2[0]} × ${m.size2[1]}, hold them all` : `One atlas of ${m.size[0]} × ${m.size[1]} holds them all`}; it stores light and shade, and each plant brings its own colours. Tap one to see it shrink: the small copies keep the same share solid, so thin needles and blades do not vanish far away.`);
  const grid = el('div', 'fl-cells'), strip = el('div', 'cw-sec'), what = el('div', 'cw-note');
  const pick = (name, btn) => { for (const b of grid.children) b.classList.remove('on'); btn.classList.add('on'); strip.textContent = ''; what.textContent = CELLS[name].what; strip.append(what, mipStrip(name)); };
  for (const c of flora.atlasCells) { const b = el('button', 'fl-cell'); b.title = CELLS[c.name].what; b.append(cellCanvas(c.name, 2, [183, 205, 228]), el('span', null, c.name)); b.onclick = () => pick(c.name, b); grid.append(b); }
  const sec = el('div', 'cw-sec'); sec.append(note, grid);
  body.append(sec, strip);
  const bsec = el('div', 'cw-sec'); bsec.append(el('div', 'cw-h', 'Bark'), el('div', 'cw-note', BARKS.map((b) => BARK_WHAT[b]).join(' · ')), barkCanvas(512)); body.append(bsec);
}
function barkCanvas(px) {
  const lv = flora.barkChain[1], cv = el('canvas'); cv.width = lv.width; cv.height = lv.height / 2; cv.className = 'fl-mips';
  const g = cv.getContext('2d'), img = g.createImageData(cv.width, cv.height), d = lv.data, enc = (v) => Math.round(255 * Math.pow(Math.max(0, Math.min(1, v)), 1 / 2.2));
  const A = [0.12, 0.08, 0.05], B = [0.55, 0.42, 0.28];
  for (let i = 0; i < cv.width * cv.height; i++) { const r = d[i * 4] / 255, gr = d[i * 4 + 1] / 255; for (let c = 0; c < 3; c++) img.data[i * 4 + c] = enc((B[c] + (A[c] - B[c]) * gr) * (r * 1.25 + 0.22)); img.data[i * 4 + 3] = 255; }
  g.putImageData(img, 0, 0); void px; return cv;
}
// the whole atlas as a page (?page=atlas): every cell on a checked ground, its name, then the bark
function atlasPage() {
  const cv = document.getElementById('sheet'); cv.hidden = false; canvas.hidden = true; document.body.classList.add('studio'); for (const e of [document.documentElement, document.body]) { e.style.overflow = 'auto'; e.style.height = 'auto'; }
  const L = flora.layout, L2 = L.next, k = Math.min(1, (innerWidth - 16) / L.width), W = Math.round(L.width * k), H1 = Math.round(L.height * k), H = H1 + (L2 ? 24 + Math.round(L2.height * k) : 0), barkH = 260;          // (the second page under the first: FLORA GROUND)
  cv.style.position = 'static'; cv.style.width = W + 'px'; cv.style.height = (H + barkH + 150) + 'px'; cv.width = W; cv.height = H + barkH + 150;
  const g = cv.getContext('2d'); g.fillStyle = '#20281f'; g.fillRect(0, 0, cv.width, cv.height);
  const top2 = H1 + 24, chk = (y0, w, h) => { for (let y = 0; y < h; y += 16) for (let x = 0; x < w; x += 16) { g.fillStyle = ((x + y) / 16) % 2 ? '#8fa9c2' : '#a9bfd4'; g.fillRect(x, y0 + y, Math.min(16, w - x), Math.min(16, h - y)); } };
  chk(0, W, H1); if (L2) chk(top2, Math.round(L2.width * k), Math.round(L2.height * k));
  const lv = k <= 0.5 ? 1 : 0;
  g.font = '12px system-ui, sans-serif';
  for (const c of flora.atlasCells) { const y0 = c.page ? top2 : 0; g.drawImage(cellCanvas(c.name, lv), c.x * k, y0 + c.y * k, c.w * k, c.h * k); g.fillStyle = 'rgba(15,21,16,.75)'; g.fillRect(c.x * k + 2, y0 + c.y * k + 2, g.measureText(c.name).width + 8, 16); g.fillStyle = '#cdeb9a'; g.fillText(c.name, c.x * k + 6, y0 + c.y * k + 14); }
  if (L2) { g.fillStyle = '#cdeb9a'; g.font = '14px system-ui, sans-serif'; g.fillText(`Second page, ${L2.width} × ${L2.height}:`, 8, H1 + 17); g.font = '12px system-ui, sans-serif'; }
  g.drawImage(barkCanvas(), 0, H + 8, W, barkH);
  BARKS.forEach((b, i) => { g.fillStyle = 'rgba(15,21,16,.75)'; g.fillRect(i * W / 8 + 2, H + 10, g.measureText(b).width + 8, 16); g.fillStyle = '#cdeb9a'; g.fillText(b, i * W / 8 + 6, H + 22); });
  const m = flora.memory();
  g.fillStyle = '#cdeb9a'; g.font = '14px system-ui, sans-serif';
  g.fillText(`Leaf atlas ${L.width} × ${L.height}${L2 ? ' and a second page ' + L2.width + ' × ' + L2.height : ''} (${(m.atlas / 1048576).toFixed(1)} MB with its small copies), bark ${BARK.w} × ${BARK.h} (${(m.bark / 1048576).toFixed(1)} MB). Painted in ${Math.round(flora.times.paint)} ms, small copies in ${Math.round(flora.times.mips)} ms, bark ${Math.round(flora.times.bark)} ms. Style: ${S.style}.`, 8, H + barkH + 34);
  const names = (Q.get('cells') || 'cycad,fern,tuftTall,ponderosa').split(',').filter((n) => CELLS[n]);
  g.fillText('Shrunk to 1/4, 1/16 and 1/64 size, against sky and dark: ' + names.join(', ') + ' (open Pictures in the lab for any other).', 8, H + barkH + 58);
  window.__flora = { ready: true, layout: L, memory: m, times: flora.times, coverage: Object.fromEntries(flora.atlasCells.map((c) => [c.name, [0, 2, 4, 6].map((l) => +coverage(flora.chainOf(c.page)[l], c, 0.45, l).toFixed(3))])) };
  const more = el('div'); more.style.cssText = 'display:flex;flex-wrap:wrap;gap:8px;padding:8px;background:#20281f'; for (const n of names) { const s = mipStrip(n); s.style.width = 'auto'; s.style.maxWidth = '100%'; more.append(s); } document.body.append(more);
}

// ---- numbers ----
let frameMs = 0, calls = 0, tris = 0;
function refreshNumbers() {
  if (!built.numbers || !info) return;
  const m = flora.memory();
  built.numbers.innerHTML = `<b>${RECIPE[S.plant] ? RECIPE[S.plant].label : S.plant}</b><br>${info.triangles.toLocaleString()} triangles, ${info.vertices.toLocaleString()} corners<br>drawn: ${tris.toLocaleString()} triangles in ${calls} draw calls<br>frame: ${frameMs.toFixed(1)} ms<br>textures: ${(m.total / 1048576).toFixed(1)} MB (leaf atlas ${m.size[0]} × ${m.size[1]}${m.size2 ? ' + ' + m.size2[0] + ' × ' + m.size2[1] : ''}, bark 1024 × 1024)`;
}
const status = document.getElementById('status');

// ---- go ----
makeFlora();
if (Q.get('page') === 'atlas') { atlasPage(); document.getElementById('loading').remove(); }
else {
  growNow(); syncTop(); frame();
  if (Q.get('fill')) { setFill(Q.get('fill')); if ((Q.get('cam') || '').includes(',')) { const c = Q.get('cam').split(',').map(Number); cam.pos.set(c[0], c[1], c[2]); cam.pitch = c[3] || 0; cam.yaw = c[4] || 0; } else if (Q.get('fill') === 'forest') { cam.pos.set(0, 42, 96); cam.pitch = -0.32; cam.yaw = 0; } else if (Q.get('fill') === 'map') { if (Q.get('cam') === 'near') { cam.pos.set(0, 70, 190); cam.pitch = -0.3; } else { cam.pos.set(0, 480, 1560); cam.pitch = -0.3; } cam.yaw = 0; } else if (Q.get('cam') === 'low') { cam.pos.set(1.2, 0.62, 6.2); cam.pitch = -0.05; cam.yaw = 0.12; } else { cam.pos.set(0, 5.5, 17); cam.pitch = -0.26; cam.yaw = 0; } }
  const sheet = [], group = [];
  // ?compare=url : another model (a .glb) stood beside the plant at the same height, under the same sun, for a side-by-side
  let other = null;
  if (Q.get('compare')) {
    const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js'), g = await new GLTFLoader().loadAsync(Q.get('compare')), o = g.scene, box = new THREE.Box3().setFromObject(o), sz = box.getSize(new THREE.Vector3()), k = info.height / sz.y;
    o.scale.setScalar(k); o.position.set(-(box.min.x + box.max.x) / 2 * k + info.radius * 1.25, -box.min.y * k, -(box.min.z + box.max.z) / 2 * k); plant.position.x = -info.radius * 1.05;
    const sun = new THREE.DirectionalLight(0xfff2dc, 2.6); sun.position.copy(flora.uniforms.uSunDir.value).multiplyScalar(10); scene.add(o, sun, new THREE.HemisphereLight(0x8ea4c4, 0x4a4430, 1.5)); other = o;
  }
  if (groupIds) {          // several plants standing in a row in one scene (for a family picture)
    scene.remove(plant); let x = 0; const gap = +(Q.get('gap') || 0.35);
    for (const item of groupIds) { const [id, gr] = item.split('@'), m = flora.plant(id, { seed: S.seed, growth: gr ? +gr : 1, quality: S.quality }), P = m.userData.plant; x += P.radius * (group.length ? 1 : 0); m.position.set(x, 0, (group.length % 2 ? -1 : 1) * P.radius * 0.25); x += P.radius + gap; scene.add(m); group.push(m); }
    for (const m of group) m.position.x -= x / 2;
    group.width = x; group.height = Math.max(...group.map((m) => m.userData.plant.height));
  }
  if (sheetIds) { scene.remove(plant); for (const item of sheetIds) { const [id, gr] = item.split('@'), o = { seed: S.seed, growth: gr ? +gr : S.growth, bloom: S.bloom, vary: S.vary }; if (S.budget > 0) o.triangles = S.budget; else o.quality = S.quality; const m = flora.plant(withFlower(recipeById(id)), o); scene.add(m); sheet.push(m); } }
  // (a first visit on a wide screen starts with the plant list and the growth window open; after the menus have placed themselves)
  if (menus && innerWidth >= 900 && !sessionStorage.getItem('floralab.windows.v1')) requestAnimationFrame(() => requestAnimationFrame(() => { menus.open('plants', true); menus.open('grow', true); }));
  const clock = new THREE.Clock(); let last = performance.now(), shown = 0;
  const cam2 = new THREE.PerspectiveCamera(30, 1, 0.05, 2000);
  function resize() { const w = innerWidth, h = innerHeight; if (canvas.width !== Math.round(w * renderer.getPixelRatio()) || canvas.height !== Math.round(h * renderer.getPixelRatio())) renderer.setSize(w, h, false); }
  function tick() {
    const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000); last = now;
    resize();
    if (CAM) CAM.update(dt);
    { const tNow = Q.get('t') != null ? +Q.get('t') : clock.getElapsedTime(); moveVisitor(tNow, dt); flora.update(tNow); }
    if (!studio) placeCamera();
    for (const st of stands) { st.on = !!S.lod; st.tint = !!S.lodTint; st.update(camera, S.lodScale); }
    if (solo) { solo.tint = !!S.lodTint; solo.update(camera, 1); }
    groundMat.uniforms.canopyFar.value = (S.lod ? (fill && FILLS[fill].far ? FILLS[fill].far[1] : 420) * S.lodScale : 1e9);
    const w = innerWidth, h = innerHeight, t0 = performance.now();
    if (other) {
      const fov = 30, d = info.radius * 4.3 / Math.tan(fov * Math.PI / 360) / (w / h) * +(Q.get('back') || 1), turn = +(Q.get('turn') || 0.5);
      camera.fov = fov; camera.aspect = w / h; camera.updateProjectionMatrix(); camera.position.set(Math.sin(turn) * d, info.height * 0.5 + d * +(Q.get('lift') || 0.2), Math.cos(turn) * d); camera.lookAt(0, info.height * 0.45, 0);
      renderer.setViewport(0, 0, w, h); renderer.render(scene, camera);
    } else if (groupIds) {
      const fov = 30, d = Math.max(group.width * 0.5 / Math.tan(fov * Math.PI / 360) / (w / h), group.height * 0.62 / Math.tan(fov * Math.PI / 360)) * +(Q.get('back') || 1.05), turn = +(Q.get('turn') || 0.25);
      camera.fov = fov; camera.aspect = w / h; camera.updateProjectionMatrix(); camera.position.set(Math.sin(turn) * d, group.height * 0.42 + d * 0.13, Math.cos(turn) * d); camera.lookAt(0, group.height * 0.4, 0);
      renderer.setViewport(0, 0, w, h); renderer.render(scene, camera);
    } else if (sheetIds) {        // several plants, one to a square (for looking over a whole family at once)
      renderer.setScissorTest(true);
      const cols = +(Q.get('cols') || Math.ceil(Math.sqrt(sheetIds.length * w / h))), rows = Math.ceil(sheetIds.length / cols), cw = w / cols, ch = h / rows, near = Q.get('v') === 'b';
      sheet.forEach((m, i) => {
        for (const q of sheet) q.visible = q === m;
        const P = m.userData.plant, H = P.height, R = P.radius, size = Math.max(H, R * 1.9), fov = 36, dist = near ? 0.62 : 1.2, look = near ? 0.66 : 0.47, turn = near ? -2.2 : 0.5, lift = near ? 0.42 : 0.2;
        camera.fov = fov; camera.aspect = cw / ch; camera.updateProjectionMatrix();
        const d = size * dist / Math.tan(fov * Math.PI / 360) * 0.5 * Math.max(1, ch / cw * 0.9) + R * 0.6; camera.position.set(Math.sin(turn) * d, H * look + d * lift, Math.cos(turn) * d); camera.lookAt(0, H * look, 0);
        const x0 = (i % cols) * cw, y0 = h - (Math.floor(i / cols) + 1) * ch;
        renderer.setViewport(x0, y0, cw, ch); renderer.setScissor(x0, y0, cw, ch); renderer.render(scene, camera);
      });
      renderer.setScissorTest(false);
    } else if (studio) {   // the plant alone, from two cameras side by side: the whole of it, and nearer from another side and higher
      renderer.setScissorTest(true); renderer.autoClear = true;
      const H = info.height, R = info.radius, size = Math.max(H, R * 1.9);
      const view = (c, x0, turn, lift, dist, look, fov) => {
        const vw = ONE ? w : w / 2; c.fov = fov; c.aspect = vw / h; c.updateProjectionMatrix();
        const d = size * dist / Math.tan(fov * Math.PI / 360) * 0.5 + R * 0.6, cx = info.cx || 0, cz = info.cz || 0; c.position.set(cx + Math.sin(turn) * d, H * look + d * lift, cz + Math.cos(turn) * d); c.lookAt(cx, H * look, cz);          // (about the middle of a vine and what it grows on: FLORA VINES)
        renderer.setViewport(x0, 0, vw, h); renderer.setScissor(x0, 0, vw, h); renderer.render(scene, c);
      };
      if (ONE && EYE) { camera.fov = +(Q.get('fov') || 50); camera.aspect = w / h; camera.updateProjectionMatrix(); camera.position.set(...EYE[0]); camera.lookAt(...EYE[1]); renderer.setViewport(0, 0, w, h); renderer.setScissor(0, 0, w, h); renderer.render(scene, camera); }          // (?eye=x,y,z&at=x,y,z: one view from exactly there, in metres, for the rigs: from below a cap, FLORA FANTASY 2)
      else if (ONE) { if (Q.get('v') === 'b') view(cam2, 0, -2.2, 0.42, 0.62, 0.66, 36); else view(camera, 0, +(Q.get('turn') || 0.5), +(Q.get('lift') || 0.2), +(Q.get('dist') || 1.25), +(Q.get('look') || 0.47), 36); }
      else { view(camera, 0, 0.5, 0.2, 1.25, 0.47, 36); view(cam2, w / 2, -2.2, 0.42, 0.62, 0.66, 36); }
      renderer.setScissorTest(false);
    } else {
      camera.aspect = w / h; camera.updateProjectionMatrix(); placeCamera();
      renderer.setViewport(0, 0, w, h); renderer.render(scene, camera);
    }
    frameMs += (performance.now() - t0 - frameMs) * 0.1; calls = renderer.info.render.calls; tris = renderer.info.render.triangles;
    if (now - shown > 500 && !studio) { shown = now; status.textContent = `${tris.toLocaleString()} triangles · ${calls} draw calls · ${(1000 / Math.max(1, (now - tick.prev) || 16)).toFixed(0)} fps`; if (menus && menus.isOpen('numbers')) refreshNumbers(); if (menus && menus.isOpen('distance') && built.distNote) built.distNote.textContent = distText(); }
    if (tick.prev) tick.every = (tick.every || 16.7) + (now - tick.prev - (tick.every || 16.7)) * 0.1;
    tick.prev = now; tick.frames = (tick.frames || 0) + 1;
    if (tick.frames === 3) { const l = document.getElementById('loading'); if (l) l.remove(); window.__flora.ready = true; }
    requestAnimationFrame(tick);
  }
  // for the rigs: set anything, read the numbers
  // (for the rigs) the true cost of a frame: draw it and wait for the graphics card to finish, many times; the middle one
  // counts. `resort`: sort every stand by distance each frame, as when the viewer is moving.
  const measure = (n = 40, resort = true) => {
    const gl = renderer.getContext(), px = new Uint8Array(4), ts = []; placeCamera(); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setViewport(0, 0, innerWidth, innerHeight);
    for (let i = 0; i < n + 3; i++) {
      const t0 = performance.now();
      for (const st of stands) { if (resort) st._at = null; st.on = !!S.lod; st.update(camera, S.lodScale); }
      renderer.render(scene, camera); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      if (i >= 3) ts.push(performance.now() - t0);
    }
    ts.sort((p, q) => p - q);
    return { median: +ts[n >> 1].toFixed(2), best: +ts[0].toFixed(2), worst: +ts[n - 1].toFixed(2), triangles: renderer.info.render.triangles, calls: renderer.info.render.calls };
  };
  window.__flora = { ready: false, S, setFill, measure, lod: () => stands.reduce((a, st) => ({ whole: a.whole + st.stats.whole, simple: a.simple + st.stats.simple, standIn: a.standIn + st.stats.standIn, gone: a.gone + st.stats.gone, triangles: a.triangles + st.stats.triangles }), { whole: 0, simple: 0, standIn: 0, gone: 0, triangles: 0 }), impBytes: () => stands.reduce((n, st) => n + st.imposter.bytes, 0), fps: () => ({ ms: frameMs, every: tick.every || 0 }), CAM, set(k, v) { S[k] = v; changed(k); if (k === 'plant') frame(); }, info: () => ({ ...info, calls, tris, frameMs, memory: flora.memory(), times: flora.times }), frame, cam, flora, scene, renderer, camera, THREE };
  requestAnimationFrame(tick);
}
