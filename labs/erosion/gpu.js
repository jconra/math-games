// THE EROSION LAB'S GRAPHICS-CARD HELPER: plain WebGL2, no library. Every heavy step of the lab is a "pass": one
// full-screen triangle drawn into one or more float textures, each pixel worked out from the textures read (ping-pong:
// a pass never writes a texture it reads). The raindrops also splat points, added up by blending.
//   const G = makeGPU(gl)
//   G.tex(w, h, 'rgba32f' | 'rg32f' | 'r32f' | 'rgba16f' | 'rgba8', { linear, data })   a texture { t, w, h, fmt }
//   G.prog(fragmentSource, vertexSource?)                                                  a program
//   G.run(prog, [targets], { uniforms }, { blend, points, count, clear })                 one pass
//   G.read(tex) -> Float32Array | Uint8Array                                               its pixels back (slow: tests, lakes)
//   G.upload(tex, data), G.free(tex), G.copy(src, dst), G.finish()
export const HEADER = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
`;
const FULL_VS = `#version 300 es
void main() { vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2)); gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }`;

export function makeGPU(gl) {
  const ext = {
    cbf: gl.getExtension('EXT_color_buffer_float'),
    fblend: gl.getExtension('EXT_float_blend'),
    flin: gl.getExtension('OES_texture_float_linear'),
  };
  if (!ext.cbf) throw new Error('This browser cannot draw into float textures (EXT_color_buffer_float), which the Erosion Lab needs.');
  const vao = gl.createVertexArray();
  const F = {
    rgba32f: [gl.RGBA32F, gl.RGBA, gl.FLOAT, 4], rg32f: [gl.RG32F, gl.RG, gl.FLOAT, 2], r32f: [gl.R32F, gl.RED, gl.FLOAT, 1],
    rgba16f: [gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, 4], rgba8: [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, 4],
  };
  let bytes = 0;
  function tex(w, h, fmt = 'rgba32f', { linear = false, data = null, wrap = false } = {}) {
    const [ifmt, f, type] = F[fmt], t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texStorage2D(gl.TEXTURE_2D, 1, ifmt, w, h);
    const filt = linear && (fmt === 'rgba8' || fmt === 'rgba16f' || ext.flin) ? gl.LINEAR : gl.NEAREST;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filt); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filt);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap ? gl.REPEAT : gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    if (data) { gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, f, type, data); }
    bytes += w * h * F[fmt][3] * (type === gl.FLOAT ? 4 : type === gl.HALF_FLOAT ? 2 : 1);
    return { t, w, h, fmt, fb: null };
  }
  function upload(T, data) {
    const [, f, type] = F[T.fmt];
    gl.bindTexture(gl.TEXTURE_2D, T.t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, T.w, T.h, f, type, data);
  }
  function free(T) {
    if (!T || !T.t) return;
    const [, , type, ch] = F[T.fmt];
    bytes -= T.w * T.h * ch * (type === gl.FLOAT ? 4 : type === gl.HALF_FLOAT ? 2 : 1);
    if (T.fb) gl.deleteFramebuffer(T.fb);
    gl.deleteTexture(T.t); T.t = null; T.fb = null;
  }
  const multi = new Map();       // framebuffers for passes writing several textures at once
  function fbo(targets) {
    if (targets.length === 1) {
      const T = targets[0];
      if (!T.fb) { T.fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, T.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, T.t, 0); }
      else gl.bindFramebuffer(gl.FRAMEBUFFER, T.fb);
      gl.drawBuffers([gl.COLOR_ATTACHMENT0]);
      return;
    }
    const key = targets.map((T) => T.id || (T.id = Math.random().toString(36).slice(2))).join('|');
    let fb = multi.get(key);
    if (!fb || targets.some((T) => !T.t)) {
      fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      targets.forEach((T, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, T.t, 0));
      multi.set(key, fb);
    } else gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.drawBuffers(targets.map((_, i) => gl.COLOR_ATTACHMENT0 + i));
  }
  function forget(targets) { const key = targets.map((T) => T.id).join('|'); const fb = multi.get(key); if (fb) { gl.deleteFramebuffer(fb); multi.delete(key); } }
  function shader(type, src) {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(s), lines = src.split('\n');
      const m = /ERROR: \d+:(\d+)/.exec(log || ''), at = m ? +m[1] : 0;
      throw new Error('Shader did not compile: ' + log + (at ? '\n' + lines.slice(Math.max(0, at - 3), at + 2).map((l, i) => (at - 2 + i) + ': ' + l).join('\n') : ''));
    }
    return s;
  }
  function prog(fs, vs = FULL_VS) {
    const p = gl.createProgram();
    gl.attachShader(p, shader(gl.VERTEX_SHADER, vs)); gl.attachShader(p, shader(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('Program did not link: ' + gl.getProgramInfoLog(p));
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i), name = a.name.replace(/\[0\]$/, ''); u[name] = { loc: gl.getUniformLocation(p, a.name), type: a.type, size: a.size }; }
    return { p, u };
  }
  const SAMPLERS = new Set([gl.SAMPLER_2D, gl.INT_SAMPLER_2D, gl.UNSIGNED_INT_SAMPLER_2D]);
  function uniforms(P, U) {
    let unit = 0;
    for (const name in U) {
      const d = P.u[name]; if (!d) continue;
      const v = U[name];
      if (SAMPLERS.has(d.type)) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, v.t); gl.uniform1i(d.loc, unit); unit++; continue; }
      switch (d.type) {
        case gl.FLOAT: d.size > 1 ? gl.uniform1fv(d.loc, v) : gl.uniform1f(d.loc, v); break;
        case gl.FLOAT_VEC2: gl.uniform2fv(d.loc, v); break;
        case gl.FLOAT_VEC3: gl.uniform3fv(d.loc, v); break;
        case gl.FLOAT_VEC4: gl.uniform4fv(d.loc, v); break;
        case gl.INT: case gl.BOOL: d.size > 1 ? gl.uniform1iv(d.loc, v) : gl.uniform1i(d.loc, v | 0); break;
        case gl.UNSIGNED_INT: gl.uniform1ui(d.loc, v >>> 0); break;
        case gl.INT_VEC2: gl.uniform2iv(d.loc, v); break;
        case gl.FLOAT_MAT4: gl.uniformMatrix4fv(d.loc, false, v); break;
        default: throw new Error('uniform type not handled: ' + name);
      }
    }
  }
  // one pass: targets drawn into (all the same size), uniforms by name (textures by their {t} object)
  function run(P, targets, U = {}, o = {}) {
    fbo(targets);
    gl.viewport(0, 0, targets[0].w, targets[0].h);
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.SCISSOR_TEST);
    if (o.clear) { gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); }
    if (o.blend) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.blendEquation(gl.FUNC_ADD); } else gl.disable(gl.BLEND);
    gl.useProgram(P.p); uniforms(P, U);
    gl.bindVertexArray(vao);
    if (o.points) gl.drawArrays(gl.POINTS, 0, o.count);
    else gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (o.blend) gl.disable(gl.BLEND);
  }
  function clear(T) { fbo([T]); gl.viewport(0, 0, T.w, T.h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); }
  function read(T, x = 0, y = 0, w = T.w, h = T.h) {
    fbo([T]);
    const [, f, type, ch] = F[T.fmt];
    if (type === gl.UNSIGNED_BYTE) { const out = new Uint8Array(w * h * 4); gl.readPixels(x, y, w, h, gl.RGBA, gl.UNSIGNED_BYTE, out); return out; }
    // (float textures read back as RGBA floats, the one combination every WebGL2 allows; then trimmed to their channels)
    const all = new Float32Array(w * h * 4); gl.readPixels(x, y, w, h, gl.RGBA, gl.FLOAT, all);
    if (ch === 4) return all;
    const out = new Float32Array(w * h * ch);
    for (let i = 0, n = w * h; i < n; i++) for (let c = 0; c < ch; c++) out[i * ch + c] = all[i * 4 + c];
    return out;
  }
  // a texture copied into another of the same size (a pass that reads one and writes the other)
  const COPY = prog(HEADER + `uniform sampler2D S; out vec4 o; void main() { o = texelFetch(S, ivec2(gl_FragCoord.xy), 0); }`);
  function copy(src, dst) { run(COPY, [dst], { S: src }); }
  function finish() { const px = new Uint8Array(4); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); }
  return { gl, ext, tex, upload, free, prog, run, clear, read, copy, finish, forget, bytes: () => bytes, vao };
}
