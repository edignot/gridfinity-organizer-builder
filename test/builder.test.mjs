/* npm test: are the shapes closed, does every piece get a place, is the print file complete, is index.html up to date? About ten seconds */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import zlib from 'node:zlib';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import Module from '../vendor/manifold.mjs';
import { data, page } from '../build.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), at = f => path.join(ROOT, f), load = f => { const m = { exports: {} }; new Function('module', 'require', fs.readFileSync(at(f), 'utf8'))(m, createRequire(import.meta.url)); return m.exports; };
const D = data(), M = await Module({ wasmBinary: fs.readFileSync(at('vendor/manifold.wasm')) }); M.setup();
const S = load('src/shapes.js').organizerShapes(M, D.geom), L = load('src/design.js').organizerDesign(S, D), O = load('src/project.js').organizer;
const R = (x, y, w, h) => Array.from({ length: w * h }, (_, i) => [x + i % w, y + Math.floor(i / w)]);

/* A mesh is closed when every edge belongs to two triangles, once in each direction */
function closed({ f }) { const n = new Map(); for (let i = 0; i < f.length; i += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) { const k = `${f[i + a]},${f[i + b]}`; n.set(k, (n.get(k) || 0) + 1); } return [...n].every(([k, v]) => v === n.get(k.split(',').reverse().join())); }
const sound = (name, m) => { assert.equal(m.solids, 1, `${name}: one piece`); assert.ok(m.volume > 0 && closed(m), `${name}: closed`); };

test('boxes, inserts, bases and the key are closed and in one piece', () => {
  for (const [name, cells] of [['1 x 1', R(0, 0, 1, 1)], ['2 x 2', R(0, 0, 2, 2)], ['L', [[0, 0], [1, 0], [0, 1]]], ['3 x 2', R(0, 0, 3, 2)]]) {
    sound(`box ${name}`, S.mesh(S.box(cells, 10, [cells]))); sound(`box ${name}, all walls`, S.mesh(S.box(cells, 15, cells.map(c => [c]))));
    for (const rooms of [[cells], cells.map(c => [c])]) for (const wall of D.geom.box.walls) for (const on of [true, false]) for (const hole of [true, false]) {          // light boxes, with and without holes in the floor: the same outside, less inside
      const how = (wall, on) => ({ wall, ribs: rooms.map(() => on), holes: rooms.map(() => hole), infill: 12 }), full = () => S.box(cells, 10, rooms, how(1.2, false)), thin = () => S.box(cells, 10, rooms, how(wall, on)), more = thin().subtract(full()).volume(), a = S.mesh(full()), b = S.mesh(thin()), what = `box ${name}, walls ${wall}, ${on ? 'ribs' : 'closed floor'}, ${hole ? 'holes' : 'no holes'}, ${rooms.length} spaces`;
      sound(what, b); assert.deepEqual(b.size, a.size, what); assert.ok(more < .01, `${what}: adds nothing`); assert.ok(wall === 1.2 && !on ? b.volume === a.volume : b.volume < a.volume, `${what}: takes less`);
    }
    for (const { key, kind } of D.types) if (cells.length > 1 && (kind === 'grid' || kind === 'lanes')) sound(`${key} counted for ${name}`, S.mesh(S.insert(cells, 10, { type: key, whole: true })));
    if (S.isRect(cells)) for (const more of [{ a: [5, 2] }, { b: [1, 3], share: 70 }, { a: [1, 1], b: [1, 1] }, { a: [1, 2], b: [4, 1], turn: true }]) sound(`half and half ${JSON.stringify(more)} in ${name}`, S.mesh(S.insert(cells, 10, { type: 'half-and-half', ...more })));
    for (const { key } of D.types) if (S.fits(cells, key)) sound(`${key} in ${name}`, S.mesh(S.insert(cells, 10, { type: key, up: 0, cols: 2, rows: 1, pliers: 100, grooves: 3 })));
  }
  for (const joins of ['', 'l', 'rb', 'lrfb']) for (const screws of [true, false]) sound(`base, joints ${joins || 'none'}`, S.mesh(S.base(3, 2, screws, joins))); sound('key', S.mesh(S.key()));
});

test('a grid has as many slots as its name says, in a space of any size', () => {
  for (const [w, h] of [[1, 1], [2, 1], [2, 2], [4, 3]]) for (const [type, n] of [['25-slots', 25], ['16-slots', 16], ['9-slots', 9], ['4-slots', 4]]) assert.equal(S.layout(R(0, 0, w, h), { type, whole: true }).slots, n, `${type} in ${w} x ${h}`);
  assert.equal(S.layout(R(0, 0, 2, 2), { type: '25-slots' }).slots, 100, 'per cell');
});

test('light boxes: ribs only under inserts, and the inserts stay the same', () => {
  const d = way => L.clean({ base: [2, 2], plate: 'none', ...way, boxes: [{ cells: R(0, 0, 2, 1), units: 10, fill: { '0,0': { type: '9-slots' } } }] }), of = (way, kind) => L.pieces(d(way)).filter(q => q.kind === kind);
  assert.equal(of({}, 'box')[0].args[3], null); assert.deepEqual(of({ weight: 'light' }, 'box')[0].args[3], { wall: .84, ribs: [true, false], infill: 12 });
  assert.deepEqual(of({ weight: 'light' }, 'insert'), of({}, 'insert')); assert.ok(L.boxes(d({}), { weight: 'light' }).g < .85 * L.boxes(d({})).g);
});

