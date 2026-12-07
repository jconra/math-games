// THE RUN LOG: one row a year for each kind of animal the run started with, so that a run can be read afterwards:
// how many there were, what they died of and at what age, what every gene averaged, how the hunts went and what
// stopped a hungry hunter from hunting, what they ate against what they needed, where they stood and how far they
// walked. behaviour.js counts as things happen (sim.tally, one per kind); once a year the counts become a row here.
// The lab's Run log window charts any column; the batch runner writes one file a run (logCsv) and a summary.
import { SPECIES } from './species.js?v=10';
import { TRAITS, NT } from './traits.js?v=10';
import { TPY } from './world.js?v=10';

export const CAUSE_KEYS = ['old_age', 'hunger', 'thirst', 'hunter', 'fight', 'sickness', 'infected_wound', 'bleeding', 'removed'];
const CAUSE_WORDS = ['old age', 'hunger', 'thirst', 'caught by a hunter', 'killed in a fight', 'sickness', 'an infected wound', 'bleeding', 'removed by hand'];
export const BANDS = ['young', 'grown', 'old'];
// (how a hunt ended)
export const END_KILL = 0, END_BREATH = 1, END_AWAY = 2, END_DRIVEN = 3, END_BROKE = 4;
const END_KEYS = ['kill', 'out_of_breath', 'prey_got_away', 'hurt_or_driven_off', 'broke_off'];
const END_WORDS = ['ended in a kill', 'ended with the hunter out of breath', 'ended with the prey out of reach or the chase too long', 'ended with the hunter hurt or driven off by the prey or its defenders', 'were broken off for something else (a carcass, water, rest, danger, other prey)'];
// (what a hungry grown hunter was doing about it, each time it thought)
export const HUNGRY_TIRED = 0, HUNGRY_NOPREY = 1, HUNGRY_NOTWORTH = 2, HUNGRY_CARCASS = 3, HUNGRY_HUNTING = 4, HUNGRY_OTHER = 5;
const HUNGRY_KEYS = ['too_tired', 'no_prey', 'not_worth_risk', 'to_carcass', 'hunting', 'other_need'];
const HUNGRY_WORDS = ['it was too tired or out of breath to start a hunt', 'nothing it could take was within reach of its senses', 'prey was in reach but none looked worth the risk and the chase', 'it went for a carcass instead', 'it was hunting', 'thirst, rest or danger came first'];

export function makeTally() {
  return { eggs: 0, hatched: 0, deaths: new Int32Array(27), hunts: 0, ends: new Int32Array(5), hungry: new Int32Array(6), killsBy: new Int32Array(SPECIES.length * 2), food: 0, need: 0, meatOwn: 0, meatCarrion: 0,
    days: 0, hungryDays: 0, sinceDrink: 0, lowHere: 0, shrubHere: 0, waterD: 0, moved: 0, starving: 0, patchHere: 0, patchLook: 0, patchWalk: 0,
    ready: 0, readyNoMale: 0, readyBlocked: 0, matings: 0, waited: 0, nestDays: 0, setOffs: 0, follows: 0, herdSum: 0 };
}

// ---- the columns, in order, each with what it means in plain words ----
export function logColumns(kinds) {
  const C = [['year', 'The year that has just ended (a year is 20 days).'], ['kind', 'Which kind of animal this row is about (every species that split off from it is counted with it).'],
    ['n', 'How many were alive at the end of the year.'], ['young', 'Of those, how many were still growing.'], ['grown', 'How many were grown and not yet old.'], ['old', 'How many were in the last quarter of their lifespan.'],
    ['eggs', 'Eggs laid in the year.'], ['hatched', 'Eggs that hatched in the year.']];
  for (let c = 0; c < 9; c++) for (let b = 0; b < 3; b++) C.push(['died_' + CAUSE_KEYS[c] + '_' + BANDS[b], 'Deaths in the year from ' + CAUSE_WORDS[c] + ', among the ' + BANDS[b] + '.']);
  C.push(['hunts', 'Hunts begun in the year.']);
  for (let e = 0; e < 5; e++) C.push(['hunts_' + END_KEYS[e], 'Hunts that ' + END_WORDS[e] + '.']);
  for (let h = 0; h < 6; h++) C.push(['hungry_' + HUNGRY_KEYS[h], 'Of the times a grown hunter with reserves under 60% took stock, the share when ' + HUNGRY_WORDS[h] + '.']);
  for (const k of kinds) for (const age of ['young', 'grown']) C.push(['killed_' + SPECIES[k].id + '_' + age, 'Kills in the year of ' + age + ' ' + SPECIES[k].name + 's.']);
  C.push(['food_got', 'Food taken in over the year, as a share of what the bodies burn at rest (1 = just enough to lie still; growing and moving need more).'],
    ['meat_own_kills', 'Food from the kills of its own kind, on the same measure.'], ['meat_carcasses', 'Food from other carcasses, on the same measure.'],
    ['going_hungry', 'Share of animal-days spent with reserves under 30% of full.'], ['days_since_drink', 'On an average day, how many days since the animal last drank at water.'],
    ['plants_map_low', 'Low plants left over the whole map, out of 100, averaged over the year.'], ['plants_map_shrub', 'Shrubs left over the whole map, out of 100.'],
    ['plants_here_low', 'Low plants left in the cells where these animals actually stood, out of 100.'], ['plants_here_shrub', 'Shrubs left in the cells where they stood, out of 100.'],
    ['water_distance', 'Average distance to the nearest water, in map units (the map is 3,200 by 2,000).'], ['moved_a_day', 'How far an average animal moved in a day, in map units.'],
    ['starving_patch_here', 'For plant eaters going hungry (reserves under 30%): how full the patch they stood on was, out of 100, counting the plants they can eat (a patch is three cells by three).'],
    ['starving_best_patch_look', 'For the same animals: how full the fullest patch was within the distance they look for better feeding, out of 100.'],
    ['starving_best_patch_walk', 'For the same animals: how full the fullest patch was within a day\'s walk, out of 100.'],
    ['matings', 'Matings in the year.'], ['wait_to_mate', 'For the females that mated in the year: how many days from first being fed and ready to mating.'],
    ['ready_no_male', 'Of the times a grown female was fed and ready to breed, the share when no grown male was within reach of her senses.'],
    ['ready_blocked', 'Of those same times, the share when another nest of her kind lay too near, so she would not start a clutch (the territory rule; hunters that hold ground only).'],
    ['nests_at_once', 'How many nests of this kind lay on the map at once, averaged over the year.'],
    ['herd_size', 'How many of its own kind an average animal had within herding reach.'],
    ['set_offs', 'Times in the year an animal with at least four herd mates round it set off for new ground (a far patch, a place it remembered, or striking out).'],
    ['followed', 'Times in the year a herd mate went with one that had set off (the rest of the herd stayed: a herd splitting).']);
  for (const t of TRAITS) C.push(['avg_' + t[0], 'Average ' + t[1] + ' (0 to 1) among those alive at the end of the year.']);
  for (const t of TRAITS) C.push(['spread_' + t[0], 'Spread of ' + t[1] + ' (most animals fall within this much of the average).']);
  return C;
}

