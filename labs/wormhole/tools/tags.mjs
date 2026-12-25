// VERSION TAGS: every file of this lab is asked for with a number (building.js?v=5), so that a browser never shows an old copy
// of a changed file. This sets them all at once: a file changed since a commit goes one past the number it had there, and so
// does every file that asks for it, up to index.html's main.js; a new file is 1. Run it once, after everything is merged:
//   node labs/wormhole/tools/tags.mjs [the commit now live, origin/main if none is given] [--check: only say what is wrong]
// (The kit's own files, pi-nebula/, carry no number: they ask for each other without one. light/*.bake needs none: light.js.)
// (A file of another lab, ../dino/air.js?v=1, keeps the number written: it must be the one that lab's own files ask for it with.)
import { execFileSync } from 'child_process'; import { readFileSync, readdirSync, writeFileSync } from 'fs'; import { fileURLToPath } from 'url'; import path from 'path';
const LAB = fileURLToPath(new URL('../', import.meta.url)), TOP = 'labs/wormhole/', check = process.argv.includes('--check'), ref = process.argv.slice(2).find((a) => !a.startsWith('--')) || 'origin/main';
const git = (...a) => execFileSync('git', ['-C', LAB, ...a], { maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'ignore'] });
const TAG = /(['"(])((?:\.{1,2}\/)*[\w./-]+\.(?:js|css|glb|bake|jpg))\?v=(\d+)/g, isText = (f) => /\.(js|css|html)$/.test(f), bare = (f, s) => s.replace(TAG, (all, q, m) => (target(f, m).startsWith('../') ? all : q + m));   // (this lab's own numbers are left out of the comparison; ANOTHER lab's number is part of the file: when it moves the file has changed, or whoever has the old copy would go on asking for that lab's old file)
const now = readdirSync(LAB, { recursive: true }).map((f) => f.replaceAll('\\', '/')).filter((f) => /\.(js|css|html|glb|bake|jpg)$/.test(f) && !/^(tests|tools)\//.test(f));
const old = (f) => { try { return git('show', ref + ':' + TOP + f); } catch { return null; } };
git('rev-parse', '--verify', ref + '^{commit}');            // (no such commit: stop here, rather than take every file for new)
const text = {}, asks = {}, had = {}, changed = new Set();
const target = (from, m) => path.posix.normalize(path.posix.join(path.posix.dirname(from), m));
for (const f of now) {
  const b = readFileSync(LAB + f), was = old(f); if (isText(f)) { text[f] = b.toString(); asks[f] = [...text[f].matchAll(TAG)].map(([, , m]) => target(f, m)); }
  if (was && isText(f)) for (const [, , m, v] of was.toString().matchAll(TAG)) had[target(f, m)] = +v;
  if (!was || (isText(f) ? bare(f, was.toString()) !== bare(f, text[f]) : !was.equals(b))) changed.add(f);
}
for (let more = true; more;) { more = false; for (const f in asks) if (!changed.has(f) && asks[f].some((m) => changed.has(m))) { changed.add(f); more = true; } }
let n = 0; for (const f in text) {
  const s = text[f].replace(TAG, (all, q, m, v) => { const t = target(f, m); if (t.startsWith('../')) return all;   // (another lab's file: its number is that lab's to set)
    if (!now.includes(t)) throw new Error(f + ' asks for ' + m + ', which is not there'); const want = had[t] == null ? 1 : had[t] + (changed.has(t) ? 1 : 0); if (+v !== want) { n++; console.log(`${f}: ${m} ${v} -> ${want}`); } return `${q}${m}?v=${want}`; });
  if (!check && s !== text[f]) writeFileSync(LAB + f, s);
}
console.log(n ? `${n} tags ${check ? 'to change' : 'changed'} (against ${ref})` : `every tag is right (against ${ref})`); if (check && n) process.exitCode = 1;
