// The real sizes (sizes.js) and how the models are grown to them: every kind has its figures and where they are from, the
// figure the gallery shows is sizes.js's, and the models come out in the real animals' order of size.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { KINDS, allModels } from '../kinds.js';
import { SIZES, scaleFor } from '../sizes.js';

const INFO = JSON.parse(readFileSync(new URL('../models.json', import.meta.url), 'utf8'));
// the model as the lab draws it: its scale, and its length, head and hip heights in metres (as scaleOf in main.js)
function drawn(file) {
  const F = allModels().find((m) => m.file === file), I = INFO[file], b = I.box, [fig, how] = F.size;
  const m = { len: b[5] - b[2], span: b[3] - b[0], tall: b[4] - b[1], hip: I.hip, head: I.head, depth: I.swim ? I.swim.depth * (b[5] - b[2]) : 0 };
  const r = { ...SIZES[F.kind] }; if (how === 'span') r.span = fig; else if (how === 'len') r.len = fig;
  const s = scaleFor(m, r, how);
  return { s, len: m.len * s, tall: m.tall * s, hip: m.hip * s, head: m.head * s, depth: m.depth * s };
}

test('every kind has its real figures and where they are from; the gallery\'s figure is the same', () => {
  for (const k of KINDS) {
    const r = SIZES[k.id]; assert.ok(r, k.id + ' has real figures');
    assert.ok(r.src && r.src.length > 10, k.id + ' says where its figures are from');
    const [fig, how] = k.size;
    assert.equal(fig, how === 'span' ? r.span : how === 'tall' ? r.head : r.len, k.id + ': kinds.js and sizes.js agree');
    if (r.hip && r.head) assert.ok(r.head > 0.3 * r.hip && r.head < 4 * r.hip, k.id + ' hip and head heights sensible');
    if (k.group === 'baby') assert.ok(r.young, k.id + ' says which young one');
  }
  assert.equal(Object.keys(SIZES).length, KINDS.length, 'no figures for a kind that is not listed');
});

test('every model has its measured hip and head, and grows to a sensible size', () => {
  for (const m of allModels()) {
    const I = INFO[m.file], d = drawn(m.file);
    if (!/^(Pteranodon|Pteranodon_v1|Meganeura_fly)$/.test(m.file) && !m.swim) assert.ok(I.hip > 0 && I.head > 0, m.file + ' hip and head measured');
    assert.ok(d.s > 0 && Number.isFinite(d.s), m.file + ' scale');
  }
});

test('grown ones: hips and head within a third of the real animal\'s, except the long-necks that rear their heads', () => {
  for (const k of KINDS) {
    const r = SIZES[k.id]; if (!(r.hip && r.head && k.size[1] === 'len') || k.group === 'baby') continue;
    const d = drawn(k.file), eh = d.hip / r.hip - 1, ed = d.head / r.head - 1;
    assert.ok(Math.abs(eh) < 0.34, k.id + ' hips ' + d.hip.toFixed(2) + ' against ' + r.hip);
    if (!['Diplodocus', 'Amargasaurus'].includes(k.id)) assert.ok(Math.abs(ed) < 0.34, k.id + ' head ' + d.head.toFixed(2) + ' against ' + r.head);
  }
});

test('the order by size makes sense against the real animals', () => {
  const D = Object.fromEntries(KINDS.map((k) => [k.id, drawn(k.file)]));
  // T. rex and Giganotosaurus about as tall; Therizinosaurus taller, but not by half again (it stood 4-5 m to T. rex's 4)
  assert.ok(D.Therizinosaurus.head > D.Tyrannosaurus.head && D.Therizinosaurus.head < 1.5 * D.Tyrannosaurus.head, 'Therizinosaurus beside T. rex');
  assert.ok(Math.abs(D.Giganotosaurus.head / D.Tyrannosaurus.head - 1) < 0.15, 'Giganotosaurus beside T. rex');
  assert.ok(D.Spinosaurus.hip < D.Tyrannosaurus.hip, 'Spinosaurus on its short legs: hips under T. rex\'s');
  // the raptors: Utahraptor > Deinonychus > Velociraptor, Velociraptor about a turkey (hips under a person's knee-to-hip)
  assert.ok(D.Utahraptor.hip > D.Deinonychus.hip && D.Deinonychus.hip > D.Velociraptor.hip, 'raptors in order');
  assert.ok(D.Velociraptor.hip < 0.6 && D.Utahraptor.head < 2.1, 'Velociraptor small, Utahraptor not huge');
  assert.ok(D.Dilophosaurus.head < 2.6, 'Dilophosaurus not huge');
  // Ankylosaurus low and long: longer than it is tall by three times or more
  assert.ok(D.Ankylosaurus.len > 3 * D.Ankylosaurus.hip, 'Ankylosaurus low and long');
  // the long-necks: Brachiosaurus the tallest of all; Diplodocus the longest of all
  for (const k of KINDS) if (k.id !== 'Brachiosaurus') assert.ok(D[k.id].tall < D.Brachiosaurus.tall, k.id + ' under Brachiosaurus');
  for (const k of KINDS) if (k.id !== 'Diplodocus') assert.ok(D[k.id].len < D.Diplodocus.len, k.id + ' shorter than Diplodocus');
});

test('the swimmers: grown by their length and body depth, each within a third of the real animal\'s', () => {
  for (const k of KINDS.filter((x) => x.group === 'swim')) {
    const r = SIZES[k.id], d = drawn(k.file);
    assert.ok(r.len && r.depth, k.id + ' has a real length and depth');
    assert.ok(Math.abs(d.len / r.len - 1) < 0.34, k.id + ' length ' + d.len.toFixed(2) + ' against ' + r.len);
    assert.ok(Math.abs(d.depth / r.depth - 1) < 0.34, k.id + ' depth ' + d.depth.toFixed(2) + ' against ' + r.depth);
  }
});
