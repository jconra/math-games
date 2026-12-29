// THE ISLAND'S MUSIC: which song it is time for, and playing it note by note through the Sound Lab's engine. A quiet song of the day or of the night now and then, with a long rest after it (never
// one round and round: most of the time you hear the island); one that stays under everything while a hunter is about; one that drives while it is after you, until you are away from it.
//   const M = makeMusic({ engine, ctx, dest, songs, voices, dice })
//       engine   the Sound Lab's (playPatch, makeImpulse)         ctx, dest   the game's own context, and where its sounds go
//       songs    { day, night, stalked, chase }: each a function -> { dur, loop?, room, mix: { part: gain }, notes: [{ part, i, at, len, m, v, pan }] } (at, len in seconds). Written out when first played
//       voices   (note, n) -> [{ patch, at, v }]: the patches that sound for a note, at: seconds after its start
//       may      (id) -> is it all there to be played (its recordings are in)? Until then it is as if it were not its time
//   M.step(dt, { hour, chased, stalked, friendly, talk, hold })    each frame. talk: somebody speaks (the music steps back); hold: no music at all now (asleep, on the slides)
//   M.loud (0 to 1: off makes no notes at all)    M.most (the governor's: at most so many notes sounding, 0 no limit)    M.now -> 'day' ... or null    M.stop()    M.stats
// TIMING: notes are made AHEAD seconds before they sound and placed by the audio clock, so that a slow picture does not make the music stumble. After a longer stop (the page was hidden) what
// should have sounded meanwhile is left out: never a pile of late notes at once. No page and no three.js here (tests/music.test.mjs).
export const MUSIC = {
  ahead: 0.5,
  first: 20, rest: [110, 230],                 // seconds out on the island before the first song; the rest after each
  fade: { day: [1.5, 5], night: [1.5, 5], stalked: [2.5, 5], chase: [0.25, 3.5] },          // in and out, seconds
  stays: { stalked: 10, chase: 6 },            // seconds a hunter has to be gone before its song goes
  night: [19, 5.5],                            // the hours the night's song is for
  level: { day: 0.5, night: 0.5, stalked: 0.65, chase: 0.7 },          // STAND-IN: how loud each lies under the island's own sounds
  talk: 0.45,                                  // how loud the music is under somebody's words
};
export const isNight = (h) => h >= MUSIC.night[0] || h < MUSIC.night[1];
// what is wanted by what is happening: one of the two for hunters, or null (then it is the day's or the night's turn, now and then)
export const danger = ({ chased, stalked, friendly }) => (friendly ? null : chased ? 'chase' : stalked ? 'stalked' : null);

