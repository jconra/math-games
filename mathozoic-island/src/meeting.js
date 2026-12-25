// THE TALK ROUND THE TABLE before the experiment: who speaks when, to whom, and then everyone says they are ready. Nobody's words have
// been recorded yet (a question to the game's maker is open), so it must read with no voices: whoever speaks moves their hands and is
// looked at, the others turn to them each in their own time and nod; at the end your partner looks round the table and each in turn
// raises a hand and nods. No words are written on the screen.
// A LINE RECORDED LATER IS DROPPED IN BY NAME: each beat has a `line`; when the Sound Lab's dino project has a patch of that name
// (`DINO — TALK 1` and so on), it is played from that person as the beat begins, and the beat lasts as long as the line does.
//   makeMeeting({ lineSecs(name) -> seconds or null })  .secs: how long it all is; .at(t) -> { i, beat, into } or null at the end
//   turnsTo(id, at) -> whom that person looks at just now, and what they do: { look, do: 'speak' | 'listen' | 'ready' }
export const LINES = (n) => `DINO — TALK ${n}`;
export const SEATED = ['s1', 's2', 's3', 's4', 's5'];
// (who speaks, to whom ('all': round the table), for how long, seconds; ready: a hand up and a nod)
export const TALK = [
  { who: 'partner', to: 'all', secs: 4.4, line: LINES(1) },
  { who: 's2', to: 'partner', secs: 2.8, line: LINES(2) },
  { who: 'partner', to: 's2', secs: 2.2, line: LINES(3) },
  { who: 's4', to: 's1', secs: 2.6, line: LINES(4) },
  { who: 's1', to: 's4', secs: 2.0, line: LINES(5) },
  { who: 'partner', to: 'all', secs: 1.9, line: LINES(6) },
  { who: 's1', to: 'partner', secs: 0.9, line: LINES(7), ready: true },
  { who: 's4', to: 'partner', secs: 0.8, line: LINES(8), ready: true },
  { who: 's2', to: 'partner', secs: 1.0, line: LINES(9), ready: true },
  { who: 's5', to: 'partner', secs: 0.8, line: LINES(10), ready: true },
  { who: 's3', to: 'partner', secs: 1.0, line: LINES(11), ready: true },
  { who: 'partner', to: 'you', secs: 0.9, line: null },
];
export const GAP = 0.35;                                    // (between one speaker and the next, after a recorded line)
export function makeMeeting({ talk = TALK, lineSecs = () => null } = {}) {
  let t = 0; const beats = talk.map((b, i) => { const L = b.line ? lineSecs(b.line) : null, secs = L ? L + GAP : b.secs, q = { ...b, i, from: t, secs, recorded: !!L }; t += secs; return q; });
  return { beats, secs: t, at(time) { for (const b of beats) if (time >= b.from && time < b.from + b.secs) return { i: b.i, beat: b, into: time - b.from }; return null; } };
}
// each person's own small lateness in turning to a new speaker, so no two heads turn together (seconds)
export const LATE = { partner: 0.18, s1: 0.42, s2: 0.2, s3: 0.66, s4: 0.3, s5: 0.52 };
// what one person does at this moment of the talk: `now` as makeMeeting.at gives it, `last` the beat before
export function turnsTo(id, now, last = null) {
  if (!now) return { look: 'partner', do: null };
  const { beat, into } = now;
  if (beat.who === id) {
    if (beat.ready) return { look: beat.to, do: 'ready' };
    // (to all: round the table, a while on each)
    if (beat.to === 'all') return { look: SEATED[(beat.i * 2 + Math.floor(into / 1.15)) % SEATED.length], do: 'speak' };
    return { look: beat.to, do: 'speak' };
  }
  const late = LATE[id] ?? 0.4, before = into < late && last ? last : beat;
  if (beat.who === 'partner' && beat.to === 'you' && id !== 'partner') return { look: into < late ? 'partner' : 'you', do: null };
  // (the last ones: your partner looks at whoever is saying they are ready; the others watch your partner)
  if (before.ready && id !== 'partner') return { look: 'partner', do: 'listen' };
  return { look: before.who === id ? before.to : before.who, do: 'listen' };
}
