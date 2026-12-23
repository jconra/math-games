// THE AUDIT OF EVERY SETTING THAT IS OFF (round twenty-eight). The game's maker: "If we do have a setting off, then we should remember to clean it up
// if we decide never to use it. Please make sure we can easily do an audit of the code and clean it up at a later time."
//   node labs/ecosystem-rt/audit.mjs          prints the list: each setting that is off, the round it came in, why it is off, and every place that reads it
//   node labs/ecosystem-rt/audit.mjs <name>   one setting, with the lines themselves
// The list is made from the code as it stands: which settings are off is read from costs.js and settings.js (a default of 0, a switch that is off, or a
// default at the value its own description calls "as before"), and the places are looked up by the setting's name. Only the round and the reason are
// written by hand, here in OFF and ASLEEP; a test (tests/audit.test.mjs) fails when a setting that is off has no entry, when an entry names a setting that is
// gone or is on again, or when nothing reads one any more.
//   To turn one on for good: give it its new default and take its entry out. To take one out: delete its row in costs.js, its entry, and the places listed.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
const HERE = fileURLToPath(new URL('.', import.meta.url)), LABS = fileURLToPath(new URL('..', import.meta.url));
const tag = '?v=' + /costs\.js\?v=(\d+)/.exec(fs.readFileSync(HERE + 'main.js', 'utf8'))[1];
const { TABLE } = await import('./costs.js' + tag), { CONTROLS, DEFAULTS, getPath } = await import('./settings.js' + tag);

