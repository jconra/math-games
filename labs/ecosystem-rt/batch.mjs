// THE BATCH RUNNER: many whole runs with no page, to say how often a setting keeps its species alive.
// One seed set is not a result (the same setting swings a great deal between sets), so runs go in several DISJOINT
// sets of seeds and the report gives each set's result and the spread between sets, not just the average.
//   nice -n 10 node labs/ecosystem/batch.mjs --years 200 --sets 3 --per 10 --jobs 8 --out DIR [--name LABEL] [path=value ...]
//   path=value changes a setting or a cost: world.plants=1.2  balance.refuges=false  costs.wound=0.3  species.tyrant.n=20
//   --marks 50,200   the years at which the surviving species are counted (default: 50 and the last year)
// Set s (1, 2, 3 ...) uses seeds s*1000+1 .. s*1000+per: no seed is in two sets.
// Writes DIR/LABEL.log (a line as each run ends: look at the first one before walking away) and DIR/LABEL.json.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { makeSim } from './sim.js?v=14';
import { TPY } from './world.js?v=14';
import { setPath } from './settings.js?v=14';
import { SPECIES } from './species.js?v=14';
import { CAUSES } from './behaviour.js?v=14';
import { logCsv } from './runlog.js?v=14';
import { loadLand } from './island.js?v=14';
import { settingsWith } from './settings.js?v=14';

// ---- one run: what is alive at each mark, how wide each species swung, what they died of ----
// (the real-time lab: `land`, the island's land file read once by each worker (island.js))
export function runOne(over, years, marks, land = null) {
  const sim = makeSim(over, { land }); if (typeof process !== 'undefined' && process.env.FIGHTS) sim.fightLog = [];   // (round twelve: env FIGHTS=1 keeps the fight record, written beside each run's log)
  const starters = sim.lines.map((l) => l.id), n0 = starters.length, t0 = Date.now();
  const rootOf = (l) => { while (sim.lines[l].parent >= 0) l = sim.lines[l].parent; return l; };
  const alive = () => { const a = new Array(n0).fill(0); for (const x of sim.animals) a[rootOf(x.lin)]++; if (sim.sea) { for (const x of sim.sea.animals) a[rootOf(x.lin)]++; for (const q of sim.sea.nests) if (q.alive && q.n > 0) a[rootOf(q.lin)] += 0.001; } for (const nest of sim.nests) if (nest.alive && nest.n > 0) a[rootOf(nest.lin)] += 0.001; return a; };
  const out = { seed: sim.seed, marks: {}, yearly: starters.map(() => []), species: starters.map((id) => SPECIES[sim.lines[id].k].id) };
  // (round fourteen: the species inside each kind that has more than one (species.js forms), counted at the end of every year:
  // out.forms[kind] = { names, yearly: [[how many of each species], ...] }, animals alive on the land. Only looks)
  out.forms = {}; for (const id of starters) { const sp = SPECIES[sim.lines[id].k]; if (sp.forms && sp.forms.length > 1 && !out.forms[sp.id]) out.forms[sp.id] = { names: sp.forms.map((f) => f[0]), yearly: [] }; }
  const countForms = () => { const by = {}; for (const id in out.forms) by[id] = new Array(out.forms[id].names.length).fill(0); for (const x of sim.animals) { const c = by[SPECIES[x.k].id]; if (c && x.alive) c[x.form | 0]++; } for (const id in out.forms) out.forms[id].yearly.push(by[id]); };
  for (let y = 1; y <= years; y++) {
    sim.runTo(sim.tick + TPY);   // (a year of the life clock; the real-time lab skips the ticks where nothing happens)
    const a = alive(); a.forEach((v, i) => out.yearly[i].push(Math.floor(v)));
    countForms();
    if (marks.includes(y)) out.marks[y] = { alive: a.map((v) => v > 0), lines: sim.lines.filter((l) => l.ended < 0 && l.n > 0).length, animals: sim.animals.length };
    if (!sim.animals.length && !sim.nests.length && !(sim.sea && sim.sea.animals.length)) { for (const m of marks) if (m > y) out.marks[m] = { alive: a.map(() => false), lines: 0, animals: 0 }; break; }
  }
  // (how wide each starter swung once settled: the spread of its yearly numbers from year 10 on, as a share of their average)
  out.swing = out.yearly.map((ys) => { const v = ys.slice(10).filter((x) => x > 0); if (v.length < 5) return null; const m = v.reduce((s, x) => s + x, 0) / v.length; return Math.sqrt(v.reduce((s, x) => s + (x - m) ** 2, 0) / v.length) / m; });
  out.mean = out.yearly.map((ys) => { const v = ys.slice(10); return v.length ? v.reduce((s, x) => s + x, 0) / v.length : 0; });
  out.gone = out.yearly.map((ys) => { const i = ys.findIndex((x) => x === 0); return i < 0 ? null : i + 1; });
  // (each starter's average genes at the end, to see what the run bred for)
  out.genes = starters.map((id) => { const M = (sim.sea ? sim.animals.concat(sim.sea.animals) : sim.animals).filter((x) => rootOf(x.lin) === id); if (!M.length) return null; const m = new Array(M[0].g.length).fill(0); for (const x of M) for (let i = 0; i < m.length; i++) m[i] += x.g[i] / M.length; return m.map((v) => Math.round(v * 1000) / 1000); });
  out.newSpecies = sim.lines.length - n0;
  out.deaths = starters.map((id) => { const d = new Array(CAUSES.length).fill(0); for (const l of sim.lines) if (rootOf(l.id) === id) l.deaths.forEach((v, c) => { d[c] += v; }); return d; });
  out.femLives = sim.femLives || [];   // (round two: each grown female that died: [kind, her young that grew up, hatched in the run, cause])
  out.log = sim.log; if (sim.fightLog) out.fights = sim.fightLog;   // (the run log: one row a year for each kind; runlog.js)
  if (sim.sea) out.sea = { noAir: sim.sea.noAir, beached: sim.sea.beached };   // (round twelve: the sea's alarms, both 0 when all is well)
  out.secs = (Date.now() - t0) / 1000;
  return out;
}

