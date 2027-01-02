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
    for (const rooms of [[cells], cells.map(c => [c])]) for (const wall of D.geom.box.walls.filter(w => w <= D.geom.box.wall)) for (const on of [true, false]) for (const hole of [true, false]) {          // light boxes, with and without holes in the floor: the same outside, less inside
      const how = (wall, on) => ({ wall, ribs: rooms.map(() => on), holes: rooms.map(() => hole), infill: 12 }), full = () => S.box(cells, 10, rooms, how(1.2, false)), thin = () => S.box(cells, 10, rooms, how(wall, on)), more = thin().subtract(full()).volume(), a = S.mesh(full()), b = S.mesh(thin()), what = `box ${name}, walls ${wall}, ${on ? 'ribs' : 'closed floor'}, ${hole ? 'holes' : 'no holes'}, ${rooms.length} spaces`;
      sound(what, b); assert.deepEqual(b.size, a.size, what); assert.ok(more < .01, `${what}: adds nothing`); assert.ok(wall === 1.2 && !on ? b.volume === a.volume : b.volume < a.volume, `${what}: takes less`);
    }
    for (const { key, kind } of D.types) if (cells.length > 1 && (kind === 'grid' || kind === 'lanes')) sound(`${key} counted for ${name}`, S.mesh(S.insert(cells, 10, { type: key, whole: true })));
    if (S.isRect(cells)) for (const more of [{ a: [5, 2] }, { b: [1, 3], share: 70 }, { a: [1, 1], b: [1, 1] }, { a: [1, 2], b: [4, 1], turn: true }]) sound(`half and half ${JSON.stringify(more)} in ${name}`, S.mesh(S.insert(cells, 10, { type: 'half-and-half', ...more })));
    for (const { key } of D.types) if (S.fits(cells, key)) sound(`${key} in ${name}`, S.mesh(S.insert(cells, 10, { type: key, up: 0, cols: 2, rows: 1, pliers: 100, grooves: 3 })));
  }
  for (const joins of ['', 'l', 'rb', 'lrfb']) for (const kind of [true, false, 'magnets']) sound(`base ${kind}, joints ${joins || 'none'}`, S.mesh(S.base(3, 2, kind, joins))); sound('pin', S.mesh(S.key()));
});

test('a grid has as many slots as its name says, in a space of any size', () => {
  for (const [w, h] of [[1, 1], [2, 1], [2, 2], [4, 3]]) for (const [type, n] of [['25-slots', 25], ['16-slots', 16], ['9-slots', 9], ['4-slots', 4]]) assert.equal(S.layout(R(0, 0, w, h), { type, whole: true }).slots, n, `${type} in ${w} x ${h}`);
  assert.equal(S.layout(R(0, 0, 2, 2), { type: '25-slots' }).slots, 100, 'per cell');
});

const design = way => L.clean({ base: [2, 2], plate: 'none', ...way, boxes: [{ cells: R(0, 0, 2, 1), units: 10, fill: { '0,0': { type: '9-slots' } } }] }), of = (d, kind) => L.pieces(d).filter(q => q.kind === kind), how = d => of(d, 'box')[0].args[3];

test('light boxes: ribs only under inserts, and the inserts stay the same', () => {
  const light = { make: { wall: .84, ribs: 'inserts', layers: 4 } }; assert.equal(how(design({})), null);
  assert.equal(how(design(light)).wall, .84); assert.deepEqual(how(design(light)).ribs, [true, false]); assert.deepEqual(how(design({ weight: 'light' })), how(design(light)), 'a design saved by the first version');
  assert.deepEqual(of(design(light), 'insert'), of(design({}), 'insert')); assert.ok(L.boxes(design({}), light).g < .85 * L.boxes(design({})).g);
});

