// WHERE EVERYTHING LIES ON THE PAGE OF SETTINGS (setpage.js draws it): plain numbers, points, no page (tests/settings.test.mjs: nothing over anything else, a thumb can hit each)
export const WIDE = [792, 432], TALL = [424, 640];
// for a wide window and an upright one; touch: thumb high; lines: how many the thumbs or the keys have to say (more of them than there is room for make the upright page longer). -> { x, y, w, h } by name
export function places(tall, touch, lines = 0, low = null) {
  if (low) return lowPlaces(low);
  const [w, h0] = tall ? TALL : WIDE, bh = touch ? 46 : 34, x = tall ? 18 : 22, W = tall ? w - 36 : 350, pitch = bh + (touch ? 31 : 30), y0 = tall ? 38 : 40, at = (i, a = 0, b = 1) => ({ x: x + a * W, y: y0 + i * pitch, w: (b - a) * W, h: bh }), R = tall ? { x, w: W } : { x: 398, w: w - 398 - 22 };
  const risky = { x: R.x, y: tall ? y0 + 4 * pitch : y0, w: R.w, h: tall ? 84 : 96 }, down = risky.y + risky.h + (tall ? 38 : 54), rows = touch ? lines : Math.ceil(lines / 2), h = tall ? Math.max(h0, down + rows * 20 + 8 + bh + 18) : h0, go = { x, y: h - 18 - bh, w: W, h: bh }, foot = tall ? go.y - 8 : h - 18;
  return { size: [w, h], sound: at(0, 0, 0.57), music: at(0, 0.62, 1), picture: at(1), look: at(2, 0, 0.6), over: at(2, 0.63, 1), bar: at(3), risky, said: { x: R.x, y: risky.y + risky.h + 18, w: R.w, h: 14 }, keys: { x: R.x, y: down, w: R.w, h: foot - down }, go, shut: { x: w - (touch ? 48 : 40), y: 0, w: touch ? 48 : 40, h: touch ? 38 : 34 } };
}
// ON A PHONE ON ITS SIDE (low: labs/holo-ui/low.js's { w, h }): two halves, each row a thumb high; what the thumbs do has a tab of its own there. up: the words beside `over`
function lowPlaces({ w, h }) {
  const x = 20, W = (w - 2 * x - 26) / 2, bh = 46, at = (i) => ({ x, y: 30 + i * Math.min(70, (h - 92) / 3), w: W, h: bh }), X = x + W + 26, half = Math.round(W * 0.42), up = h - 116 - Math.min(18, (h - 286) * 0.56);
  return { size: [w, h], sound: { ...at(0), w: W * 0.57 }, music: { ...at(0), x: x + W * 0.62, w: W * 0.38 }, picture: at(1), look: at(2), bar: at(3), risky: { x: X, y: 30, w: W, h: up - 84 }, said: { x: X, y: up - 35, w: W, h: 28 }, up: { x: X, y: up, w: W - half - 10, h: bh }, over: { x: X + W - half, y: up, w: half, h: bh }, go: { x: X, y: h - 16 - bh, w: W, h: bh }, keys: { x: 24, y: 26, w: w - 48, h: h - 52 }, shut: { x: w - 54, y: -46, w: 54, h: 46 } };
}
// buttons in a row, each as wide as its word needs: the same air beside every word. long: how wide each word is; least: no button narrower -> [[x, w], ...]
export function shares(long, W, gap, least = 0) {
  const room = W - gap * (long.length - 1), fixed = new Set(); let air = 0;
  for (let n = 0; n <= long.length; n++) { const free = long.map((v, i) => i).filter((i) => !fixed.has(i)); air = (room - fixed.size * least - free.reduce((a, i) => a + long[i], 0)) / Math.max(1, free.length); const thin = free.filter((i) => long[i] + air < least); if (!thin.length) break; thin.forEach((i) => fixed.add(i)); }
  let x = 0; return long.map((v, i) => { const w = fixed.has(i) ? least : v + air, at = x; x += w + gap; return [at, w]; });
}
// the lines of the keys (two rows of them) or the thumbs (one): all of one size, the largest at which the longest still fits, and each row no wider than it needs. widthOf(words, size)
//   -> { size, step, at: [{ x, y, kx }] }: where each line begins, y its foot, kx where what it does begins
export function lay(L, q, cols, widthOf, most = 11.5, gap = 24) {
  const rows = Math.max(1, Math.ceil(L.length / cols)), step = Math.min(gap, q.h / rows), col = Array.from({ length: cols }, (_, c) => L.slice(c * rows, (c + 1) * rows)), wide = (c, i) => Math.max(0, ...col[c].map((l) => widthOf(l[i], 10))) / 10, all = col.reduce((a, _, c) => a + wide(c, 0) + wide(c, 1), 0);
  const size = Math.min(most, step * 0.62, (q.w - cols * 10 - (cols - 1) * 14) / all), rest = q.w - all * size - cols * 10, xs = []; let x = q.x; col.forEach((_, c) => { xs.push([x, x + wide(c, 0) * size + 10]); x += (wide(c, 0) + wide(c, 1)) * size + 10 + (cols > 1 ? Math.max(14, Math.min(40, rest / (cols - 1))) : 0); });
  return { size, step, at: L.map((_, i) => { const [a, b] = xs[Math.floor(i / rows)]; return { x: a, kx: b, y: q.y + (i % rows) * step + size + 2 }; }) };
}
// "Tell us", the page beside it (tellus.js): the note's box high up, where a phone's keyboard does not lie over it; Send; and the switch, with what is sent and what is not. As large as the page of settings is, or a phone's upright one a little shorter
export function tellPlaces(tall, touch, low = null) {
  if (low) { const { w, h } = low, x = 20, W = (w - 2 * x - 26) / 2, X = x + W + 26, sy = h - 16 - 46; return { size: [w, h], note: { x, y: 16, w: W, h: sy - 50 }, names: { x, y: sy - 24, w: W, h: 14 }, send: { x, y: sy, w: 104, h: 46 }, what: { x: x + 116, y: sy, w: W - 116, h: 46 }, ask: { x: X, y: 14, w: W, h: 40 }, share: { x: X, y: 56, w: W, h: 46 }, about: { x: X, y: 116, w: W, h: 130 }, shut: { x: w - 54, y: -46, w: 54, h: 46 } }; }
  const [w, h] = tall ? TALL : WIDE, bh = touch ? 46 : 34, x = tall ? 18 : 22, W = tall ? w - 36 : 350, y0 = tall ? 38 : 34, box = tall ? 170 : h - y0 - bh - 58, names = y0 + box + 10, sy = names + 24, R = tall ? { x, w: W } : { x: 398, w: w - 398 - 22 }, top = tall ? sy + bh + 26 : y0 - 4;
  return { size: [w, h], note: { x, y: y0, w: W, h: box }, names: { x, y: names, w: W, h: 14 }, send: { x, y: sy, w: 110, h: bh }, what: { x: x + 124, y: sy, w: W - 124, h: bh }, ask: { x: R.x, y: top, w: R.w - (tall ? 0 : 50), h: 40 }, share: { x: R.x, y: top + 40, w: R.w, h: bh }, about: { x: R.x, y: top + 40 + bh + 12, w: R.w, h: 80 }, shut: { x: w - (touch ? 48 : 40), y: 0, w: touch ? 48 : 40, h: touch ? 38 : 30 } };
}
