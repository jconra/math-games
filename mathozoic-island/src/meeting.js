// THE TALK ROUND THE TABLE before the experiment: four short lines, no more, because the slides have said the rest (slides.js). The game's maker: "I
// dont think we need a lot of dialog if the information is mostly on the projector screen." The lines are the recorded script's, in its order and by the people it
// names; no words are written on the screen. Whoever speaks moves their hands and is looked at, the others turn to them each in their own time and nod.
// EACH LINE IS A SOUND BY ITS SHORT NAME (sounds.js; the Sound Lab's dino project): played from the speaker's mouth on the frame their turn begins, and the
// turn lasts as long as the line and a breath. A page whose copy has not got a line gives its turn the length it was recorded at, and is silent.
//   makeMeeting({ lineSecs(name) -> seconds or null })  .secs: how long it all is; .at(t) -> { i, beat, into } or null before it, and at the end
//   turnsTo(id, at) -> whom that person looks at just now, and what they do: { look, do: 'speak' | 'listen' | 'ready' }
export const SEATED = ['s1', 's2', 's3', 's4', 's5'];
// (who speaks, to whom ('all': round the table), for how long, seconds; ready: a hand up and a nod, for a talk that wants it. The game's maker chose the
// voices: "B: George leads, Bella reports". So s1, the oldest at the table, a man, is the head researcher, and s2, a younger woman, has the machine in hand)
export const TALK = [
  { who: 's1', to: 'all', secs: 0.96, line: 'everyone ready', says: 'Is everyone ready?' },
  { who: 's2', to: 's1', secs: 1.53, line: 'capacitors', says: 'Capacitors are charged.' },
  { who: 's2', to: 's1', secs: 1.26, line: 'cooling', says: 'Cooling is holding.' },
  { who: 'partner', to: 'you', secs: 1.9, line: 'were ready', says: "We're ready. Let's go." },
];
// seconds: LEAD before the first of them (you are still rising from your seat); GAP between one line and the next; LAST after the last, before you set off
export const LEAD = 1.3, GAP = 0.9, LAST = 0.15;
export function makeMeeting({ talk = TALK, lineSecs = () => null } = {}) {
  let t = LEAD; const beats = talk.map((b, i) => { const L = b.line ? lineSecs(b.line) : null, said = L || b.secs, secs = said + (i < talk.length - 1 ? GAP : LAST), q = { ...b, i, from: t, said, secs, recorded: !!L }; t += secs; return q; });
  return { beats, secs: t, at(time) { for (const b of beats) if (time >= b.from && time < b.from + b.secs) return { i: b.i, beat: b, into: time - b.from }; return null; } };
}
// each person's own small lateness in turning to a new speaker, so no two heads turn together (seconds)
export const LATE = { partner: 0.18, s1: 0.42, s2: 0.2, s3: 0.66, s4: 0.3, s5: 0.52 };
// what one person does at this moment of the talk: `now` as makeMeeting.at gives it, `last` the beat before
export function turnsTo(id, now, last = null) {
  if (!now) return { look: id === 'partner' ? 'you' : 'partner', do: null };
  const { beat, into } = now;
  if (beat.who === id) {
    if (beat.ready) return { look: beat.to, do: 'ready' };
    // (to all: round the table, a while on each)
    if (beat.to === 'all') { const round = [...SEATED, 'partner', 'you'].filter((q) => q !== id); return { look: round[(now.i * 2 + 1 + 2 * Math.floor(into / 0.8)) % round.length], do: into < beat.said ? 'speak' : null }; }
    return { look: beat.to, do: into < beat.said ? 'speak' : null };
  }
  const late = LATE[id] ?? 0.4, before = into < late && last ? last : beat;
  if (beat.who === 'partner' && beat.to === 'you' && id !== 'partner') return { look: into < late ? 'partner' : 'you', do: null };
  // (the last ones: your partner looks at whoever is saying they are ready; the others watch your partner)
  if (before.ready && id !== 'partner') return { look: 'partner', do: 'listen' };
  return { look: before.who === id ? before.to : before.who, do: 'listen' };
}