test('the bottom of a box: closed, ribs, classic hollow; holes nowhere, under inserts or everywhere', () => {
  const make = (ribs, holes, more) => how(design({ make: { ribs, holes, ...more } }));
  assert.equal(make('none', 'all'), null); assert.deepEqual([make('all', 'none').ribs, make('all', 'none').holes], [[true, true], [false, false]]); assert.deepEqual([make('inserts', 'inserts').ribs, make('inserts', 'inserts').holes], [[true, false], [true, false]]);
  for (const layers of [3, 4, 5]) { const h = make('bare', 'all', { layers }); assert.deepEqual(h.ribs, [true, 'bare'], 'an insert stands on ribs'); assert.equal(h.bottom, +(layers * .2).toFixed(1)); }
  const cells = R(0, 0, 2, 2), usual = S.mesh(S.box(cells, 5, [cells])), hollow = n => S.mesh(S.box(cells, 5, [cells], { wall: 1.2, ribs: ['bare'], holes: [false], infill: 12, layers: n, bottom: n * .2 }));
  for (const n of [3, 4, 5]) { sound(`classic bottom, ${n} layers`, hollow(n)); assert.deepEqual(hollow(n).size, usual.size); } assert.ok(hollow(3).volume < hollow(5).volume && hollow(5).volume < usual.volume);
});

test('settings of a single box are only in that box', () => {
  const d = L.clean({ base: [4, 1], plate: 'none', make: { infill: 20 }, boxes: [{ cells: R(0, 0, 2, 1), units: 5 }, { cells: R(2, 0, 2, 1), units: 5, own: { wall: .84, infill: 40 } }] }), [a, b] = of(d, 'box').map(q => q.args[3]);
  assert.deepEqual([a.wall, a.infill, b.wall, b.infill], [1.2, 20, .84, 40]);
});

test('a stackable box: another box stands in its rim, and it is as much higher as the rim', () => {
  const cells = R(0, 0, 2, 1), high = 35, plainBox = () => S.box(cells, 5, [cells]), lip = () => S.box(cells, 5, [cells], { wall: 1.2, ribs: [false], holes: [true], infill: 12, layers: 5, lip: true }), m = S.mesh(lip()), clash = x => lip().intersect(plainBox().translate([x, 0, high])).volume();
  sound('stackable box', m); assert.ok(Math.abs(m.size[2] - S.mesh(plainBox()).size[2] - D.geom.box.lip.height) < .01); assert.ok(clash(0) < .01, 'nothing overlaps'); assert.ok(clash(.6) > .01, 'and it can\'t slide');
  const d = L.clean({ base: [2, 1], plate: 'none', make: { rim: 'stack' }, boxes: [{ cells, units: 5, fill: { '0,0': { type: '9-slots' } } }] }); assert.ok(!how(d)?.lip, 'a box with an insert keeps its plain rim');
});

test('screws, magnets and pins are counted', () => {
  const d = way => L.clean({ base: [8, 5], boxes: [{ cells: R(0, 0, 2, 2), units: 5 }, { cells: R(2, 0, 1, 1), units: 5 }], ...way }), pins = way => L.pieces(d({ printer: 'x1c', ...way })).find(q => q.kind === 'key')?.n;
  assert.equal(L.held(d({ plate: 'screws' })).screws, 8); assert.equal(L.held(d({ plate: 'screws', make: { spots: 'all' } })).screws, 20); assert.equal(L.held(d({ plate: 'magnets', make: { under: 'magnets' } })).magnets, 16); assert.equal(L.held(d({ plate: 'magnets' })).other.length, 2, 'boxes for screws on a base for magnets are named');
  assert.ok(pins({ plate: 'plain' }) > 0); assert.equal(pins({ plate: 'plain', join: false }), undefined); assert.equal(pins({ plate: 'none' }), undefined); assert.deepEqual(of(L.clean({ base: [2, 1], plate: 'plain', boxes: [] }), 'base')[0].args, [2, 1, false, 'fb']);
});