// ---- the year's row for every starting kind ----
const r3 = (v) => Math.round(v * 1000) / 1000;
export function logYear(sim) {
  const L = sim.log, kinds = L.kinds, year = Math.round((sim.tick + 1) / TPY);
  const stats = new Map(); for (const k of kinds) stats.set(k, { n: 0, young: 0, grown: 0, old: 0, m: new Float64Array(NT), s: new Float64Array(NT) });
  for (const a of sim.animals) { const st = stats.get(a.k); if (!st) continue; st.n++; if (a.grow < 1) st.young++; else if (sim.tick - a.born > 0.75 * a.lifeSteps) st.old++; else st.grown++; for (let i = 0; i < NT; i++) { st.m[i] += a.g[i]; st.s[i] += a.g[i] * a.g[i]; } }
  const mapLow = sim.mapDays ? sim.mapLow / sim.mapDays * 100 : 0, mapShrub = sim.mapDays ? sim.mapShrub / sim.mapDays * 100 : 0;
  for (const k of kinds) {
    const Y = sim.tally[k], st = stats.get(k), row = [year, SPECIES[k].id, st.n, st.young, st.grown, st.old, Y.eggs, Y.hatched];
    for (let i = 0; i < 27; i++) row.push(Y.deaths[i]);
    row.push(Y.hunts); for (let e = 0; e < 5; e++) row.push(Y.ends[e]);
    let ht = 0; for (let h = 0; h < 6; h++) ht += Y.hungry[h]; for (let h = 0; h < 6; h++) row.push(ht ? r3(Y.hungry[h] / ht) : 0);
    for (const p of kinds) { row.push(Y.killsBy[p * 2], Y.killsBy[p * 2 + 1]); }
    const d = Y.days || 1, need = Y.need || 1;
    row.push(r3(Y.food / need), r3(Y.meatOwn / need), r3(Y.meatCarrion / need), r3(Y.hungryDays / d), r3(Y.sinceDrink / d), r3(mapLow), r3(mapShrub), r3(Y.lowHere / d * 100), r3(Y.shrubHere / d * 100), r3(Y.waterD / d), r3(Y.moved / d),
      Y.starving ? r3(Y.patchHere / Y.starving * 100) : 0, Y.starving ? r3(Y.patchLook / Y.starving * 100) : 0, Y.starving ? r3(Y.patchWalk / Y.starving * 100) : 0,
      Y.matings, Y.matings ? r3(Y.waited / Y.matings) : 0, Y.ready ? r3(Y.readyNoMale / Y.ready) : 0, Y.ready ? r3(Y.readyBlocked / Y.ready) : 0, sim.mapDays ? r3(Y.nestDays / sim.mapDays) : 0, r3(Y.herdSum / d), Y.setOffs, Y.follows);
    for (let i = 0; i < NT; i++) row.push(st.n ? r3(st.m[i] / st.n) : 0);
    for (let i = 0; i < NT; i++) { const m = st.n ? st.m[i] / st.n : 0; row.push(st.n ? r3(Math.sqrt(Math.max(0, st.s[i] / st.n - m * m))) : 0); }
    L.rows.push(row);
    sim.tally[k] = makeTally();
  }
  sim.mapLow = 0; sim.mapShrub = 0; sim.mapDays = 0;
}

// ---- the log as text: lines that begin with # explain each column, then a header row, then the rows ----
export function logCsv(cols, rows, about) {
  const out = ['# Ecosystem Lab run log. One row a year for each kind.' + (about ? ' ' + about : ''), '# A line that begins with # is an explanation; the first line that does not is the header.'];
  for (const [k, words] of cols) out.push('# ' + k + ': ' + words);
  out.push(cols.map((c) => c[0]).join(','));
  for (const r of rows) out.push(r.join(','));
  return out.join('\n') + '\n';
}