// what became of each: 'replaced' nothing needs it any more; 'later' to be tried again or not yet decided; 'step' made to be turned on later;
// 'tried' tried and did not help (or cost something)
export const OFF = {
  asideKeep: { round: 'round twenty-five', state: 'replaced', why: 'It was to stop fleeing animals swinging at a cliff or the shore, and did not. "It sees the edge coming" (round twenty-seven) did.' },
  showWide: { round: 'round twenty-six', state: 'replaced', why: 'It let a raptor pack stand up to a hungry hunter or a tyrant at one fixed rate. "A pack\'s boldness grows with its size" (round twenty-eight) does what the game\'s maker asked for in its place.' },
  'world.smallLand': { round: 'the first Ecosystem Lab, round eight', state: 'replaced', why: 'It made the old flat map smaller for a few animals. The island is always its real size, so turning it on does nothing.' },
  packTogether: { round: 'round twenty-five', state: 'later', why: 'With it on, raptors were alone no less and were killed more by bigger hunters. The game\'s maker: "Try it again later on more islands, once the pack rules are settled".' },
  femaleLead: { round: 'round twenty-four', state: 'later', why: 'At no setting did it keep raptors together better than off. The game\'s maker: "Try it again later on more islands, once the pack rules are settled".' },
  smellFirst: { round: 'round twenty-five', state: 'later', why: 'Tried only together with "A pack goes together", which left fewer raptors, so both stayed off. Never measured by itself.' },
  routeCap: { round: 'round twenty-seven', state: 'later', why: 'Giving up sooner on a way is quicker, but animals got stuck about four times as often. The question is still with the game\'s maker.' },
  spark: { round: 'the first Ecosystem Lab, step four', state: 'step', why: 'Sickness. The happy world has none; turning it on is one of the steps toward a harder world.' },
  wormGain: { round: 'the first Ecosystem Lab, step four', state: 'step', why: 'Parasites. The happy world has none; turning it on is one of the steps toward a harder world.' },
  'world.seasons': { round: 'the first Ecosystem Lab', state: 'step', why: 'The wet and the dry season. The happy world has plenty all year; turning it up is one of the steps toward a harder world.' },
  oldNever: { round: 'round six', state: 'tried', why: 'No animal dies of old age, only of a hunter. It filled the island with the very old.' },
  sureKill: { round: 'round five', state: 'tried', why: 'A hunter leaves a body for a sure kill near by. It changed little.' },
  preyTaste: { round: 'round twelve', state: 'tried', why: 'The inherited taste for safe prey. With it on, tyrants hunted the mid hunters more, and those lasted on half as many islands.' },
  hornHealth: { round: 'round two', state: 'tried', offAt: 1, why: 'A weaker three-horn. Raptors that dodge were chosen instead; at 1 a three-horn has the health its body gives it.' },
  reachSmall: { round: 'the first Ecosystem Lab, round seven', state: 'tried', why: 'Longer senses for hunters on a thinly stocked map. The island is its real size, so hunters see, smell and hear real distances.' },
  ambush: { round: 'the first Ecosystem Lab, round seven', state: 'tried', why: 'Lying in wait by the water. It happened a few times a year and changed nothing.' },
  huntWater: { round: 'the first Ecosystem Lab, round seven', state: 'tried', why: 'Hungry hunters head for water holes. On small land tyrants died out sooner; "Hunters remember" was kept instead.' },
  packFlank: { round: 'the first Ecosystem Lab, round seven', state: 'tried', why: 'A pack comes at its prey from the sides. It needs "Blows by angle", and raptors died out more often on small land.' },
  angles: { round: 'the first Ecosystem Lab, round seven', state: 'tried', why: 'A blow counts by the side it lands on. Raptors died out more often on small land; the game\'s maker chose to leave it off.' },
  standBy: { round: 'the first Ecosystem Lab, round eight', state: 'tried', why: 'Mothers always stand at the young one\'s side. "She sizes the hunter up" came in its place the same round.' },
  youngStay: { round: 'the first Ecosystem Lab, round seven', state: 'tried', why: 'Young keep close to the herd. Hunters took as many of them, and duck-bills died out more often.' },
  wanderAway: { round: 'the first Ecosystem Lab, round seven', state: 'tried', why: 'Plant eaters move away from where they saw a hunter. Mixed: fewer runs kept every kind.' },
  mingle: { round: 'the first Ecosystem Lab, round seven', state: 'tried', why: 'Small plant eaters feed beside the three-horns. It cost the dome-heads.' },
  groundsCall: { round: 'the first Ecosystem Lab, round eight', state: 'tried', why: 'A ready female goes to a calling male before the breeding ground. Females almost never went to calls, so it changed nothing.' },
  packStay: { round: 'the first Ecosystem Lab, round five', state: 'tried', why: 'Young male raptors stay in the pack when grown. There were fewer tyrants with it; one leading male was kept.' },
  youngHunt: { round: 'the first Ecosystem Lab, round five', state: 'tried', offAt: 1, why: 'Young hunters join their mother\'s hunts. Fewer runs kept every kind; at 1 none help beyond what raptors already do.' },
};
// numbers that do nothing now because the setting they belong to is off (`by`), or because another took their place (`on`: it is on)
export const ASLEEP = {
  ...Object.fromEntries(['catchChance', 'crossKind', 'wetSpread', 'waterCatch', 'carcassCatch', 'immuneBlock', 'sickYears', 'sickHarm', 'sickSlow', 'sickEat', 'immuneYears'].map((k) => [k, { by: 'spark' }])),
  ...Object.fromEntries(['dungFull', 'dungFade', 'wormBlock', 'wormClear', 'wormShare', 'wormSlow'].map((k) => [k, { by: 'wormGain' }])),
  ...Object.fromEntries(['world.dryGrowth', 'world.rainMove', 'dryLeaf', 'dryBrowse'].map((k) => [k, { by: 'world.seasons' }])),
  domeGuard: { on: 'domeHis' },
};

// every setting: its name, its default, its words
export const settings = () => { const m = new Map(); for (const g of TABLE) for (const i of g.items) m.set(i[0], { key: i[0], now: i[1], label: i[5], tip: i[6], group: g.label });
  for (const g of Object.values(CONTROLS)) for (const i of g.items) m.set(i[0], { key: i[0], now: getPath(DEFAULTS, i[0]), label: i[1], tip: i[5], group: g.label }); return m; };