export function makeMusic({ engine, ctx, dest, songs, voices, may = () => true, dice = Math.random }) {
  const F = MUSIC, written = {}, stats = { notes: 0, late: 0, left: 0, songs: [] }, live = new Set(), going = new Set();
  const out = ctx.createGain(); out.gain.value = 1; out.connect(dest); let loud = 1, most = 0, wait = F.first, cur = null, gone = 0, under = 1;
  const bent = (p, to, secs) => { const t = ctx.currentTime; p.cancelScheduledValues(t); p.setValueAtTime(p.value, t); p.linearRampToValueAtTime(to, t + secs); };
  // (a song written out, then the echo of its room, then the room itself, which takes the longest: a frame's work each, so they are done one at a time while nothing hangs on it)
  const ready = (id) => { const S = written[id]; if (!S) { const s = songs[id](); written[id] = { ...s, notes: [...s.notes].sort((a, b) => a.at - b.at) }; } else if (!S.echo) S.echo = engine.makeImpulse(ctx, S.room, 2.6); else if (!S.room1) S.room1 = room(S); else return false; return true; }, room = (S) => { const c = ctx.createConvolver(); c.buffer = S.echo; return c; }, todo = ['chase', 'stalked', 'day', 'night'].filter((id) => songs[id]); let pause = 1;
  function begin(id) {
    ready(id); ready(id); const S = written[id]          /* (its room: the one made ready, or a new one while the last is still fading) */, g = ctx.createGain(), lim = ctx.createDynamicsCompressor(), rev = S.room1 || room(S), parts = {}, own = [g, lim, rev]; S.room1 = null;
    lim.threshold.value = -8; lim.ratio.value = 6; lim.attack.value = 0.004; lim.release.value = 0.2; rev.connect(lim); lim.connect(g); g.connect(out); g.gain.value = 0;
    for (const [p, k] of Object.entries(S.mix)) { const d = ctx.createGain(), w = ctx.createGain(); d.gain.value = w.gain.value = k; d.connect(lim); w.connect(rev); parts[p] = { d, w }; own.push(d, w); }
    cur = { id, S, g, parts, own, from: ctx.currentTime + 0.12, next: 0, round: 0, voices: new Set(), loops: id === 'chase' || id === 'stalked', ends: Infinity }; going.add(cur); bent(g.gain, F.level[id], F.fade[id][0]); stats.songs.push(id); if (stats.songs.length > 40) stats.songs.shift();
  }
  // (a song let go: no new notes, it fades, and what it was made of is taken down after)
  function leave(q, secs) { if (q.over) return; q.over = ctx.currentTime + secs; bent(q.g.gain, 0, secs); if (cur === q) cur = null; }
  function clear(q) { for (const v of [...q.voices]) v.h?.stop?.(0.02); for (const n of q.own) try { n.disconnect(); } catch (_) { /* gone */ } q.S.room1 ||= q.own[2]; going.delete(q); }
  function sound(q, e, at) {
    if (most && live.size >= most) { stats.left++; return; } const P = q.parts[e.part]; if (!P) throw new Error(`the song "${q.id}" has no part "${e.part}" in its mix`);
    for (const v of voices(e, stats.notes)) {
      const g = ctx.createGain(), w = ctx.createGain(), p = ctx.createStereoPanner(), V = { h: null }; g.gain.value = w.gain.value = v.v ?? e.v; p.pan.value = e.pan || 0; g.connect(p); p.connect(P.d); w.connect(P.w); live.add(V); q.voices.add(V);
      V.h = engine.playPatch(ctx, null, g, w, v.patch, () => { live.delete(V); q.voices.delete(V); for (const n of [g, w, p]) try { n.disconnect(); } catch (_) { /* gone */ } }, { at: at + (v.at || 0) }); if (!V.h) { live.delete(V); q.voices.delete(V); }
    } stats.notes++;
  }
  function make(q) {
    const t = ctx.currentTime, S = q.S, long = S.loop || S.dur;
    for (let i = 0; i < 4000; i++) {
      if (q.next >= S.notes.length || (q.loops && S.notes[q.next].at >= long)) {          // (a round ends where the next begins: what is written after that is not played)
         if (!q.loops) { if (q.ends === Infinity) q.ends = q.from + S.dur; return; } if (q.from + long > t + F.ahead) return; q.from += long; q.next = 0; q.round++; }
      const e = S.notes[q.next], at = q.from + e.at; if (at > t + F.ahead) return; q.next++; if (at < t - 0.05) { stats.late++; continue; } sound(q, e, Math.max(at, t + 0.005));
    }
  }
  const M = {
    stats, get now() { return cur ? cur.id : null; }, get voices() { return live.size; }, get loud() { return loud; }, set loud(v) { loud = Math.max(0, Math.min(1.5, v)); if (loud <= 0) M.stop(); else bent(out.gain, loud * loud * under, 0.1); }, get most() { return most; }, set most(n) { most = Math.max(0, n | 0); },
    stop(secs = 0.4) { for (const q of [...going]) leave(q, secs); wait = Math.max(wait, F.first); },
    step(dt, now = {}) {
      const t = ctx.currentTime; for (const q of [...going]) if (q.over && t > q.over + 0.05) clear(q);
      if (loud <= 0 || ctx.state === 'suspended') return; if (now.hold) { if (cur) M.stop(1.5); return; }
      if (todo.length && (pause -= dt) <= 0) { pause = 0.4; if (!ready(todo[0])) todo.shift(); }
      const u = now.talk ? F.talk : 1; if (u !== under) { under = u; bent(out.gain, loud * loud * under, 0.35); }
      let want = danger(now); if (want && !may(want)) want = null; const hunt = cur && F.stays[cur.id] != null;
      if (want) { gone = 0; if (!cur || cur.id !== want) { if (!hunt || want === 'chase' || (cur.calm = (cur.calm || 0) + dt) > F.stays.chase) { if (cur) leave(cur, F.fade[want][0] + 0.6); begin(want); } } else cur.calm = 0; }
      else if (hunt) { if (now.friendly || (gone += dt) > F.stays[cur.id]) { gone = 0; leave(cur, F.fade[cur.id][1]); wait = F.rest[0] * 0.5; } }
      else if (cur) { if (t >= cur.ends) { leave(cur, 0.5); wait = F.rest[0] + dice() * (F.rest[1] - F.rest[0]); } }
      else if (now.hour != null && (wait -= dt) <= 0) { const id = !now.friendly && isNight(now.hour) ? 'night' : 'day'; if (may(id)) begin(id); }
      if (cur) make(cur);
    },
  };
  return M;
}
