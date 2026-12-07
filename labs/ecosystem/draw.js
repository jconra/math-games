// DRAWING THE MAP from above: the land's picture (one pixel a cell, stretched), the night's shade, and the animals.
// The view: `cam.x, cam.y` is the map point at the middle of the screen, `cam.s` how many screen pixels a map unit is.
export function makeView(canvas) {
  const ctx = canvas.getContext('2d', { alpha: false });
  const land = document.createElement('canvas'), lctx = land.getContext('2d');
  const cam = { x: 0, y: 0, s: 1 };
  let world = null, dpr = 1, vw = 0, vh = 0;
  const V = {
    cam, ctx,
    get world() { return world; },
    setWorld(w) { world = w; land.width = w.W; land.height = w.H; V.fit(); },
    setLand(img) { if (world) lctx.putImageData(new ImageData(img, world.W, world.H), 0, 0); },
    resize() {
      dpr = Math.min(2, window.devicePixelRatio || 1); vw = innerWidth; vh = innerHeight;
      canvas.width = Math.round(vw * dpr); canvas.height = Math.round(vh * dpr);
    },
    // (the whole map in view, clear of the strip along the top)
    fit() { if (!world) return; const top = 44; cam.s = Math.min(vw / world.width, (vh - top) / world.height) * 0.985; cam.x = world.width / 2; cam.y = world.height / 2 - top / 2 / cam.s; },
    toMap: (px, py) => [cam.x + (px - vw / 2) / cam.s, cam.y + (py - vh / 2) / cam.s],
    toScreen: (x, y) => [(x - cam.x) * cam.s + vw / 2, (y - cam.y) * cam.s + vh / 2],
    zoomAt(px, py, k) {
      if (!world) return;
      const [mx, my] = V.toMap(px, py), min = Math.min(vw / world.width, vh / world.height) * 0.5;
      cam.s = Math.max(min, Math.min(14, cam.s * k)); cam.x = mx - (px - vw / 2) / cam.s; cam.y = my - (py - vh / 2) / cam.s; V.clamp();
    },
    pan(dx, dy) { cam.x -= dx / cam.s; cam.y -= dy / cam.s; V.clamp(); },
    clamp() { if (!world) return; cam.x = Math.max(0, Math.min(world.width, cam.x)); cam.y = Math.max(0, Math.min(world.height, cam.y)); },
    draw(st) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = '#14100d'; ctx.fillRect(0, 0, vw, vh);
      if (!world) return;
      const [x0, y0] = V.toScreen(0, 0), w = world.width * cam.s, h = world.height * cam.s;
      ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(land, x0, y0, w, h);
      if (st.layers) for (const f of st.layers) f(ctx, V, st);
      // the night: a blue shade, lighter the faster the clock runs so fast-forward doesn't flicker
      const dark = (1 - st.light) * (st.speed === 0 ? 0 : st.speed <= 2 ? 0.5 : st.speed <= 5 ? 0.32 : 0.12);
      if (dark > 0.01) { ctx.fillStyle = 'rgba(8, 14, 44, ' + dark.toFixed(3) + ')'; ctx.fillRect(x0, y0, w, h); }
      ctx.strokeStyle = 'rgba(224, 144, 94, 0.35)'; ctx.lineWidth = 1; ctx.strokeRect(Math.round(x0) - 0.5, Math.round(y0) - 0.5, Math.round(w) + 1, Math.round(h) + 1);
      if (st.over) for (const f of st.over) f(ctx, V, st);
    },
  };
  V.resize();
  return V;
}
