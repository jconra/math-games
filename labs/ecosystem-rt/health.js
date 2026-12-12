// WHAT GOES WRONG WITH AN ANIMAL: injuries, one catching sickness, and one load of parasites.
// The game's maker: "an Ankylosaurus attack would probably cause broken bones (like leg or jaw). But a Triceratops
// would likely cause bleeding, which could heal easier. A broken jaw or leg might lead to starvation ... Maybe even
// thinking about things like parasites and disease. Like a large herd might be more susceptible to an outbreak."
//   INJURIES by what struck (each weapon's shares are in species.js): a bleeding wound drains health until it clots,
//   faster when running, and may get infected; a broken leg limps for days and may mend badly into a lasting limp;
//   a broken jaw can hardly eat; broken ribs cut its breath; horns, spikes and claws can break off and never regrow
//   (teeth do); an infected wound is fought off by immunity, or it kills. Injuries weaken rather than kill: the
//   survivor of a fight may still starve or be caught, and many carry old healed injuries (as the fossils show).
//   SICKNESS passes between animals close together, at shared water, and from an infected carcass; it starts now and
//   then in a crowd, runs faster through big crowded herds and in the wet season, and leaves survivors immune for a
//   while. PARASITES build up on ground where animals crowd and stay, take a share of every meal and slow their host;
//   immunity keeps them down, and moving on leaves them behind.
// Every number is in the cost table (costs.js, "Injuries", "Sickness", "Parasites").
// THE REAL-TIME LAB'S CLOCKS: bleeding, clotting and an infected wound are the body's, on the DAY clock (daily, once a day);
// broken bones mending, the catching sickness and parasites are on the LIFE clock (lifeDay, each twentieth of a year: the old
// lab's day of a 20-day year), so a sickness or a broken leg lasts the same share of a life as it did.
import { G } from './traits.js?v=10';
import { SPECIES, WEAPONS } from './species.js?v=10';
import { TPD, TPY, DPY, DAY_SECS } from './world.js?v=10';
import { fitMass } from './animals.js?v=10';
import { die, hookHealth, SICKNESS, INFECTED } from './behaviour.js?v=10';

const CONTACT = 20, BUCKET = 64;

