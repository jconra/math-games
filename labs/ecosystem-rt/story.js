// LIFE STORIES (round six). The game's maker: "For the ecosystem sim to be interesting I feel like you kind of need to be
// able to track the big dinosaurs and the herds. If there are hundreds or thousands of them then you can't really follow
// their story." Every animal gets a name (from its number, so the same animal always has the same name) and keeps a short
// story: where it hatched, its mates, its clutches and young, its fights and contests, its kills, its grounds, and how it
// died. behaviour.js tells the story as things happen; nothing here changes what any animal does.
export const EV = { BORN: 0, MATED: 1, LAID: 2, HATCHED: 3, STRUCK: 4, HIT: 5, KILL: 6, CONTEST_WON: 7, CONTEST_LOST: 8, GROUND: 9, LOST_GROUND: 10, LEFT: 11, TAKEDOWN: 12, TD_JOIN: 13, DIED: 14, WARNED: 15, SPARED: 16, MOVED_OFF: 17, AMBUSHED: 18, TO_GROUND: 19, STOOD: 20, RAN: 21,
  // (round thirteen: the turtle comes ashore to nest; a hatchling reaches the sea; a land animal bitten from the sea runs out of the water)
  ASHORE: 22, TO_SEA: 23, SEA_BIT: 24 };
const MOST = 28;   // (a story keeps its first line and its latest ones)

export function tell(sim, a, code, x = 0, y = 0, z = 0) {
  const s = a.story || (a.story = []);
  // (a fight is one line, not a line a blow: the same two animals within a short while are the same fight)
  if ((code === EV.STRUCK || code === EV.HIT) && s.length) { const l = s[s.length - 1]; if ((l[1] === EV.STRUCK || l[1] === EV.HIT) && l[4] === z && sim.tick - l[0] < 40) return; }
  s.push([sim.tick, code, x, y, z]);
  if (s.length > MOST) s.splice(1, 1);
}

// (a name from its number: two or three syllables, the same every time)
const A = ['Ka', 'Ru', 'Ta', 'Mo', 'Ze', 'Li', 'Vo', 'Sa', 'Ni', 'Do', 'Fe', 'Gu', 'Ha', 'Jo', 'Ki', 'Lu', 'Ma', 'No', 'Pe', 'Ri', 'Bo', 'Da', 'Ei', 'Ko'];
const B = ['ra', 'n', 'k', 'la', 'th', 'mi', 'ro', 'x', 'sa', 'do', 'ne', 'ka', 'li', 'r', 'ta', 'vo', 'ga', 'm'];
const C = ['a', 'o', 'ek', 'is', 'un', 'el', 'ar', 'iq'];
export function nameOf(id) {
  let h = Math.imul(id | 0, 2654435761) >>> 0; h = (h ^ (h >>> 15)) >>> 0; h = Math.imul(h, 2246822519) >>> 0; h = (h ^ (h >>> 13)) >>> 0;
  return A[h % A.length] + B[(h >>> 5) % B.length] + ((h >>> 10) % 3 === 0 ? C[(h >>> 12) % C.length] : '');
}

// (the story as plain lines, for the Animal window: `kindName(k)` names a kind, `causes` the causes of death, `days` turns steps to words)
export function storyLines(st, { kindName, causes, when }) {
  const out = [], who = (id) => nameOf(id);
  for (const [t, code, x, y, z] of st || []) {
    let s = '';
    switch (code) {
      case EV.BORN: s = 'hatched' + (z ? ' to ' + who(z) : '') + (y ? ' at its kind\'s breeding ground' : ''); break;
      case EV.MATED: s = (x === 1 ? 'found a mate on the way to its breeding ground: ' : 'mated with ') + who(z) + (x === 2 ? ' at the breeding ground' : ''); break;
      case EV.LAID: s = 'laid ' + x + ' egg' + (x === 1 ? '' : 's') + (y ? ' at the breeding ground' : ''); break;
      case EV.HATCHED: s = x + ' of her young hatched'; break;
      case EV.STRUCK: s = 'was struck by ' + who(z) + ', a ' + kindName(x) + (y ? ', which was after it' : ''); break;
      case EV.HIT: s = 'struck ' + who(z) + ', a ' + kindName(x) + (y ? ' it was hunting' : ''); break;
      case EV.KILL: s = 'killed ' + (y & 1 ? 'a young ' : 'a ') + kindName(x) + ' (' + who(z) + ')' + (y & 2 ? ' by night' : ''); break;
      case EV.AMBUSHED: s = 'sprang from an ambush by the water on ' + who(z) + ', a ' + (y ? 'young ' : '') + kindName(x); break;
      case EV.MOVED_OFF: s = 'moved off with its herd after one of them was killed'; break;
      case EV.TO_GROUND: s = x === 2 ? 'found no mate near, and set out for where it was born to find one' : x === 1 ? 'found no mate near, and set out for where it remembers seeing the most mates' : 'found no mate near, and set out for its kind\'s breeding ground'; break;
      case EV.STOOD: s = (y ? 'stood with a mother of its herd against ' : 'stood at its young one\'s side and faced ') + who(z) + ', a ' + kindName(x); break;
      case EV.ASHORE: s = 'came ashore on the beach to dig her nest'; break;
      case EV.TO_SEA: s = 'ran down the sand from its nest and reached the sea'; break;
      case EV.SEA_BIT: s = 'was bitten in the shallows by ' + who(z) + ', a ' + kindName(x) + ', and ran out of the water'; break;
      case EV.RAN: s = 'sized up ' + who(z) + ', a ' + kindName(x) + ', after its young, saw no chance, and ran'; break;
      case EV.CONTEST_WON: s = 'won a contest with ' + who(z) + (x ? ' after a fight' : ' at the show'); break;
      case EV.CONTEST_LOST: s = 'lost a contest to ' + who(z) + (x ? ' after a fight' : ' at the show') + ', and gave way'; break;
      case EV.GROUND: s = 'took a ground of its own'; break;
      case EV.LOST_GROUND: s = 'lost its ground to ' + who(z); break;
      case EV.LEFT: s = 'left home to find ground of its own'; break;
      case EV.TAKEDOWN: s = 'led its pack to take down ' + who(z) + ', a ' + (y ? 'young ' : '') + kindName(x); break;
      case EV.TD_JOIN: s = 'joined its pack\'s takedown of ' + who(z) + ', a ' + kindName(x); break;
      case EV.WARNED: s = 'warned off ' + who(z) + ', a ' + kindName(x) + ', with a show'; break;
      case EV.SPARED: s = 'nearly died of ' + causes[x] + ', and was spared (Fewer means less death)'; break;
      case EV.DIED: s = 'died of ' + causes[x] + (y >= 0 ? ' (' + kindName(y) + ' ' + who(z) + ')' : ''); break;
      default: continue;
    }
    out.push(when(t) + ': ' + s);
  }
  return out;
}
