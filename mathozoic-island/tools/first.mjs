// WHAT IS ASKED FOR BEFORE A NEW GAME'S FIRST PICTURE: node mathozoic-island/tools/first.mjs
// Follows start.js's imports, and those it asks for with import(), but for table.js (the people), nametags.js (their names), sounds.js with settings.js (what is heard, and how loud) and main.js, which are asked for once that picture is up, gamespaint.js (only where several games are kept), and experiment.js (the white back into a saved game). three.js itself, the
// saved room and the page's own three files come besides. first() -> { files, bytes }, for the test that holds it down (tests/slides.test.mjs).
// index.html names them all, so that the browser asks for them at once and not each as the one before it has been read (on a slow line that was a
// second): links() is that list as it should be, written there by tools/tags.mjs whenever it sets the numbers; fresh(html) puts it in.
import { readFileSync } from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export function first(from = 'mathozoic-island/src/start.js', without = [/mathozoic-island\/src\/(main|table|nametags|gamespaint|sounds|settings)\.js$/, /labs\/wormhole\/experiment\.js$/]) {
  const seen = new Set(), asked = {}, go = (f) => { if (seen.has(f) || without.some((r) => r.test(f))) return; seen.add(f); const code = readFileSync(path.join(ROOT, f), 'utf8').replace(/^\s*\/\/.*$/gm, ''); for (const m of code.matchAll(/(?:from\s*|import\s*\(?\s*)['"](\.[^'"]+)['"]/g)) { const t = path.posix.join(path.posix.dirname(f), m[1].split('?')[0]); asked[t] ??= t + (m[1].includes('?') ? '?' + m[1].split('?')[1] : ''); go(t); } };
  go(from); const files = [...seen].sort(); return { files, asked, bytes: files.reduce((n, f) => n + readFileSync(path.join(ROOT, f)).length, 0) };
}
const FROM = '<!-- what the first picture needs, asked for all at once (tools/first.mjs; the list is kept by tools/tags.mjs) -->', TO = '<!-- (so far) -->';
export function links() {
  const html = readFileSync(path.join(ROOT, 'mathozoic-island/index.html'), 'utf8'), three = /"three": "([^"]+)"/.exec(html)[1], start = /src="(src\/start\.js[^"]*)"/.exec(html)[1], F = first(), at = (f) => path.posix.relative('mathozoic-island', F.asked[f] || f);
  return [FROM, `<link rel="modulepreload" href="${three}">`, ...F.files.map((f) => `<link rel="modulepreload" href="${f.endsWith('src/start.js') ? start : at(f)}">`), TO].join('\n');
}
// ALL THE REST OF THE CODE, which start.js asks for in one go once that picture is up: every file reached from main.js and from what is asked for by itself, each with its number, what is wanted first at the front. One file names the
// next, up to a dozen deep: asked for only as each had been read, they came a dozen journeys over the line one after another. Kept in index.html as the first list is, a line of plain data
const REST = '<script type="application/json" id="rest">', END = '</script>';
export function rest() {
  const F = first(), asked = {}, seen = new Set(F.files); for (const f of ['sounds', 'settings', 'table', 'nametags', 'main'].map((n) => `mathozoic-island/src/${n}.js`)) { const G = first(f, []); for (const g of G.files) if (!seen.has(g)) { seen.add(g); asked[g] = G.asked[g] || G.asked[f]; } }
  const start = readFileSync(path.join(ROOT, 'mathozoic-island/src/start.js'), 'utf8'); for (const f of Object.keys(asked)) asked[f] ||= f + (new RegExp(`import\\('\\./${path.basename(f).replace('.', '\\.')}(\\?v=\\d+)'\\)`).exec(start)?.[1] || '');
  return Object.values(asked).map((f) => path.posix.relative('mathozoic-island', f));
}
const put = (html, from, to, text) => { const i = html.indexOf(from), j = html.indexOf(to, i); if (i < 0 || j < i) throw new Error('index.html has lost its list of files: ' + from); return html.slice(0, i) + text + html.slice(j + to.length); };
export function fresh(html = readFileSync(path.join(ROOT, 'mathozoic-island/index.html'), 'utf8')) { return put(put(html, FROM, TO, links()), REST, END, REST + JSON.stringify(rest()) + END); }
if (process.argv[1] === fileURLToPath(import.meta.url)) { const F = first(); for (const f of F.files) console.log(f.padEnd(60), Math.round(readFileSync(path.join(ROOT, f)).length / 1024) + ' KB'); console.log(F.files.length + ' files, ' + Math.round(F.bytes / 1024) + ' KB'); }