// (how its injuries, sickness and parasites hold it back right now)
export function hold(sim, a) {
  const T = sim.T;
  a.slow = (a.leg > 0 ? T.legSlow : 1) * (a.limp > 0 ? T.limpSlow : 1) * (1 - 0.4 * a.wound) * (a.sick > 0 ? T.sickSlow : 1) * (1 - T.wormSlow * a.worms);
  a.eatK = (a.jaw > 0 ? T.jawEat : 1) * (1 - 0.3 * a.wound) * (a.sick > 0 ? T.sickEat : 1);
  a.windK = a.ribs > 0 ? T.ribWind : 1;
}
// (one injury of a kind: 'bleed', 'leg', 'jaw', 'ribs'; `dmg` the share of health the blow took)
export function injure(sim, b, kind, dmg = 0.1) {
  const T = sim.T;
  // (bleeding: a share of its health a day; a bone: twentieths of a year to mend)
  if (kind === 'bleed') b.bleed += T.bleedDay * (0.5 + 5 * dmg);
  else if (kind === 'leg') b.leg = T.legYears * 20;
  else if (kind === 'jaw') b.jaw = T.jawYears * 20;
  else if (kind === 'ribs') b.ribs = T.ribYears * 20;
  b.scars++; hold(sim, b);
}
// ---- a blow has landed: what it leaves behind depends on the weapon ----
function onBlow(sim, a, b, dmg, contest) {
  const T = sim.T, rng = sim.rng, weapon = WEAPONS[SPECIES[a.k].weapon];
  // a hard blow always injures, a light one sometimes
  if (rng.next() < Math.min(1, dmg / T.injuryAt)) {
    let r = rng.next();
    for (const kind in weapon.deals) { r -= weapon.deals[kind]; if (r < 0) { injure(sim, b, kind, dmg); break; } }
  }
  // horns, spikes and claws can break off in the blow, for good; teeth grow back
  if (weapon.lost && !a.lostWeapon && rng.next() < T.loseWeapon * (contest ? 3 : 1)) { a.lostWeapon = 1; fitMass(sim, a); }
}
// ---- catching the sickness ----
export function sicken(sim, a) {
  if (a.sick > 0 || sim.tick < a.immuneUntil) return false;
  a.sick = sim.T.sickYears * 20 * (1.3 - 0.6 * a.g[G.immunity]); hold(sim, a);   // (twentieths of a year)
  sim.lines[a.lin].sickEver++;
  return true;
}
const wetK = (sim) => 1 + sim.T.wetSpread * sim.world.wetNow;
// (once a drink: the sick foul the water, the healthy may catch it there)
function drinkAt(sim, a) {
  const w = sim.world, c = w.water().near[a.cell]; if (c < 0) return;
  if (a.sick > 0) { if (w.germ[c] < 3) { if (w.germ[c] === 0) sim.germCells.push(c); w.germ[c] += 0.25; } }
  else if (w.germ[c] > 0 && sim.rng.next() < sim.T.waterCatch * Math.min(1, w.germ[c]) * wetK(sim) * (1 - sim.T.immuneBlock * a.g[G.immunity])) sicken(sim, a);
}
// (a meal at a sick carcass: the chance a meal, about half a minute, spread over the seconds it feeds)
function feedAt(sim, a, c, dt = 30) { if (c.sick && a.sick === 0 && sim.rng.next() < sim.T.carcassCatch * Math.min(1, dt / 30) * (1 - sim.T.immuneBlock * a.g[G.immunity])) sicken(sim, a); }

