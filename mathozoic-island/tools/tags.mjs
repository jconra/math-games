// VERSION TAGS: every file of the game is asked for with a number (guide.js?v=5), so that a browser never shows an old copy of a changed
// file. This sets them all at once: a file changed since a commit goes one past the number it had there, and so does every file that asks
// for it, up to index.html's main.js; a new file is 1. A file here that asks for a lab's file has changed when that lab's number moves. Run it once, after everything is merged:
//   node mathozoic-island/tools/tags.mjs [the commit now live, origin/main if none is given] [--check: only say what is wrong]
// THE LABS' FILES keep the numbers their own labs give them, and must be asked for with those very numbers, or the page would hold two copies
// of one file (two sets of dials, two sound engines). This never changes one; it says which no longer match, and --check then fails:
// change it here by hand (strangers(), which the tests run too). pi-nebula/ and shared/ carry no numbers. A copy of the Wormhole Lab's.
import { execFileSync } from 'child_process'; import { readFileSync, readdirSync, writeFileSync } from 'fs'; import { fileURLToPath } from 'url'; import path from 'path'; import { fresh } from './first.mjs';
const GAME = fileURLToPath(new URL('../', import.meta.url)), ROOT = path.join(GAME, '..'), TOP = 'mathozoic-island/';
const TAG = /(['"(])((?:\.{1,2}\/)*[\w./-]+\.(?:js|css|glb|bake|jpg))\?v=(\d+)/g, PLAIN = /(?:from|import)\s*\(?\s*['"]((?:\.{1,2}\/)[\w./-]+\.js)['"]/g, isText = (f) => /\.(js|css|html)$/.test(f), bare = (s, f) => s.replace(TAG, (all, q, m) => (target(f, m).startsWith('../') ? all : q + m));   // (a lab's number stays in: when it moves, the file asking for it has changed)
const filesOf = (dir) => readdirSync(dir, { recursive: true }).map((f) => f.replaceAll('\\', '/')).filter((f) => /\.(js|css|html|glb|bake|jpg)$/.test(f) && !/^(tests|tools)\//.test(f));
const target = (from, m) => path.posix.normalize(path.posix.join(path.posix.dirname(from), m));
// the labs' files the game asks for: every one whose number is not the one its own lab asks for it with -> [words, ...]
export function strangers() {
  const wrong = [], own = {};
  const numbers = (lab) => own[lab] ||= (() => { const N = {}, dir = path.join(ROOT, 'labs', lab); for (const f of filesOf(dir)) if (isText(f)) for (const [, , m, v] of readFileSync(path.join(dir, f), 'utf8').matchAll(TAG)) { const t = target(f, m); if (!t.startsWith('../')) (N[t] ||= new Set()).add(+v); } return N; })();
  for (const f of filesOf(GAME)) if (isText(f)) {
    const s = readFileSync(GAME + f, 'utf8');
    for (const [, , m, v] of s.matchAll(TAG)) { const t = target(TOP + f, m), L = /^labs\/([\w-]+)\/(.+)$/.exec(t); if (!L) continue; const N = numbers(L[1])[L[2]]; if (!N) wrong.push(`${f}: ${t} is not asked for by its own lab with a number`); else if (N.size !== 1 || !N.has(+v)) wrong.push(`${f}: ${t}?v=${v}, where its own lab has ${[...N].join(' and ')}`); }
    for (const [, m] of s.matchAll(PLAIN)) { const t = target(TOP + f, m); if (/^(labs|mathozoic-island)\//.test(t)) wrong.push(`${f}: ${t} is asked for with no number`); }
  }
  return wrong;
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const check = process.argv.includes('--check'), ref = process.argv.slice(2).find((a) => !a.startsWith('--')) || 'origin/main', git = (...a) => execFileSync('git', ['-C', GAME, ...a], { maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'ignore'] });
  const now = filesOf(GAME), old = (f) => { try { return git('show', ref + ':' + TOP + f); } catch { return null; } };
  git('rev-parse', '--verify', ref + '^{commit}');            // (no such commit: stop here, rather than take every file for new)
  const text = {}, asks = {}, had = {}, changed = new Set();
  for (const f of now) {
    const b = readFileSync(GAME + f), was = old(f); if (isText(f)) { text[f] = b.toString(); asks[f] = [...text[f].matchAll(TAG)].map(([, , m]) => target(f, m)); }
    if (was && isText(f)) for (const [, , m, v] of was.toString().matchAll(TAG)) had[target(f, m)] = +v;
    if (!was || (isText(f) ? bare(was.toString(), f) !== bare(text[f], f) : !was.equals(b))) changed.add(f);
  }
  for (let more = true; more;) { more = false; for (const f in asks) if (!changed.has(f) && asks[f].some((m) => changed.has(m))) { changed.add(f); more = true; } }
  let n = 0; for (const f in text) {
    const s = text[f].replace(TAG, (all, q, m, v) => { const t = target(f, m); if (t.startsWith('../')) return all; if (!now.includes(t)) throw new Error(f + ' asks for ' + m + ', which is not there'); const want = had[t] == null ? 1 : had[t] + (changed.has(t) ? 1 : 0); if (+v !== want) { n++; console.log(`${f}: ${m} ${v} -> ${want}`); } return `${q}${m}?v=${want}`; });
    if (!check && s !== text[f]) writeFileSync(GAME + f, s);
  }
  // (the files the first picture needs, named in index.html with their numbers: first.mjs)
  { const was = readFileSync(GAME + 'index.html', 'utf8'), want = fresh(was); if (want !== was) { n++; console.log('index.html: its list of first files'); if (!check) writeFileSync(GAME + 'index.html', want); } }
  const odd = strangers(); for (const w of odd) console.log(w);
  console.log(n ? `${n} tags ${check ? 'to change' : 'changed'} (against ${ref})` : `every tag of the game's own is right (against ${ref})`); console.log(odd.length ? `${odd.length} of the labs' files are asked for with a number that is not theirs` : 'every lab\'s file is asked for with its own lab\'s number'); if ((check && n) || odd.length) process.exitCode = 1;
}