test('sturdier inserts keep their slots and their size; Automatic takes the lightest that is enough', () => {
  const cells = R(0, 0, 3, 2), spec = { type: 'own', cols: 3, rows: 2 }, usual = S.layout(cells, spec), one = firm => S.mesh(S.insert(cells, 15, L.sturdy(cells, 15, { ...spec, firm })));
  for (const ends of [undefined, 'tee', 'arch', 'frame']) for (const wall of [undefined, ...D.geom.insert.walls]) for (const layers of D.geom.insert.layers) { const m = one({ layers, ...(wall && { wall }), ...(ends && { ends }) }); sound(`insert, walls ${wall}, ends ${ends}, ${layers} layers`, m); assert.equal(S.layout(cells, { ...spec, ends, wall }).walls.length, usual.walls.length); }
  const [light, strong, heavy] = ['light', 'strong', 'heavy'].map(k => one(k).volume); assert.ok(light < strong && strong < heavy); const bends = L.gives(cells, 15, L.sturdy(cells, 15, spec)); assert.ok(bends <= D.geom.insert.gives && bends < L.gives(cells, 15, L.sturdy(cells, 15, { ...spec, firm: 'light' }))); assert.equal(L.needs(R(0, 0, 1, 1), 15, { type: '25-slots' }), 'light');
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

test('walls inside a box get no dots of infill, but a stepped wall between two spaces keeps what holds it together', async () => {
  const part = (zip, name) => { const h = zip.indexOf(name) - 30; if (h < 0) return ''; const from = h + 30 + zip.readUInt16LE(h + 26) + zip.readUInt16LE(h + 28), raw = zip.subarray(from, from + zip.readUInt32LE(h + 18)); return (zip.readUInt16LE(h + 8) ? zlib.inflateRawSync(raw) : raw).toString(); };
  const heights = async (cells, open, nozzle, wall) => { const d = L.clean({ base: [3, 2], plate: 'none', nozzle, make: { wall }, boxes: [{ cells, units: 10, open, fill: {} }] }), P = L.who(d), list = L.chosen(d, L.pieces(d)).map(q => { const mesh = S.mesh(S[q.kind](...q.args)); return { ...q, mesh, zones: L.zones(q, mesh) }; }); return (part(Buffer.from(await O.project(D, d, P, L.filled(list, P, d.lay), list)), 'Metadata/layer_config_ranges.xml').match(/min_z="[\d.]+" max_z="[\d.]+"/g) ?? []).join(); };
  const four = R(0, 0, 2, 2), step = [[0, 0], [1, 0], [1, 1], [2, 1]], two = ['0,0,x', '1,1,x'];
  assert.equal(await heights(four, [], .6, 1.2), 'min_z="6.00" max_z="69.40"'); assert.equal(await heights(four, [], .4, 1), 'min_z="8.20" max_z="50.20"'); assert.equal(await heights(four, [], .4, 1.2), '', 'the 0.4 nozzle with usual walls: infill joins their skins');
  assert.equal(await heights(step, two, .6, 1.6), '', 'stepped'); assert.equal(await heights(step, two, .4, 1), '', 'stepped'); assert.equal(await heights([[0, 0]], [], .6, 1.2), '', 'one space');
});

test('print speed: Fast is quicker than Standard, Fastest quicker still, with every printer and nozzle; the pieces stay the same', () => {
  const set = (o = {}) => L.clean({ base: [2, 2], plate: 'none', boxes: [{ cells: R(0, 0, 2, 2), units: 15, fill: { '0,0': { type: '9-slots' } } }], ...o }), list = L.chosen(set(), L.pieces(set())).map(q => { const mesh = S.mesh(S[q.kind](...q.args)); return { ...q, mesh, zones: L.zones(q, mesh) }; });
  assert.equal(L.printing(set()).speed, 'standard'); assert.equal(L.printing(set({ speed: 'warp' })).speed, 'standard');
  for (const printer of Object.keys(D.printers)) for (const nozzle of [.4, .6]) {
    const min = L.SPEEDS.map(speed => L.plates(list, L.who(set({ printer, nozzle, speed }))).reduce((s, p) => s + p.min, 0)); assert.ok(min[0] > min[1] && min[1] >= min[2], `${printer} ${nozzle}: ${min.map(Math.round)}`);
  }
  assert.deepEqual(L.pieces(set({ speed: 'fastest' })).map(q => q.key), L.pieces(set()).map(q => q.key));
});

test('index.html is made from these sources (npm run build)', () => {
  const open = html => html.replace(/"b64":"([^"]+)"/, (_, b) => zlib.inflateRawSync(Buffer.from(b, 'base64')).toString());     // unpacked, because another version of Node may pack the same settings differently
  assert.ok(open(fs.readFileSync(at('index.html'), 'utf8')) === open(page()), 'index.html is out of date: run npm run build');
});
