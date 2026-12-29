// THE GRAPHICS CARD'S PROGRAMS BEGUN BEFORE ANYTHING IS THERE TO ASK FOR THEM. Which ones a page will want is only known once its things stand, and by then the card has everything else to do as well;
// but they are the same as last time. So their texts are kept (shared/kept.js), and on the next visit each is made while the card is still idle. Whoever then asks for a program of the very same text (three.js does, in
// its own time and its own way) is given the one that is there, or that is being made; any other text is made as ever. Nothing hangs on a sign or a number: only the same text will do.
//   const L = makeLinks(gl)                     from now on this drawing context's programs go by here
//   L.ahead(list, turn, few) -> promise         these made now, `few` (6) of them at a time, `turn` between: { v, f, b } each
//   L.same                                      so far everything asked for was there, and nothing over: the list is as it was
//   L.stop() -> [{ v, f, b }]                   what has been asked for since (each as often as it was); no more is noted down, and what was made ahead and nobody asked for is let go
//   pack(list), unpack(it), markOf(it)          a list with each text in it once, to be kept; a list again; a promise of what tells it from another (long texts: `turn` between)
//   L.stats                                     { ahead, taken, made }
// No three.js here.
const keyOf = (q) => q.v + '\u0000' + q.f + '\u0000' + JSON.stringify(q.b);
// (a list as it is kept: each text once; and what tells two lists apart)
export function pack(list) { const at = new Map(), nr = (t) => { if (!at.has(t)) at.set(t, at.size); return at.get(t); }, ones = list.map((q) => [nr(q.v), nr(q.f), q.b]); return { texts: [...at.keys()], ones }; }
export const unpack = ({ texts, ones }) => ones.map(([v, f, b]) => ({ v: texts[v], f: texts[f], b }));
export async function markOf({ texts, ones }, turn = null) { let h = 0, n = 0; for (const t of [...texts, JSON.stringify(ones)]) { for (let i = 0; i < t.length; i++) h = (Math.imul(h, 31) + t.charCodeAt(i)) | 0; if (turn && (n += t.length) > 4e5) { n = 0; await turn(); } } return texts.length + ':' + ones.length + ':' + h; }
export function makeLinks(gl) {
  const real = {}, mine = new WeakMap(), texts = new WeakMap(), kinds = new WeakMap(), late = new WeakSet(), gone = new WeakSet(), spare = new Map(), stats = { ahead: 0, taken: 0, made: 0 }; let noted = [], on = true;
  const wrap = (k, fn) => { if (typeof gl[k] !== 'function') return; real[k] = gl[k].bind(gl); gl[k] = fn; };
  // (a shader is not worked on till it is known whether its program is there already: at the link, a moment later. Asked about before that, it is worked on after all)
  const ready = (s) => { if (s && late.has(s)) { late.delete(s); real.shaderSource(s, texts.get(s) ?? ''); real.compileShader(s); } return s; };
  // (what stands for a program till its link; anything done to it that is not foreseen here makes it an ordinary one)
  function settle(P) { if (P.p) return P.p; P.p = real.createProgram(); for (const s of P.s) real.attachShader(P.p, ready(s)); for (const [i, n] of P.b) real.bindAttribLocation(P.p, i, n); return P.p; }
  const of = (p) => { const P = p && mine.get(p); return P ? settle(P) : p; };
  wrap('createProgram', () => { const t = {}; mine.set(t, { p: null, s: [], b: [] }); return t; });
  wrap('createShader', (kind) => { const s = real.createShader(kind); if (s) kinds.set(s, kind); return s; });
  wrap('shaderSource', (s, t) => { texts.set(s, t); late.delete(s); });
  wrap('compileShader', (s) => { late.add(s); });
  for (const k of ['getShaderInfoLog', 'getShaderParameter', 'getShaderSource', 'getTranslatedShaderSource']) wrap(k, (s, ...a) => real[k](ready(s), ...a));
  wrap('attachShader', (p, s) => { const P = mine.get(p); if (P && !P.p) P.s.push(s); else real.attachShader(of(p), ready(s)); });
  wrap('bindAttribLocation', (p, i, n) => { const P = mine.get(p); if (P && !P.p) P.b.push([i, n]); else real.bindAttribLocation(of(p), i, n); });
  wrap('linkProgram', (p) => {
    const P = mine.get(p), text = (k) => texts.get(P.s.find((s) => kinds.get(s) === k)); if (P && !P.p && P.s.length === 2 && on && text(gl.VERTEX_SHADER) && text(gl.FRAGMENT_SHADER)) {
      const q = { v: text(gl.VERTEX_SHADER), f: text(gl.FRAGMENT_SHADER), b: P.b }, had = spare.get(keyOf(q)); noted.push(q);
      if (had?.length) { P.p = had.shift(); stats.taken++; return; } stats.made++;
    } real.linkProgram(of(p));
  });
  // (which are gone is known here: isProgram, asked of the card, waits for all it was given before)
  wrap('deleteProgram', (p) => { const q = of(p); if (q) gone.add(q); real.deleteProgram(q); });
  for (const k of ['useProgram', 'detachShader', 'getAttachedShaders', 'getProgramParameter', 'getProgramInfoLog', 'getActiveUniform', 'getActiveAttrib', 'getUniformLocation', 'getAttribLocation', 'getUniform', 'validateProgram', 'transformFeedbackVaryings', 'getTransformFeedbackVarying',
    'getFragDataLocation', 'getUniformIndices', 'getActiveUniforms', 'getUniformBlockIndex', 'getActiveUniformBlockParameter', 'getActiveUniformBlockName', 'uniformBlockBinding']) wrap(k, (p, ...a) => real[k](of(p), ...a));
  wrap('isProgram', (p) => real.isProgram(mine.has(p) ? mine.get(p).p : p));
  // (what belongs to the old context is worth nothing in the new one)
  gl.canvas?.addEventListener?.('webglcontextlost', () => { spare.clear(); on = false; });
  real.deleteShader = gl.deleteShader.bind(gl);
  return {
    stats, get same() { return stats.ahead > 0 && stats.made === 0 && stats.taken === stats.ahead; },
    async ahead(list, turn, few = 6) {
      const ext = gl.getExtension('KHR_parallel_shader_compile'), lot = []; if (!ext) return;          // (without it nobody can tell when one is done without waiting for it)
      // (no more than `few` with the card at a time: whatever the page asks of it meanwhile waits for all it has been given. What each holds is not asked here:
      // the page would stand still for that till the card is through with all it has, gpuwait.js known() asks it in its time)
      const done = async () => { gl.flush(); for (const t0 = performance.now(); on && performance.now() - t0 < 5000 && lot.some((p) => !gone.has(p) && !real.getProgramParameter(p, ext.COMPLETION_STATUS_KHR));) await turn(); lot.length = 0; };
      for (let i = 0; i < list.length && on; i++) {
        const q = list[i], [v, f] = [[gl.VERTEX_SHADER, q.v], [gl.FRAGMENT_SHADER, q.f]].map(([k, t]) => { const s = real.createShader(k); real.shaderSource(s, t); real.compileShader(s); return s; }), p = real.createProgram();
        real.attachShader(p, v); real.attachShader(p, f); for (const [at, n] of q.b) real.bindAttribLocation(p, at, n); real.linkProgram(p); real.deleteShader(v); real.deleteShader(f); const k = keyOf(q); if (!spare.has(k)) spare.set(k, []); spare.get(k).push(p); lot.push(p); stats.ahead++; if (lot.length >= few) await done();
      }
      if (on && lot.length) await done();
    },
    stop() { const L = noted; noted = []; on = false; for (const S of spare.values()) for (const p of S) { gone.add(p); real.deleteProgram(p); } spare.clear(); return L; },
  };
}
