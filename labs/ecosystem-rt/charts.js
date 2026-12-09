// THE LAB'S CHARTS: line charts over the years (numbers of each species, plants, a trait's average and spread), drawn
// on a canvas so a long run stays quick. One axis each; thin lines; a legend whenever there are two or more lines, the
// first few also named at their ends; a hairline that follows the pointer with every line's value at that moment.
// Names and numbers are written in the text colour, never the line's own colour (the swatch beside them carries it).
//   const C = makeChart(host, { title, yFmt, height })
//   C.set(series, { every, perYear, n })   series: [{ id, name, colour, dash, data: number[], from, lo, hi }]
//   (from: the sample a line starts at; lo/hi: optional arrays for a shaded spread around it)
export const PALETTE = ['#338ced', '#e76624', '#00a888', '#d28e05', '#e24d8b', '#0aac23', '#9887ef', '#eb6263'];
export const DASHES = [[], [7, 4], [2, 3]];
// (a species keeps the colour it was given when it first appeared: eight hues in a fixed order, then the same eight dashed)
export const styleFor = (i) => ({ colour: PALETTE[i % 8], dash: DASHES[Math.floor(i / 8) % 3] });
export const PLANT_INK = ['#b5dc7c', '#5fb356', '#2f8f6a'];
const INK = '#f1ebe4', INK2 = '#cdbfb2', MUTE = '#9d8f83', GRID = 'rgba(241,235,228,0.10)', AXIS = 'rgba(241,235,228,0.28)';