// (off by the code's own word: 0 or a switch that is off, or the default is the value its description calls "as before")
export function looksOff(s) { if (s.now === 0 || s.now === false) return true; if (typeof s.now !== 'number') return false;
  return [...String(s.tip).matchAll(/\b[Aa]t (\d+(?:\.\d+)?),? (?:none help \()?(?:it is )?as (?:before|its weight)/g)].some((q) => +q[1] === s.now); }
// (every line of code that reads it: `.name` or 'name', comments and its own row in the table left out, with the function it is in)
const files = () => [['ecosystem-rt', HERE], ['dino', LABS + 'dino/']].flatMap(([d, p]) => fs.readdirSync(p).filter((f) => /\.m?js$/.test(f) && f !== 'audit.mjs').map((f) => [d + '/' + f, fs.readFileSync(p + f, 'utf8').split('\n')]));
let F = null;
export function readers(key) {
  F = F || files(); const k = key.split('.').pop(), re = new RegExp("(?:\\.|')" + k + "\\b(?!')|'" + k + "'"), own = new RegExp("^\\s*\\['" + key.replace('.', '\\.') + "',"), out = [];
  for (const [f, L] of F) { let fn = ''; L.forEach((l, i) => { const d = /^(?:export )?(?:async )?(?:function (\w+)|const (\w+) = (?:\([^)]*\)|\w+) =>)/.exec(l); if (d) fn = d[1] || d[2]; if (own.test(l) || /^\s*\/\//.test(l)) return; const c = l.replace(/(^|[\s;{}),])\/\/ .*$|(^|[\s;{}),])\/\/$/, ''); if (re.test(c)) out.push({ file: f, line: i + 1, fn, text: c.trim() }); }); }
  return out; }
const STATES = [['replaced', 'NOT NEEDED ANY MORE'], ['later', 'TO TRY AGAIN, OR NOT YET DECIDED'], ['step', 'MADE FOR LATER: STEPS TOWARD A HARDER WORLD'], ['tried', 'TRIED, AND LEFT OFF']];
export function report() {
  const S = settings(), o = []; const places = (k) => { const by = new Map(); for (const r of readers(k)) { const q = r.file + (r.fn ? ' ' + r.fn : ''); by.set(q, [...(by.get(q) || []), r.line]); } return [...by].map(([q, n]) => q + ' (line ' + n.join(', ') + ')'); };
  o.push(Object.keys(OFF).length + ' settings are off, and ' + Object.keys(ASLEEP).length + ' more do nothing because of them. Of ' + S.size + ' in all.');
  for (const [st, name] of STATES) { o.push('', name); for (const [k, e] of Object.entries(OFF)) { if (e.state !== st) continue; const s = S.get(k); o.push('', '  ' + (s ? s.label : '(GONE)') + '  [' + k + ' = ' + (s ? s.now : '?') + ', ' + (s ? s.group : '') + ']', '    since ' + e.round + '. ' + e.why, '    read in: ' + (places(k).join('; ') || 'NOWHERE')); const z = Object.entries(ASLEEP).filter(([, a]) => a.by === k).map(([q]) => q); if (z.length) o.push('    with it, these do nothing: ' + z.join(', ')); } }
  o.push('', 'NUMBERS ANOTHER SETTING TOOK THE PLACE OF'); for (const [k, a] of Object.entries(ASLEEP)) if (a.on) o.push('  ' + S.get(k).label + '  [' + k + '], since "' + S.get(a.on).label + '" [' + a.on + '] is on; read in: ' + places(k).join('; '));
  return o.join('\n'); }
if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) { const k = process.argv[2]; if (!k) console.log(report()); else for (const r of readers(k)) console.log(r.file + ':' + r.line + (r.fn ? ' in ' + r.fn : '') + '\n    ' + r.text.slice(0, 220)); }
