// THE PICTURES FOR HOW MUCH WARMER AND HOW MUCH DAMPER, drawn in light on the question's card (labs/holo-ui/askpics.js, which this adds to when it is loaded, as fencepics.js does):
//   { type: 'warmth', a, b }     a glass tube lying down with its degrees: how warm it is (filled up to there), and how warm it likes it (a mark); what lies between them is what is asked for
//   { type: 'damp', a, b, hops }   the same tube as the incubator's dial, a the lower and b the higher of where it is and where it is to be; hops: each press of the dial is a jump over it, to be counted
import { DRAW } from '../../labs/holo-ui/askpics.js?v=5';
import { glow, INK } from '../../labs/holo-ui/frame.js?v=1';
import { write } from '../../labs/holo-ui/type.js?v=4';

const line = (g, pts, w, c = INK.line, k = 0.7) => { g.beginPath(); pts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0], p[1])); glow(g, w, c, k); }, say = (g, t, x, y, s, o = {}) => write(g, String(t), x, y, s, { align: 'center', colour: '#ffffff', ...o });
const FIRE = ['rgba(255, 196, 110, 0.95)', 'rgba(255, 150, 70, 0.95)', 'rgba(255, 190, 110, 0.22)'], WATER = ['rgba(150, 214, 255, 0.95)', 'rgba(70, 160, 240, 0.95)', 'rgba(120, 200, 255, 0.24)'];
DRAW.warmth = (g, p, x, y, w, h) => tube(g, p, x, y, w, h, FIRE, { few: p.b - p.a <= 14 });
DRAW.damp = (g, p, x, y, w, h) => tube(g, p, x, y, w, h, WATER, { most: 100, flat: true, hop: p.hops ? 5 : 0 });
// (few: each degree has its mark; flat: no bulb at its low end)
function tube(g, p, x, y, w, h, [c0, c1, c2], { few = false, flat = false, hop = 0, most = Infinity }) {
  const lo = few ? p.a - 2 : Math.floor((p.a - 4) / 10) * 10, hi = few ? p.b + 2 : Math.min(most, Math.ceil((p.b + 2) / 10) * 10), X = x + 26, W = w - 44, Y = y + h / 2 + 2, at = (v) => X + (v - lo) / (hi - lo) * W, R = 8;
  const glass = () => { g.beginPath(); if (flat) g.arc(X, Y, R, 1.5708, 4.7124); else g.arc(X - 9, Y, 13, 0.6, 6.2832 - 0.6); g.lineTo(X + W, Y - R); g.arc(X + W, Y, R, -1.5708, 1.5708); g.closePath(); }; glass(); g.fillStyle = 'rgba(16, 66, 112, 0.6)'; g.fill(); g.save(); glass(); g.clip(); const f = g.createLinearGradient(X - 20, 0, at(p.b), 0); f.addColorStop(0, c0); f.addColorStop(1, c1); g.fillStyle = f; g.fillRect(X - 24, Y - 16, at(p.a) - X + 24, 32); g.fillStyle = c2; g.fillRect(at(p.a), Y - 16, at(p.b) - at(p.a), 32); g.restore(); glass(); glow(g, 1.4, INK.line, 0.9);
  for (let v = lo; v <= hi; v++) { const ten = v % 10 === 0, five = v % 5 === 0; if (!few && !five) continue; line(g, [[at(v), Y + R + 2], [at(v), Y + R + (ten ? 9 : 5)]], 1, INK.line, 0.5); }
  for (const [v, up] of [[p.a, false], [p.b, true]]) { line(g, [[at(v), Y - R - 3], [at(v), Y - R - 11]], 2, '#ffffff', 1); say(g, v, at(v), Y - R - 16, 13, { weight: up ? 1.2 : 1 }); }
  const m = (at(p.a) + at(p.b)) / 2, b = Y + R + 14; line(g, [[at(p.a) + 1, b - 4], [at(p.a) + 1, b], [at(p.b) - 1, b], [at(p.b) - 1, b - 4]], 1.4, '#ffffff', 0.8); say(g, '?', m, b + 16, 14, { weight: 1.2 });
  for (let v = p.a; hop && v < p.b; v += hop) { const l = at(v) + 1.5, r = at(v + hop) - 1.5; g.beginPath(); g.moveTo(l, Y - R - 2); g.quadraticCurveTo((l + r) / 2, Y - R - 17, r, Y - R - 2); glow(g, 1.6, '#ffffff', 0.9); }
}