function el(tag, cls, txt) { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
const nice = (v) => { if (v <= 0) return 1; const p = Math.pow(10, Math.floor(Math.log10(v))), m = v / p; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * p; };
export const plain = (v) => v >= 100 ? String(Math.round(v)) : v >= 10 ? (Math.round(v * 10) / 10).toString() : (Math.round(v * 100) / 100).toString();

export function makeChart(host, opts = {}) {
  const wrap = el('div', 'ch'), head = el('div', 'ch-head'), canvas = el('canvas', 'ch-c'), legend = el('div', 'ch-legend'), tip = el('div', 'ch-tip');
  if (opts.title) head.append(el('span', 'ch-title', opts.title));
  const logB = el('button', 'chip sub', 'Stretch small numbers');
  logB.title = 'Off: the chart\'s height is plain numbers. On: each step up the chart is ten times more, so a species of 20 and a species of 2,000 can both be read, and a swing looks the same size whether the numbers are big or small.';
  if (opts.log !== false && !opts.fixedMax) head.append(logB);
  wrap.append(head, canvas, legend, tip); host.append(wrap);
  const ctx = canvas.getContext('2d');
  let series = [], meta = { every: 20, perYear: 800, n: 0 }, log = false, hover = -1, hidden = new Set(), Hpx = opts.height || 190;
  logB.onclick = () => { log = !log; logB.classList.toggle('on', log); draw(); };
  const yFmt = opts.yFmt || plain;
  let geo = null;

  function draw() {
    const dpr = Math.min(2, window.devicePixelRatio || 1), Wc = Math.max(120, wrap.clientWidth), Hc = Hpx;
    if (canvas.width !== Math.round(Wc * dpr) || canvas.height !== Math.round(Hc * dpr)) { canvas.width = Math.round(Wc * dpr); canvas.height = Math.round(Hc * dpr); canvas.style.height = Hc + 'px'; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, Wc, Hc);
    const shown = series.filter((s) => !hidden.has(s.id));
    const n = Math.max(2, meta.n), L = 38, R = opts.endLabels === false ? 8 : 78, T = 8, B = 20, pw = Wc - L - R, ph = Hc - T - B;
    let max = opts.fixedMax || 0, minPos = Infinity;
    if (!opts.fixedMax) for (const s of shown) for (let i = 0; i < s.data.length; i++) { const v = (s.hi ? s.hi[i] : s.data[i]); if (v > max) max = v; if (s.data[i] > 0 && s.data[i] < minPos) minPos = s.data[i]; }
    const top = opts.fixedMax || nice(max * 1.05 || 1), lo = log ? Math.max(1, Math.pow(10, Math.floor(Math.log10(Math.max(1, minPos))))) : (opts.fixedMin || 0);
    const X = (i) => L + (i / (n - 1)) * pw;
    const Y = log ? (v) => T + ph - (Math.log10(Math.max(lo, v)) - Math.log10(lo)) / Math.max(1e-9, Math.log10(Math.max(top, lo * 10)) - Math.log10(lo)) * ph
      : (v) => T + ph - ((v - lo) / (top - lo)) * ph;
    geo = { L, R, T, B, pw, ph, n, X, Wc };
    // the grid: recessive hairlines, the numbers in the quiet ink
    ctx.font = '11px system-ui, "Segoe UI", sans-serif'; ctx.textBaseline = 'middle'; ctx.lineWidth = 1;
    const ticks = [];
    if (log) { for (let v = lo; v <= Math.max(top, lo * 10) * 1.001; v *= 10) ticks.push(v); } else for (let k = 0; k <= 4; k++) ticks.push(lo + (top - lo) * k / 4);
    ctx.textAlign = 'right';
    for (const v of ticks) { const y = Math.round(Y(v)) + 0.5; ctx.strokeStyle = v === lo ? AXIS : GRID; ctx.beginPath(); ctx.moveTo(L, y); ctx.lineTo(L + pw, y); ctx.stroke(); ctx.fillStyle = MUTE; ctx.fillText(yFmt(v), L - 5, y); }
    // the years along the bottom
    const years = (n - 1) * meta.every / meta.perYear, dpy = meta.dpy || 20;
    ctx.textAlign = 'center'; ctx.textBaseline = 'top'; ctx.fillStyle = MUTE;
    if (years < 1.5) { const days = years * dpy, dstep = Math.max(1, nice(days / 5)); for (let d = 0; d <= days + 1e-6; d += dstep) ctx.fillText(d === 0 ? 'day 0' : String(d), L + (d / Math.max(1e-9, days)) * pw, T + ph + 5); }
    else { const ystep = Math.max(1, nice(years / 5)); for (let yv = 0; yv <= years + 1e-6; yv += ystep) ctx.fillText(yv === 0 ? 'year 0' : String(yv), L + (yv / years) * pw, T + ph + 5); }
    // the lines (a spread first, as a soft band), each drawn no finer than a pixel
    const stepI = Math.max(1, Math.floor(n / pw));
    for (const s of shown) {
      if (!s.lo) continue;
      ctx.beginPath();
      for (let i = 0; i < s.data.length; i += stepI) { const x = X(s.from + i), y = Y(s.hi[i]); if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); }
      for (let i = (Math.ceil(s.data.length / stepI) - 1) * stepI; i >= 0; i -= stepI) ctx.lineTo(X(s.from + i), Y(s.lo[i]));
      ctx.closePath(); ctx.globalAlpha = 0.16; ctx.fillStyle = s.colour; ctx.fill(); ctx.globalAlpha = 1;
    }
    ctx.lineWidth = 2; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    const ends = [];
    for (const s of shown) {
      if (!s.data.length) continue;
      ctx.strokeStyle = s.colour; ctx.setLineDash(s.dash || []); ctx.beginPath();
      let lastX = 0, lastY = 0;
      for (let i = 0; i < s.data.length; i += stepI) {
        let v = s.data[i];
        if (stepI > 1) { let sum = 0, k = 0; for (let j = i; j < Math.min(s.data.length, i + stepI); j++) { sum += s.data[j]; k++; } v = sum / k; }
        const x = X(s.from + i), y = Y(v); if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); lastX = x; lastY = y;
      }
      const li = s.data.length - 1; lastX = X(s.from + li); lastY = Y(s.data[li]); ctx.lineTo(lastX, lastY);
      ctx.stroke(); ctx.setLineDash([]);
      if (!s.ended) ends.push({ s, x: lastX, y: lastY, v: s.data[li] });
    }
    // names at the ends of the first few lines (kept apart; the legend below has them all)
    if (opts.endLabels !== false) {
      ends.sort((a, b) => a.y - b.y); const lab = ends.slice(0, 12); let prev = -99;
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.font = '11px system-ui, "Segoe UI", sans-serif';
      for (const e of lab.slice(0, 6)) {
        const y = Math.max(prev + 12, Math.min(T + ph, e.y)); prev = y;
        ctx.strokeStyle = e.s.colour; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(e.x + 2, e.y); ctx.lineTo(L + pw + 7, y); ctx.stroke();
        ctx.fillStyle = INK2; let name = e.s.short || e.s.name; while (name.length > 3 && ctx.measureText(name).width > R - 12) name = name.slice(0, -2) + '…'; ctx.fillText(name, L + pw + 9, y);
      }
    }
    // the pointer's hairline and a dot on each line there
    if (hover >= 0 && hover < n) {
      const x = Math.round(X(hover)) + 0.5; ctx.strokeStyle = AXIS; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, T); ctx.lineTo(x, T + ph); ctx.stroke();
      for (const s of shown) { const i = hover - s.from; if (i < 0 || i >= s.data.length) continue; ctx.fillStyle = s.colour; ctx.strokeStyle = '#18120f'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(X(hover), Y(s.data[i]), 4, 0, 6.283); ctx.fill(); ctx.stroke(); }
    }
  }
  function key(s) { const k = el('span', 'ch-key'); k.style.borderTopColor = s.colour; k.style.borderTopStyle = s.dash && s.dash.length ? (s.dash[0] < 4 ? 'dotted' : 'dashed') : 'solid'; return k; }
  function showLegend() {
    legend.replaceChildren();
    if (series.length < 2 && !opts.alwaysLegend) return;
    for (const s of series) {
      const b = el('button', 'ch-item' + (hidden.has(s.id) ? ' off' : '') + (s.ended ? ' gone' : ''));
      b.title = (s.tip || s.name) + ' (press to hide or show its line)';
      const v = s.data.length ? s.data[s.data.length - 1] : 0;
      b.append(key(s), el('span', 'ch-name', s.name), el('b', '', s.ended ? 'gone' : yFmt(v)));
      b.onclick = () => { if (hidden.has(s.id)) hidden.delete(s.id); else hidden.add(s.id); showLegend(); draw(); };
      legend.append(b);
    }
  }
  function showTip(px, py) {
    if (!geo || hover < 0) { tip.classList.remove('on'); return; }
    tip.replaceChildren();
    const yr = hover * meta.every / meta.perYear; tip.append(el('div', 'ch-when', 'Year ' + yr.toFixed(1)));
    const rows = series.filter((s) => !hidden.has(s.id) && hover - s.from >= 0 && hover - s.from < s.data.length).map((s) => [s, s.data[hover - s.from]]).sort((a, b) => b[1] - a[1]);
    for (const [s, v] of rows.slice(0, 14)) { const r = el('div', 'ch-row'); r.append(key(s), el('b', '', yFmt(v)), el('span', '', s.name)); tip.append(r); }
    tip.classList.add('on');
    const w = tip.offsetWidth, h = tip.offsetHeight; let x = px + 14, y = py - h - 8;
    if (x + w > geo.Wc) x = Math.max(0, px - w - 14); if (y < 0) y = py + 14;
    tip.style.left = x + 'px'; tip.style.top = y + 'px';
  }
  const at = (e) => {
    if (!geo) return; const r = canvas.getBoundingClientRect(), x = e.clientX - r.left;
    hover = Math.max(0, Math.min(geo.n - 1, Math.round((x - geo.L) / geo.pw * (geo.n - 1)))); draw(); showTip(x, e.clientY - r.top + canvas.offsetTop);
  };
  canvas.addEventListener('pointermove', at); canvas.addEventListener('pointerdown', at);
  canvas.addEventListener('pointerleave', () => { hover = -1; tip.classList.remove('on'); draw(); });
  let lastLegend = 0;
  return {
    el: wrap, draw,
    // (`fresh` in the second argument redraws the legend at once: for when the lines now mean something else)
    set(s, m) { series = s; const fresh = m.fresh; delete m.fresh; Object.assign(meta, m); const now = performance.now(); if (fresh || now - lastLegend > 400 || !legend.childElementCount) { lastLegend = now; showLegend(); } draw(); },
    get hidden() { return hidden; },
  };
}
