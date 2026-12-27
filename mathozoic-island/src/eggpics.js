// THE PICTURE FOR HOW MUCH WARMER, drawn in light on the question's card (labs/holo-ui/askpics.js, which this adds to when it is loaded, as fencepics.js does):
//   { type: 'warmth', a, b }     a glass tube lying down with its degrees: how warm it is (filled up to there), and how warm it likes it (a mark); what lies between them is what is asked for
import { DRAW } from '../../labs/holo-ui/askpics.js?v=3';
import { glow, INK } from '../../labs/holo-ui/frame.js?v=1';
import { write } from '../../labs/holo-ui/type.js?v=3';

const line = (g, pts, w, c = INK.line, k = 0.7) => { g.beginPath(); pts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0], p[1])); glow(g, w, c, k); }, say = (g, t, x, y, s, o = {}) => write(g, String(t), x, y, s, { align: 'center', colour: '#ffffff', ...o });
DRAW.warmth = (g, p, x, y, w, h) => {
  const few = p.b - p.a <= 14, lo = few ? p.a - 2 : Math.floor((p.a - 4) / 10) * 10, hi = few ? p.b + 2 : Math.ceil((p.b + 2) / 10) * 10, X = x + 26, W = w - 44, Y = y + h / 2 + 2, at = (v) => X + (v - lo) / (hi - lo) * W, R = 8;
  const tube = () => { g.beginPath(); g.arc(X - 9, Y, 13, 0.6, 6.2832 - 0.6); g.lineTo(X + W, Y - R); g.arc(X + W, Y, R, -1.5708, 1.5708); g.closePath(); }; tube(); g.fillStyle = 'rgba(16, 66, 112, 0.6)'; g.fill(); g.save(); tube(); g.clip(); const f = g.createLinearGradient(X - 20, 0, at(p.b), 0); f.addColorStop(0, 'rgba(255, 196, 110, 0.95)'); f.addColorStop(1, 'rgba(255, 150, 70, 0.95)'); g.fillStyle = f; g.fillRect(X - 24, Y - 16, at(p.a) - X + 24, 32); g.fillStyle = 'rgba(255, 190, 110, 0.22)'; g.fillRect(at(p.a), Y - 16, at(p.b) - at(p.a), 32); g.restore(); tube(); glow(g, 1.4, INK.line, 0.9);
  for (let v = lo; v <= hi; v++) { const ten = v % 10 === 0, five = v % 5 === 0; if (!few && !five) continue; line(g, [[at(v), Y + R + 2], [at(v), Y + R + (ten ? 9 : 5)]], 1, INK.line, 0.5); }
  for (const [v, up] of [[p.a, false], [p.b, true]]) { line(g, [[at(v), Y - R - 3], [at(v), Y - R - 11]], 2, '#ffffff', 1); say(g, v, at(v), Y - R - 16, 13, { weight: up ? 1.2 : 1 }); }
  const m = (at(p.a) + at(p.b)) / 2, b = Y + R + 14; line(g, [[at(p.a) + 1, b - 4], [at(p.a) + 1, b], [at(p.b) - 1, b], [at(p.b) - 1, b - 4]], 1.4, '#ffffff', 0.8); say(g, '?', m, b + 16, 14, { weight: 1.2 });
};