test('ribs and holes nowhere, under inserts or everywhere; pockets for keys on every side of a base for screws', () => {
  const d = (ribs, holes) => L.clean({ base: [2, 1], plate: 'screws', weight: 'own', make: { wall: 1.2, ribs, holes, infill: 12 }, boxes: [{ cells: R(0, 0, 2, 1), units: 5, fill: { '0,0': { type: '9-slots' } } }] }), how = (...w) => L.pieces(d(...w)).find(q => q.kind === 'box').args[3];
  assert.equal(how('none', 'all'), null); assert.deepEqual(how('all', 'none'), { wall: 1.2, ribs: [true, true], infill: 12, holes: [false, false] }); assert.deepEqual(how('inserts', 'inserts'), { wall: 1.2, ribs: [true, false], infill: 12, holes: [true, false] });
  const list = L.pieces(d('none', 'all')); assert.deepEqual(list.find(q => q.kind === 'base').args, [2, 1, true, 'fb']); assert.equal(list.find(q => q.kind === 'key').n, 0); assert.ok(!L.pieces({ ...d('none', 'all'), plate: 'plain' }).some(q => q.kind === 'key'));
});

test('a base pulled at the left or the front keeps every box in its place', () => {
  const d = L.clean({ base: [4, 4], boxes: [{ cells: R(1, 1, 2, 2), units: 5 }] });
  for (const a of [0, 1]) { const more = L.resized(d, a, 6, true).design, less = L.resized(d, a, 3, true).design; assert.deepEqual(more.boxes[0].cells[0], a ? [1, 3] : [3, 1]); assert.deepEqual(less.boxes[0].cells[0], a ? [1, 0] : [0, 1]); assert.equal(less.boxes[0].cells.length, 4); }
});

test('a base of any size is cut into parts the printer takes, without a gap', () => {
  for (const printer of Object.keys(D.printers)) for (const base of [[1, 1], [4, 4], [8, 5], [13, 7], [50, 50]]) {
    const d = L.clean({ base, printer, plate: 'plain', boxes: [] }), { list } = L.parts(d), all = list.flatMap(p => R(...p)).map(String);
    assert.equal(all.length, base[0] * base[1]); assert.equal(new Set(all).size, all.length); assert.ok(list.every(p => !L.tooBig(d, R(0, 0, p[2], p[3]))), `${printer} ${base}`);
  }
});

test('every piece lies on a plate, and the print file is complete', async () => {
  const d = L.clean({ base: [8, 5], plate: 'screws', boxes: [{ cells: R(0, 0, 2, 2), units: 15, fill: { '0,0': { type: '25-slots' }, '1,1': { type: '9-slots' } } }, { cells: [[3, 0], [4, 0], [3, 1]], units: 5, open: ['3,0,x', '3,0,y'], fill: { '3,0': { type: '3-lanes' } } }] });
  const list = L.chosen(d, L.pieces(d)).map(q => { const mesh = S.mesh(S[q.kind](...q.args)); return { ...q, mesh, zones: L.zones(q, mesh) }; }), P = L.who(d);
  for (const how of L.WAYS) {
    const plates = L.filled(list, P, how), n = new Map();
    for (const p of plates) { assert.ok(p.min > 0 && p.g > 0); for (const [k, x, y] of p.items) { n.set(k, (n.get(k) || 0) + 1); assert.ok(Math.abs(x) < P.bed[0] / 2 && Math.abs(y) < P.bed[1] / 2); } }
    for (const q of list) assert.equal(n.get(q.key), q.n, `${how}: ${q.name}`);
    if (how === 'few') assert.ok(plates.every(p => p.names.length === 1), 'one filament on each plate');
  }
  const small = L.clean({ base: [2, 1], plate: 'none', lay: 'one', boxes: [{ cells: R(0, 0, 1, 1), units: 5, fill: { '0,0': { type: '9-slots' } } }] }), two = L.chosen(small, L.pieces(small)).map(q => { const mesh = S.mesh(S[q.kind](...q.args)); return { ...q, mesh, zones: L.zones(q, mesh) }; }), one = L.plates(two, P, 'one');
  assert.equal(one.length, 1); assert.ok(one[0].tower && one[0].swaps > 50 && one[0].g > L.plates(two, P).reduce((s, p) => s + p.g, 0), 'two filaments on one plate: a prime tower, and more filament');
  for (const printer of Object.keys(D.printers)) {
    const [same, far] = ['#161618', '#f2c200'].map(c => { const P = L.who(L.clean({ ...small, printer, fil: [{ k: 'petg', c: '#161618' }, { k: 'bambu-cf', c }] })), sum = L.plates(two, P).reduce((s, p) => s + p.g, 0); return [L.plates(two, P, 'one')[0].g - sum, P.heads]; });
    assert.ok(same[0] > 0 && (same[1] > 1 ? Math.abs(same[0] - far[0]) < .01 : far[0] > same[0] + 5), `${printer}: colours far apart waste more filament, but not when each has a nozzle of its own: ${same} ${far}`);
  }
  const plates = L.filled(list, P, d.lay), zip = Buffer.from(await O.project(D, d, P, plates, list)), text = zip.toString('latin1'); assert.equal(zip.readUInt32LE(0), 0x04034b50);
  for (const f of ['[Content_Types].xml', '3D/3dmodel.model', 'Metadata/project_settings.config', 'Metadata/model_settings.config']) assert.ok(text.includes(f), f);
});

test('index.html is made from these sources (npm run build)', () => {
  const open = html => html.replace(/"b64":"([^"]+)"/, (_, b) => zlib.inflateRawSync(Buffer.from(b, 'base64')).toString());     // unpacked, because another version of Node may pack the same settings differently
  assert.ok(open(fs.readFileSync(at('index.html'), 'utf8')) === open(page()), 'index.html is out of date: run npm run build');
});