if (!isMainThread) {
  parentPort.on('message', async (job) => { const land = await loadLand(settingsWith(job.over).world.land, job.lands); parentPort.postMessage({ job, result: runOne(job.over, job.years, job.marks, land) }); });
} else if (process.argv[1] === fileURLToPath(import.meta.url) && !process.env.NODE_TEST_CONTEXT) {
  // (it lives beside the lab, not among the tests, and will not start under the test runner: a bare run is 30 runs of 200 years)
  const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
  // (--from N: the first seed set is N, so sets N, N+1, ... use seeds N*1000+1 ...: fresh seeds never used to choose a setting)
  const years = +arg('years', 200), sets = +arg('sets', 3), per = +arg('per', 10), jobs = +arg('jobs', 8), dir = arg('out', '.'), name = arg('name', 'batch'), from = +arg('from', 1);
  const marks = (arg('marks', '') || [Math.min(50, years), years].join(',')).split(',').map(Number).filter((v, i, a) => v <= years && a.indexOf(v) === i);
  const base = {}, changes = [];
  for (const kv of process.argv.slice(2)) { if (!/^[\w.]+=/.test(kv)) continue; const [k, v] = kv.split('='); setPath(base, k, v === 'true' ? true : v === 'false' ? false : isNaN(+v) ? v : +v); changes.push(kv); }
  fs.mkdirSync(dir, { recursive: true });
  const logFile = path.join(dir, name + '.log'), jsonFile = path.join(dir, name + '.json'), logDir = path.join(dir, name + '-log'), logRuns = []; let logCols = null;
  const log = (s) => { fs.appendFileSync(logFile, s + '\n'); console.log(s); };
  fs.writeFileSync(logFile, '');
  log(`batch ${name}: ${sets} sets of ${per} seeds${from > 1 ? ' (fresh: from seed ' + (from * 1000 + 1) + ')' : ''}, ${years} years, marks at ${marks.join(' and ')}; changes: ${changes.join(' ') || 'none (the lab\'s defaults)'}`);
  // (--lands DIR: where the island's land files are; the lab's own lands/ folder by default)
  const lands = arg('lands', path.join(path.dirname(fileURLToPath(import.meta.url)), 'lands'));
  const queue = []; for (let s = 1; s <= sets; s++) for (let r = 1; r <= per; r++) queue.push({ set: s, over: { ...JSON.parse(JSON.stringify(base)), seed: (s + from - 1) * 1000 + r }, years, marks, lands });
  const results = []; let done = 0; const total = queue.length, t0 = Date.now();
  await new Promise((resolve) => {
    let live = 0;
    const next = (w) => { const job = queue.shift(); if (!job) { w.terminate(); if (--live === 0) resolve(); return; } w.postMessage(job); };
    for (let i = 0; i < Math.min(jobs, total); i++) {
      const w = new Worker(fileURLToPath(import.meta.url)); live++;
      w.on('message', ({ job, result }) => {
        // (the run's own log, as a file a spreadsheet can open, and what the summary needs kept from it)
        fs.mkdirSync(logDir, { recursive: true }); fs.writeFileSync(path.join(logDir, 'run_' + result.seed + '.csv'), logCsv(result.log.cols, result.log.rows, `Batch ${name}, seed ${result.seed}, set ${job.set}; changes: ${changes.join(' ') || 'none'}.`));
        if (result.fights) { fs.writeFileSync(path.join(logDir, 'fights_' + result.seed + '.json'), JSON.stringify(result.fights)); delete result.fights; }
        logCols = result.log.cols; logRuns.push({ set: job.set, seed: result.seed, rows: result.log.rows }); delete result.log;
        results.push({ set: job.set, ...result }); done++;
        const last = result.marks[marks[marks.length - 1]] || { alive: [] };
        log(`  ${done}/${total} set ${job.set} seed ${result.seed}: ` + marks.map((m) => `y${m} ${result.marks[m] ? result.marks[m].alive.filter(Boolean).length : '?'}/${result.species.length}`).join(', ')
          + ` | ${result.species.map((id, i) => id + (last.alive[i] ? ' ' + Math.round(result.mean[i]) : ' gone y' + result.gone[i])).join(', ')} | new species ${result.newSpecies}` + (result.forms ? ' | species at the end: ' + Object.entries(result.forms).map(([k, f]) => k + ' ' + (f.yearly[f.yearly.length - 1] || []).join('/')).join(', ') : '') + ` | ${result.secs.toFixed(0)}s`);
        next(w);
      });
      w.on('error', (e) => { log('  a run failed: ' + (e.stack || e)); if (--live === 0) resolve(); });
      next(w);
    }
  });
  // ---- the report: each set on its own, then the spread between sets ----
  const sp = results[0].species, pct = (v) => Math.round(v * 100) + '%', avg = (a) => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : 0);
  const report = { name, years, sets, per, marks, changes, species: sp, bySet: [], all: {} };
  for (let s = 1; s <= sets; s++) {
    const R = results.filter((r) => r.set === s), row = { set: s, runs: R.length };
    for (const m of marks) { row['all_' + m] = avg(R.map((r) => (r.marks[m].alive.every(Boolean) ? 1 : 0))); row['kinds_' + m] = avg(R.map((r) => r.marks[m].alive.filter(Boolean).length)); row['each_' + m] = sp.map((_, i) => avg(R.map((r) => (r.marks[m].alive[i] ? 1 : 0)))); }
    report.bySet.push(row);
  }
  log('');
  for (const m of marks) {
    const all = report.bySet.map((r) => r['all_' + m]), kinds = report.bySet.map((r) => r['kinds_' + m]);
    report.all[m] = { allFour: avg(all), allFourBySet: all, kinds: avg(kinds), kindsBySet: kinds, each: sp.map((_, i) => avg(report.bySet.map((r) => r['each_' + m][i]))), eachBySet: sp.map((_, i) => report.bySet.map((r) => r['each_' + m][i])) };
    log(`after ${m} years: all ${sp.length} starters alive in ${pct(avg(all))} of runs (by set: ${all.map(pct).join(', ')}; spread ${pct(Math.min(...all))} to ${pct(Math.max(...all))})`);
    log(`   starters still alive, of ${sp.length}: ${avg(kinds).toFixed(2)} on average (by set: ${kinds.map((v) => v.toFixed(2)).join(', ')})`);
    log('   each: ' + sp.map((id, i) => `${id} ${pct(report.all[m].each[i])} (${report.all[m].eachBySet[i].map(pct).join(', ')})`).join(' | '));
  }
  report.swing = sp.map((_, i) => { const v = results.map((r) => r.swing[i]).filter((x) => x != null); return v.length ? avg(v) : null; });
  report.meanPop = sp.map((_, i) => avg(results.map((r) => r.mean[i])));
  report.newSpecies = avg(results.map((r) => r.newSpecies));
  const deaths = sp.map((_, i) => { const d = new Array(CAUSES.length).fill(0); for (const r of results) r.deaths[i].forEach((v, c) => { d[c] += v; }); const t = d.reduce((s, v) => s + v, 0) || 1; return d.map((v) => v / t); });
  report.deaths = deaths;
  log('swings (spread of yearly numbers from year 10 on, as a share of the average): ' + sp.map((id, i) => `${id} ${report.swing[i] == null ? '-' : pct(report.swing[i])}`).join(', '));
  log('average numbers from year 10 on: ' + sp.map((id, i) => `${id} ${Math.round(report.meanPop[i])}`).join(', ') + ` | new species per run ${report.newSpecies.toFixed(2)}`);
  log('died of: ' + sp.map((id, i) => id + ': ' + deaths[i].map((v, c) => [v, CAUSES[c]]).filter((p) => p[0] >= 0.01).sort((a, b) => b[0] - a[0]).map((p) => p[1] + ' ' + pct(p[0])).join(', ')).join(' | '));
  log(`took ${((Date.now() - t0) / 60000).toFixed(1)} minutes`);
  report.runs = results.map((r) => ({ set: r.set, seed: r.seed, marks: r.marks, gone: r.gone, mean: r.mean.map(Math.round), swing: r.swing, newSpecies: r.newSpecies, yearly: r.yearly, genes: r.genes, femLives: r.femLives, forms: r.forms }));
  fs.writeFileSync(jsonFile, JSON.stringify(report));
  // ---- the logs' summary: every column for every kind, averaged over the settled years (year 10 on, while that
  // kind was alive), for all the runs and for each seed set, with the spread between the sets ----
  if (logCols) {
    const from = Math.min(10, years - 1), lines = ['# Ecosystem Lab run log, summed up. Batch ' + name + ': ' + sets + ' sets of ' + per + ' seeds, ' + years + ' years; changes: ' + (changes.join(' ') || 'none') + '.',
      '# Each number is a yearly figure averaged from year ' + from + ' on, over the years that kind was alive, then over the runs. "spread" is the highest seed set less the lowest.',
      '# What each thing means is written at the top of every run_<seed>.csv in ' + name + '-log/.', 'kind,what,all_runs,' + Array.from({ length: sets }, (_, i) => 'set_' + (i + 1)).join(',') + ',spread'];
    const kinds = [...new Set(logRuns[0].rows.map((r) => r[1]))];
    for (const kind of kinds) for (let c = 2; c < logCols.length; c++) {
      const perRun = logRuns.map((R) => { const v = R.rows.filter((r) => r[1] === kind && r[0] >= from && r[2] > 0).map((r) => r[c]); return v.length ? { set: R.set, v: avg(v) } : null; }).filter(Boolean);
      if (!perRun.length) continue;
      const bySet = Array.from({ length: sets }, (_, i) => { const v = perRun.filter((p) => p.set === i + 1).map((p) => p.v); return v.length ? avg(v) : null; }), have = bySet.filter((v) => v != null), f = (v) => v == null ? '' : String(Math.round(v * 1000) / 1000);
      lines.push([kind, logCols[c][0], f(avg(perRun.map((p) => p.v))), ...bySet.map(f), f(have.length ? Math.max(...have) - Math.min(...have) : null)].join(','));
    }
    fs.writeFileSync(path.join(dir, name + '.logsummary.csv'), lines.join('\n') + '\n');
    log('run logs: ' + logDir + '/run_<seed>.csv, summed up in ' + name + '.logsummary.csv');
  }
  fs.writeFileSync(path.join(dir, name + '.DONE.flag'), '');
}