// ---- once a day for each animal (DAY clock): wounds clot, and an infected one is fought off or festers ----
function daily(sim, a) {
  const T = sim.T, rng = sim.rng, g = a.g, mend = 0.5 + g[G.healing];
  if (a.bleed > 0) {
    // a bleeding wound clots; while it is open it may get infected
    a.bleed *= 1 - Math.min(0.95, T.clot * mend); if (a.bleed < T.bleedDay * 0.1) a.bleed = 0;
    if (a.wound === 0 && rng.next() < T.infectChance * (1 - g[G.immunity])) a.wound = 0.3;
  }
  if (a.wound > 0) {
    // an infected wound: immunity fights it off, or it gets worse
    if (rng.next() < T.fightOff * (0.2 + g[G.immunity])) { a.wound -= 0.3; if (a.wound < 0.05) a.wound = 0; } else a.wound = Math.min(1, a.wound + 0.15);
    a.health -= T.feverDrain * a.wound; if (a.health <= 0) { die(sim, a, INFECTED); return; }
  }
  hold(sim, a);
}
// ---- each twentieth of a year for each animal (LIFE clock): bones mend, the sick pass it on and get better or worse, parasites come and go ----
function lifeDay(sim, a) {
  const T = sim.T, rng = sim.rng, g = a.g, mend = 0.5 + g[G.healing], tick = sim.tick, w = sim.world;
  if (a.leg > 0) { a.leg -= mend; if (a.leg <= 0) { a.leg = 0; if (rng.next() < T.badHeal * (1 - g[G.healing])) a.limp = 1; } }
  if (a.jaw > 0) { a.jaw -= mend; if (a.jaw < 0) a.jaw = 0; }
  if (a.ribs > 0) { a.ribs -= mend; if (a.ribs < 0) a.ribs = 0; }
  if (a.sick > 0) {
    // the sick pass it to those close by: more of them in a crowd, more easily in the wet season, less to another kind
    const A = sim.animals, gr = sim.grid, k = T.catchChance / 20 * wetK(sim);
    const bx0 = Math.max(0, ((a.x - CONTACT) / BUCKET) | 0), bx1 = Math.min(gr.gw - 1, ((a.x + CONTACT) / BUCKET) | 0), by0 = Math.max(0, ((a.y - CONTACT) / BUCKET) | 0), by1 = Math.min(gr.gh - 1, ((a.y + CONTACT) / BUCKET) | 0);
    for (let by = by0; by <= by1; by++) for (let bx = bx0; bx <= bx1; bx++) for (let j = gr.head[by * gr.gw + bx]; j >= 0; j = gr.next[j]) {
      const b = A[j]; if (b === undefined || b === a || !b.alive || b.sick > 0 || tick < b.immuneUntil) continue;
      const dx = b.x - a.x, dy = b.y - a.y; if (dx * dx + dy * dy > CONTACT * CONTACT) continue;
      if (rng.next() < k * (b.lin === a.lin ? 1 : T.crossKind) * (1 - T.immuneBlock * b.g[G.immunity])) sicken(sim, b);
    }
    a.health -= T.sickHarm / 20 * (1.3 - g[G.immunity]); if (a.health <= 0) { die(sim, a, SICKNESS); return; }
    a.sick -= 1; if (a.sick <= 0) { a.sick = 0; a.immuneUntil = tick + Math.round(T.immuneYears * TPY); }
  } else if (a.herdN > 8 && tick >= a.immuneUntil && rng.next() < T.spark / 20 * Math.min(1, a.herdN / 40) * wetK(sim)) {
    // now and then it starts from nowhere, in a crowd
    if (sicken(sim, a)) sim.lines[a.lin].sparks++;
  }
  // parasites: picked up from fouled ground, kept down by immunity
  const c = a.cell; w.dung[c] += Math.sqrt(a.m / 400);
  const foul = w.dung[c] / T.dungFull;
  a.worms += T.wormGain / 20 * (foul > 1 ? 1 : foul) * (1 - T.wormBlock * g[G.immunity]) * (1 - a.worms) - T.wormClear / 20 * (0.2 + g[G.immunity]) * a.worms;
  if (a.worms < 0) a.worms = 0;
  hold(sim, a);
}
// ---- each twentieth of a year for the land (LIFE clock): fouled ground and dirty water clean themselves, faster in the dry season's sun ----
export function healthDay(sim) {
  const w = sim.world, T = sim.T, keep = 1 - Math.min(0.9, T.dungFade / 20 * (1.5 - w.wetNow)), dung = w.dung;
  for (let c = 0; c < w.N; c++) if (dung[c] > 0) { dung[c] *= keep; if (dung[c] < 0.01) dung[c] = 0; }
  const cells = sim.germCells; let k = 0;
  for (let i = 0; i < cells.length; i++) { const c = cells[i]; w.germ[c] *= 0.6; if (w.germ[c] < 0.05) w.germ[c] = 0; else cells[k++] = c; }
  cells.length = k;
  // the news: an outbreak is told when it takes hold in a species and when it has burned out
  for (const ln of sim.lines) ln.sickNow = 0;
  for (const a of sim.animals) if (a.sick > 0) sim.lines[a.lin].sickNow++;
  for (const ln of sim.lines) {
    if (!ln.outbreak && ln.sickNow >= 8 && ln.sickNow >= ln.n * 0.03) { ln.outbreak = true; ln.outbreaks++; ln.outbreakDead = ln.deaths[SICKNESS]; sim.note('Sickness is spreading among the ' + ln.name + 's'); }
    else if (ln.outbreak && ln.sickNow === 0) { ln.outbreak = false; sim.note('The sickness among the ' + ln.name + 's has burned out: ' + (ln.deaths[SICKNESS] - ln.outbreakDead) + ' died of it'); }
  }
}
hookHealth({ drinkAt, feedAt, onBlow, daily, lifeDay });
export { onBlow as blow, daily as healthOf };
