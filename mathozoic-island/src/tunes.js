// THE MUSIC, AS THE GAME HAS IT: the island's instruments out of the Sound Lab's patches (every patch of dino.js that says what it `plays`), the four songs on them (songs.js), and what is
// happening told to the player (music.js). How loud is the page of settings' own line (settings.js `music`); how many notes at once, the governor's (quality.js BAND).
//   voices(patches)(note, n) -> [{ patch, at, v }]     clipsFor(patches, song) -> the recordings a song needs     mood(cards, out) -> { chased, stalked }
import { makeMusic } from './music.js?v=1'; import { SONGS } from './songs.js?v=1'; import { BAND } from './quality.js?v=19';
export const TUNES = { chase: 22, overlap: 0.7 };          // a hunter with you in mind nearer than so many metres is after you, further off it is about; how long two bowings of one long note overlap (seconds)
// the instruments: { cello: [{ root, stands, held, patch }, ...], ... }
export function bandOf(patches) { const B = {}; for (const P of Object.values(patches)) if (P.plays) (B[P.plays] ||= []).push(P); return B; }
export function voices(patches, voicePatch) {
  const B = bandOf(patches), X = TUNES.overlap;
  return (e, n = 0) => {
    const Z = B[e.i]; if (!Z) throw new Error(`no instrument "${e.i}"`); const clip = Z[0].nodes.some((q) => q.type === 'clip'), pitched = Z[0].root != null, P = pitched ? Z.reduce((a, b) => (Math.abs(b.root - e.m) < Math.abs(a.root - e.m) ? b : a)) : Z[n % Z.length];
    if (!clip) return [{ patch: voicePatch(P, { semi: pitched ? e.m - P.root : 0, len: e.len }), at: 0, v: e.v }];
    // (a recording: nearer or further from its own pitch by its speed, and as long as the note, or as long as it rings)
    const speed = pitched ? 2 ** ((e.m - P.root) / 12) : 1 + 0.03 * ((n * 7) % 5 - 2), has = P.stands / speed, E = P.nodes.find((q) => q.type === 'env'), cut = (hold, attack, release, start) => ({ ...P, dur: 8, nodes: P.nodes.map((q) => (q.type === 'clip' ? { ...q, speed, start } : q.type === 'env' ? { ...q, attack, release, hold: Math.max(0.01, hold - attack) } : q)) });
    if (!P.held) return [{ patch: cut(P.short || e.i === 'guitar' || e.i === 'bass' ? Math.min(e.len, has - 0.1) : has - 0.1, E.attack, E.release, 0), at: 0, v: e.v }];
    // (longer than it stands: bowed again, one coming as the other goes)
    const one = Math.max(1, has - 0.1); if (e.len <= one) return [{ patch: cut(e.len, E.attack, E.release, 0), at: 0, v: e.v }];
    const out = []; for (let t = 0; t < e.len - 0.2; t += one - X) { const last = t + one >= e.len - 0.2; out.push({ patch: cut(last ? e.len - t : one - X, t ? X : E.attack, last ? E.release : X, t ? 0.25 : 0), at: t, v: e.v }); if (last) break; } return out;
  };
}
export const clipsFor = (patches, id) => { const B = bandOf(patches); return [...new Set(SONGS[id]().notes.map((e) => e.i))].flatMap((i) => B[i] || []).filter((P) => P.nodes.some((q) => q.type === 'clip')); };
// what the hunters about you mean for the music. cards: danger.js's (isle.hunters round you, the nearest first)     safe: you are in the lab, or behind your own fence
export function mood(cards, safe = false) { let stalked = false; for (const m of cards) { if (m.mind === 'leaving') continue; if (m.mind === 'stalking' && !safe && m.off < TUNES.chase) return { chased: true, stalked: true }; if (m.mind === 'stalking' || m.mind === 'testing' || m.siege) stalked = true; } return { chased: false, stalked }; }

export async function make(G) {
  const { sounds, isle, own, me } = G, there = new Set(); let M = null, off = false, look = 0, now = { chased: false, stalked: false }, loading = false;
  async function load(E, ctx) { const day = (isle.hour ?? 12) >= 5.5 && isle.hour < 19; for (const id of [...(day ? ['day', 'night'] : ['night', 'day']), 'stalked', 'chase']) { for (const P of clipsFor(E.PATCH_PRESETS, id)) { await E.loadPatchClips(ctx, P); await new Promise((go) => setTimeout(go, 60)); } there.add(id); } }
  const S = {
    get now() { return M ? M.now : null; }, get music() { return M; }, get there() { return [...there]; }, get mood() { return now; },
    step(dt) {
      if (off) return; const Q = sounds.player; if (!Q || (own.music <= 0 && !M)) return;          // (turned off from the start: nothing is fetched either)
      try {
        if (!M) M = makeMusic({ ...Q, songs: SONGS, voices: voices(Q.engine.PATCH_PRESETS, Q.engine.voicePatch), may: (id) => there.has(id) }); if (!loading) { loading = true; load(Q.engine, Q.ctx).catch((e) => console.error(e)); }
        if (M.loud !== own.musicLoud) M.loud = own.musicLoud; M.most = BAND.value; if ((look -= dt) <= 0) { look = 0.4; const p = me.pos; now = mood(isle.hunters ? isle.hunters(p.x, p.z, 70) : [], !!G.of.danger?.safe?.(p)); }
        M.step(dt, { hour: isle.hour, ...now, friendly: G.scare() === 'friendly', talk: !!sounds.saying, hold: own.loud <= 0 || Object.values(G.of).some((s) => s !== S && s?.holds) });
      } catch (e) { off = true; M?.stop(); throw e; }
    },
    above(dt) { S.step(dt); },
  };
  return S;
}
