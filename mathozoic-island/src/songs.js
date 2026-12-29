// THE ISLAND'S FOUR SONGS, written note by note: SONGS[id]() -> { dur, loop?, room, mix: { part: gain }, notes: [{ part, i, at, len, m, v, pan }] } (at, len in seconds; m the MIDI note; v 0 to 1;
// i: the instrument, instruments.js). They are notes, not recordings: a speed, a tune, one part's loudness are changed here. music.js plays them, and says when.
const dice = (seed) => () => { seed = (seed + 0x6D2B79F5) >>> 0; let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
function sheet(bpm, seed, start = 0.05) {
  const q = 60 / bpm, r = dice(seed), notes = [];
  // a note at a beat, a little human in its time and strength
  const put = (part, beat, len, m, v = 0.8, o = {}) => notes.push({ part, at: Math.max(0, start + beat * q + (o.tight ? 0 : (r() - 0.5) * 0.018)), len: len * q, m, v: v * (0.92 + 0.16 * r()), pan: o.pan || 0 });
  // a line: [length in beats, note or null (a rest)], ...
  const line = (part, beat, seq, v, o) => { for (const [len, m] of seq) { if (m != null) put(part, beat, len * 0.96, m, v, o); beat += len; } };
  return { q, r, notes, put, line };
}

// (each note's instrument has its part's name unless this says otherwise)
const PLAYS = { pad: 'strings', lows: 'strings', motif: 'horns', brass: 'horns', low: 'low strings', big: 'big drum', taiko: 'big drum', hand: 'hand drum', tap: 'claws' };
const song = (dur, room, mix, notes, { plays = PLAYS, ...more } = {}) => ({ dur, room, mix, notes: notes.map((e) => ({ ...e, i: plays[e.part] || e.part })), ...more });

export const SONGS = {
  // DAY: D major, 76. Marimba keeps a rocking figure, the flute has the tune, the kalimba answers.
  day() {
    const S = sheet(76, 7), { put, line } = S;
    const ch = { D: [50, 57, 62, 66, 69], Bm: [47, 54, 62, 66, 69], G: [43, 55, 59, 66, 69], A: [45, 57, 61, 64, 71], Fsm: [42, 54, 61, 64, 69], D9: [50, 57, 62, 64, 69] };
    const bars = ['D', 'G', 'D', 'Bm', 'G', 'A', 'Bm', 'Fsm', 'G', 'D9', 'G', 'A', 'Fsm', 'Bm', 'G', 'A', 'D', 'D9'];
    bars.forEach((c, b) => {
      const n = ch[c], t = b * 4, last = b === bars.length - 1;
      for (const m of n.slice(1, 4)) put('pad', t, 4.2, m, 0.6, { pan: (m % 3 - 1) * 0.4 });
      if (b >= 2) { put('bass', t, last ? 3.5 : 1.6, n[0] - (n[0] > 47 ? 12 : 0), 0.8); if (!last) put('bass', t + 2.5, 1.2, n[0] - (n[0] > 47 ? 12 : 0) + (b % 2 ? 7 : 0), 0.55); }
      if (!last) [[0, 1], [0.75, 3], [1.5, 2], [2, 4], [2.75, 3], [3.5, 2]].forEach(([o, k], j) => put('marimba', t + o, 0.5, n[k], j ? 0.5 : 0.7, { pan: -0.3 }));
      else [1, 2, 3, 4].forEach((k, j) => put('marimba', t + j * 0.5, 1, n[k], 0.5, { pan: -0.3 }));
      if (b >= 4 && !last) { for (let e = 0; e < 8; e++) put('shaker', t + e * 0.5 + (e % 2 ? 0.04 : 0), 0.1, 60, e % 2 ? 0.75 : 0.4, { pan: 0.35 }); put('hand', t, 0.3, 60, 0.6, { pan: 0.1 }); put('hand', t + 2.5, 0.3, 60, 0.4, { pan: 0.1 }); }
    });
    line('flute', 8, [[1.5, 69], [0.5, 74], [2, 76], [1, 78], [0.5, 76], [0.5, 74], [2, 71], [1, null], [0.5, 74], [0.5, 76], [1, 78], [1, 81], [3, 76], [1, null],
      [1.5, 78], [0.5, 81], [2, 83], [1, 81], [0.5, 78], [0.5, 76], [2, 73], [1, 71], [1, 74], [1.5, 76], [0.5, 74], [3, 74]], 0.8, { pan: 0.05 });
    line('kalimba', 22, [[0.5, 81], [0.5, 83], [1, 78]], 0.6, { pan: 0.35 });
    line('kalimba', 40, [[0.5, 78], [0.5, 81], [1, 83], [0.5, 81], [0.5, 78], [1, 74], [0.5, 76], [0.5, 78], [1, 81], [2, 73], [0.5, 76], [0.5, 78], [1, 81], [0.5, 85], [0.5, 81], [1, 78], [1, 74], [1, 78], [2, 71]], 0.75, { pan: 0.25 });
    line('flute', 56, [[1, 71], [1, 74], [1.5, 78], [0.5, 76], [2.5, 76], [0.5, 73], [1, 76], [1.5, 74], [0.5, 76], [5, 78]], 0.75, { pan: 0.05 });
    [74, 78, 81, 86].forEach((m, j) => put('kalimba', 69 + j * 0.5, 2, m, 0.5, { pan: 0.3 }));
    return song(60, 2.2, { pad: 0.4, bass: 0.36, marimba: 0.95, flute: 0.58, kalimba: 0.85, shaker: 0.6, hand: 0.8 }, S.notes, { plays: { hand: 'hand drum' } });          // (on drawn instruments: the game's maker likes this flute, MI-127)
  },
  // NIGHT: E minor, a slow waltz at 84. Fingerpicked guitar, a cello has the tune, a violin answers it.
  night() {
    const S = sheet(84, 21), { put, line } = S;
    const ch = { Em: [40, 47, 55, 59, 64], C: [36, 48, 55, 59, 64], G: [43, 50, 55, 59, 62], D: [38, 50, 57, 62, 64], Am: [45, 52, 57, 60, 69], B: [47, 54, 57, 59, 63], E9: [40, 47, 54, 59, 67] };
    const bars = ['Em', 'C', 'Em', 'C', 'G', 'D', 'Em', 'C', 'Am', 'B', 'G', 'D', 'C', 'G', 'Am', 'Em', 'C', 'D', 'Em', 'C', 'G', 'D', 'C', 'B', 'Em', 'E9'];
    bars.forEach((c, b) => {
      const n = ch[c], t = b * 3, last = b === bars.length - 1;
      put('guitar', t, 2.5, n[0] + 0, 0.8, { pan: -0.15 });
      (b % 2 ? [2, 3, 4, 3, 1] : [1, 2, 3, 4, 2]).forEach((k, j) => put('guitar', t + (j + 1) * 0.5 * (last ? 1.2 : 1), 1, n[k], j === 1 ? 0.55 : 0.45, { pan: -0.15 }));
      if (b >= 2) for (const m of n.slice(2, 4)) put('pad', t, 3.1, m, 0.6, { pan: m % 2 ? 0.4 : -0.4 });
    });
    const T = 0.75;
    line('cello', 6, [[2, 59], [1, 55], [2, 52], [1, null], [1, 55], [1, 57], [1, 59], [2, 57], [1, 54], [3, 55], [3, null],
      [2, 60], [1, 59], [1.5, 57], [1.5, 54], [2, 59], [1, 55], [3, 57]], T, { pan: 0.1 });
    line('violin', 36, [[1, 76], [1, 79], [1, 76], [2, 74], [1, 71], [1, 72], [1, 76], [1, 72], [3, 71], [1, 76], [1, 79], [1, 83], [2, 81], [1, 78]], 0.5, { pan: 0.35 });
    line('cello', 54, [[2, 59], [1, 55], [2, 52], [1, null], [1, 55], [1, 57], [1, 59], [1.5, 62], [1.5, 57], [2, 55], [1, 52], [1.5, 54], [1.5, 51], [5, 52]], T * 0.95, { pan: 0.1 });
    for (const e of S.notes) Object.assign(e, e.part === 'guitar' ? { len: 2.6 } : e.part === 'pad' ? { v: e.v * 0.6 } : e.part === 'cello' ? { len: e.len * 1.05, pan: 0.08 } : { len: e.len * 1.05, v: e.v * 0.9, pan: 0.3 });
    // (a string of the guitar or a note under it a half step from the tune while both sound: it takes the tune's own note)
    const tune = S.notes.filter((e) => e.part === 'cello' || e.part === 'violin'); for (const e of S.notes) if (e.part === 'guitar' || e.part === 'pad') for (const t of tune) if (Math.min(e.at + Math.min(e.len, 1.6), t.at + t.len) - Math.max(e.at, t.at) > 0.12 && Math.abs(e.m - t.m) === 1) { e.m = t.m; break; }
    return song(60, 2.6, { guitar: 0.52, pad: 0.68, cello: 1.55, violin: 1.6 }, S.notes);
  },
  // STALKED: something behind you. A low drone on D, a heart, and three falling notes that never settle.
  stalked() {
    const S = sheet(60, 33), { put, r } = S;   // (a beat is a second)
    for (const [t, len, m] of [[0, 14, 38], [12, 13, 38], [24, 12, 39], [35, 12, 38], [46, 12, 38]]) put('drone', t, len, m, 0.9);
    put('drone', 24, 12, 45, 0.4); put('drone', 46, 11, 44, 0.45);
    // the heart: two knocks, unevenly spaced, nearer and quicker toward 45 s, then gone
    let t = 5; while (t < 46) { const k = t / 46; put('heart', t, 0.3, 60, 0.45 + 0.5 * k); put('heart', t + 0.36 - 0.08 * k, 0.3, 60, 0.3 + 0.4 * k); t += 3.6 - 2.1 * k + (r() - 0.5) * 0.4; }
    put('heart', 54, 0.3, 60, 0.4); put('heart', 54.4, 0.3, 60, 0.25);
    // claws on wood: a few quick clicks from one side, then from the other
    for (const [at, n, pan] of [[8.6, 3, -0.7], [17.2, 2, 0.7], [22.5, 4, 0.5], [31, 3, -0.6], [38.4, 5, 0.75], [43.2, 4, -0.75], [51.5, 2, 0.3]]) for (let j = 0; j < n; j++) put('tap', at + j * (0.13 + 0.05 * r()), 0.1, 60, 0.4 + 0.12 * j, { pan });
    // the three notes: D, down to A flat, G
    for (const [at, v] of [[10, 0.5], [20, 0.6], [33, 0.75], [48, 0.6]]) { put('motif', at, 1.7, 50, v * 0.7); put('motif', at + 1.9, 1.5, 44, v * 0.8); put('motif', at + 3.5, 3, 43, v); }
    // strings a half step apart, high, coming up out of nothing
    for (const [at, len, m, v] of [[14, 6, 74, 0.45], [15, 5, 75, 0.4], [26, 6, 77, 0.5], [27, 6, 78, 0.5], [36, 9, 80, 0.55], [37, 8, 81, 0.6], [39, 6, 86, 0.45]]) put('strings', at, len, m, v, { pan: m % 2 ? 0.5 : -0.5 });
    for (const [at, m, pan] of [[2, 70, 0.5], [18, 65, -0.5], [30, 73, 0.4], [41, 68, -0.4], [50, 63, 0.2]]) put('metal', at, 4, m, 0.6, { pan });
    for (const [at, pan] of [[23.8, -0.6], [34.5, 0.6], [46.4, 0]]) put('breath', at, 2, 60, 0.7, { pan });
    // under the drone low strings that lean on it, and one great drum far off
    for (const [at, len, m] of [[10, 6, 38], [20, 6, 38], [33, 7, 39], [48, 7, 38]]) S.notes.push({ part: 'lows', at, len, m, v: 0.8, pan: -0.2 }); for (const at of [13.5, 23.5, 36.5, 51.5]) S.notes.push({ part: 'taiko', at, len: 1, m: 60, v: 0.8, pan: 0 });
    return song(60, 4, { drone: 0.18, heart: 0.8, tap: 1.3, motif: 1.1, strings: 0.53, metal: 0.45, breath: 1.2, lows: 0.75, taiko: 0.52 }, S.notes);
  },
  // CHASE: D minor with a flat second, 150, leaning 3+3+2. Drums, short low strings, low brass.
  chase() {
    const S = sheet(150, 55), { put, line } = S;
    const riff = [38, 38, 45, 38, 39, 38, 44, 41], up = (k) => riff.map((m) => m + k);
    const roots = [0, 0, 0, 0, 0, 0, 3, 3, 0, 0, -2, 1, 3, 3, 3, 3, 5, 5, 6, 6, null, null, null, null, 0, 0, 3, 3, 5, 5, 6, 6, 0, 0, 1, null];
    roots.forEach((k, b) => {
      const t = b * 4, acc = [0, 3, 6];
      if (k != null) up(k).forEach((m, e) => put('low', t + e * 0.5, 0.4, m, acc.includes(e) ? 0.95 : 0.6, { pan: e % 2 ? 0.25 : -0.25 }));
      if (b === 35) return;
      const quiet = b >= 20 && b < 24;
      if (b >= 2 || quiet) for (const a of acc) put('big', t + a * 0.5, 0.5, 60, a ? 0.7 : 0.95, { tight: true });
      if (b >= 4) for (let e = 0; e < 16; e++) { const v = [0, 0.3, 0.45, 0.3, 0.6, 0.3, 0, 0.35, 0.5, 0.3, 0.7, 0.35, 0, 0.4, 0.75, 0.45][e]; if (v && !(quiet && e % 2)) put('tom', t + e * 0.25, 0.2, 60, v * (b >= 24 ? 1 : 0.85), { pan: (e % 4 - 1.5) * 0.3 }); }
      if (b >= 8) for (let e = 0; e < 8; e++) put('tap', t + e * 0.5 + 0.25, 0.1, 60, e % 2 ? 0.5 : 0.3, { pan: 0.5 });
      if (b % 8 === 7) for (let e = 0; e < 8; e++) put('tom', t + 2 + e * 0.25, 0.2, 60, 0.45 + 0.07 * e, { pan: 0 });
    });
    // the brass: a climbing call, each time a little higher
    const call = (b, k, v) => line('brass', b * 4, [[1.5, 50 + k], [1.5, 51 + k], [4, 56 + k], [1, null], [1.5, 50 + k], [1.5, 57 + k], [4, 56 + k]], v);
    call(4, 0, 0.7); call(8, 0, 0.8); call(12, 3, 0.85); call(16, 5, 0.95); call(24, 0, 0.9); call(28, 5, 1);
    for (const [b, len, m] of [[12, 15, 74], [12, 15, 77], [16, 8, 79], [18, 8, 80], [24, 15, 74], [28, 8, 79], [30, 8, 81], [30, 8, 82]]) put('strings', b * 4, len, m, 0.6, { pan: m % 2 ? 0.5 : -0.5 });
    put('breath', 82, 3, 60, 0.9, { pan: -0.5 }); put('breath', 89, 3, 60, 1, { pan: 0.5 });
    for (const m of [38, 44, 50, 51]) put('brass', 140, 3, m, 0.75, { tight: true }); put('big', 140, 1, 60, 1, { tight: true });
    // (the horns again an octave under themselves)
    for (const e of S.notes.filter((e) => e.part === 'brass')) S.notes.push({ ...e, m: e.m - 12, v: e.v * 0.7, pan: -0.25 });
    return song(60, 2.6, { low: 0.32, big: 0.45, tom: 0.24, tap: 1.2, brass: 0.72, strings: 0.57, breath: 0.6 }, S.notes, { loop: 57.6 });          // (36 bars: round again on the beat)
  },
};
