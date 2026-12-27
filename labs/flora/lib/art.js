// THE LIBRARY'S PICTURES WITH THEIR SMALLER COPIES, plain pixels, no three.js: what Flora (flora.js) wears, made in one place so that a worker can
// make them while a page shows something else (labs/dino/aheadworker.js) and hand them in as `art`.
//   atlasArt(style, layout) -> { cells, chain, ms: [painting, copies] }     one page of leaf pictures (cells.js packCells)
//   barkArt(style, how) -> chain                    the bark strips; how: paint.js paintBark's own
//   chain: [{ data, width, height }, ...], each half the one before
import { paintAtlas, paintBark } from './paint.js?v=50';
import { mipChain } from './mips.js?v=46';
export function atlasArt(style, layout) { const t0 = performance.now(), a = paintAtlas(style, layout), t1 = performance.now(), chain = mipChain(a.rgba, a.width, a.height, a.cells, { cutoff: 0.45 }); return { cells: a.cells, chain, ms: [t1 - t0, performance.now() - t1] }; }
export function barkArt(style, how) { const b = paintBark(style, how); return mipChain(b.rgba, b.width, b.height, [], { keep: false, plain: true }); }
// (is this the page of pictures that layout asks for?)
export const suits = (art, layout) => !!art && art.chain[0].width === layout.width && art.chain[0].height === layout.height && art.cells.length === layout.names.length && art.cells.every((c, i) => { const p = layout.px[layout.names[i]]; return c.name === layout.names[i] && c.x === p.x && c.y === p.y && c.w === p.w && c.h === p.h; });
