/* The geometry of the organizer: every box, insert and base, calculated from the numbers in the geometry file (data -> geom). Used by the page and by the checks (node).
   organizerShapes(M, C): M = the Manifold library, C = the numbers. A cell is [column, row], its centre at column * 42, row * 42 (row 0 = front). z 0 = underside of a box foot.
   box(cells, units, rooms, how)  cells of one box, rooms = its spaces: lists of cells without a wall between them; how = {wall, ribs, holes} for a light box, or one with a flat floor
   insert(cells, units, spec)    for one space; spec = {type, up, turn, cols, rows, pliers, grooves, whole: the count of a grid or of lanes is for the whole space, not for every cell,
                                 a, b: the two halves of "half and half", each [fields along the wall between them, fields across it], share: how much of the space the first one gets, in %}; stands on z 0 as printed, in the box it sits at z = floor
   base(nx, ny, screws)          the plate under the boxes; its floor reaches below z 0 when it takes screws */
(function (root) {
  root.organizerShapes = function (M, C) {
    const { Manifold, CrossSection } = M, G = C.gridfinity, B = C.box, I = C.insert, K = C.click, g = G.grid, R = C.base.corner_r, ARC = 12, CLEAN = .002;
    const pool = [], keep = x => (pool.push(x), x);                  // the library's objects are not freed by themselves: mesh() empties the pool, or a long session fills the memory
    if (!M.watched) {
      M.watched = true; M.pool = pool;
      const made = c => Object.getPrototypeOf(c.prototype);           // where the methods of the library's objects really are
      for (const [on, names] of [[Manifold, ['union', 'difference', 'ofMesh', 'extrude', 'cylinder', 'compose', 'hull']], [made(Manifold), ['translate', 'rotate', 'simplify', 'subtract', 'warp', 'trimByPlane']], [CrossSection, ['ofPolygons', 'square', 'circle', 'union']], [made(CrossSection), ['add', 'subtract', 'intersect', 'offset', 'translate']]])
        for (const n of names) { if (typeof on[n] !== 'function') throw new Error(`the shape library has no ${n}`); const f = on[n]; on[n] = function (...a) { return keep(f.apply(this, a)); }; }
    }
    const IN = G.gap / 2 + B.wall, BODY = IN + I.play_per_side;       // from the grid line to the inside of a box, and to an insert
    const has = cells => { const s = new Set(cells.map(String)); return (i, j) => s.has(`${i},${j}`); };
    const range = (cells, a) => [Math.min(...cells.map(c => c[a])), Math.max(...cells.map(c => c[a]))];
    const isRect = cells => { const [a, b] = range(cells, 0), [c, d] = range(cells, 1); return (b - a + 1) * (d - c + 1) === cells.length; };

    /* The corners of a shape made of cells, loop by loop, the inside on the left: {x, y (grid corner), a, b (direction in and out), in: corner points outwards} */
    function corners(cells) {
      const on = has(cells), next = new Map(), key = (x, y) => `${x},${y}`;
      const edge = (x, y, dx, dy) => { const k = key(x, y); if (!next.has(k)) next.set(k, []); next.get(k).push([dx, dy]); };
      for (const [i, j] of cells) {
        if (!on(i, j - 1)) edge(i, j, 1, 0);
        if (!on(i + 1, j)) edge(i + 1, j, 0, 1);
        if (!on(i, j + 1)) edge(i + 1, j + 1, -1, 0);
        if (!on(i - 1, j)) edge(i, j + 1, 0, -1);
      }
      const loops = [];
      for (;;) {
        const first = [...next].find(([, v]) => v.length); if (!first) break;
        let [x, y] = first[0].split(',').map(Number), d = first[1][0]; const loop = [], x0 = x, y0 = y, d0 = d;
        do {
          const list = next.get(key(x, y)); list.splice(list.indexOf(d), 1); x += d[0]; y += d[1];
          const out = next.get(key(x, y)) || [], left = q => d[0] * q[1] - d[1] * q[0];
          const n = out.length ? out.reduce((p, q) => left(q) > left(p) ? q : p) : d0;          // two cells that touch only at a corner stay apart
          if (left(n)) loop.push({ x: (x - .5) * g, y: (y - .5) * g, a: d, b: n, convex: left(n) > 0 });
          d = n;
        } while (!(x === x0 && y === y0 && d === d0));
        loops.push(loop);
      }
      return loops;
    }
    /* The outline of cells, moved inwards by d. Corners are rounded about the same centres whatever d is, so walls keep their thickness around every corner.
       more(q, p): how much further out the side from corner q to corner p lies; where it differs, the corner between two sides is part of an ellipse */
    const outline = (cells, d, more = () => 0) => corners(cells).map(loop => loop.flatMap((q, k) => {
      const { x, y, a, b, convex } = q, n = loop.length, L = [[-a[1], a[0]], [-b[1], b[0]]], s = convex ? 1 : -1, r0 = R - s * (d - more(loop[(k + n - 1) % n], q)), r1 = R - s * (d - more(q, loop[(k + 1) % n])), cx = x + s * R * (L[0][0] + L[1][0]), cy = y + s * R * (L[0][1] + L[1][1]);
      return Array.from({ length: ARC + 1 }, (_, k) => { const t = k / ARC * Math.PI / 2, u = Math.cos(t), v = Math.sin(t); return [cx - s * (r0 * L[0][0] * u + r1 * L[1][0] * v), cy - s * (r0 * L[0][1] * u + r1 * L[1][1] * v)]; });
    }));
    /* The straight sides of a shape: run = the axis of a wall that ends on it, s = outwards, line = where, from / to = its straight part, mids = the middles of its cells */
    const sides = cells => corners(cells).flatMap(loop => loop.map((q, k) => {
      const p = loop[(k + 1) % loop.length], run = q.b[0] ? 1 : 0, [a, b] = (run ? [q.x, p.x] : [q.y, p.y]).sort((m, n) => m - n);
      return { run, s: run ? -q.b[0] : q.b[1], line: run ? q.y : q.x, from: a + R, to: b - R, mids: Array.from({ length: Math.round((b - a) / g) }, (_, i) => a + (i + .5) * g) };
    }));
    /* A solid whose outline changes with the height: [[d, z, more: see outline], ...] */
    function stack(cells, steps) {
      const rings = steps.map(([d, , more]) => outline(cells, d, more)), n = rings[0].reduce((s, l) => s + l.length, 0), v = [], f = [];
      rings.forEach((loops, k) => loops.forEach(l => l.forEach(([x, y]) => v.push(x, y, steps[k][1]))));
      for (let k = 0; k + 1 < rings.length; k++) {
        let at = k * n;
        for (const l of rings[k]) { for (let i = 0; i < l.length; i++) { const a = at + i, b = at + (i + 1) % l.length; f.push(a, b, b + n, a, b + n, a + n); } at += l.length; }
      }
      const last = (rings.length - 1) * n;
      for (const [a, b, c] of M.triangulate(rings[0])) f.push(c, b, a);
      for (const [a, b, c] of M.triangulate(rings[rings.length - 1])) f.push(last + a, last + b, last + c);
      const m = new M.Mesh({ numProp: 3, vertProperties: Float32Array.from(v), triVerts: Uint32Array.from(f) }); m.merge();
      return Manifold.ofMesh(m);
    }
    const bar = (x0, x1, y0, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
    const flat = polys => polys.length ? CrossSection.ofPolygons(polys, 'NonZero') : CrossSection.square(0);
    const rise = (section, z0, z1) => Manifold.extrude(section, z1 - z0).translate([0, 0, z0]);
    const rod = (x, y, d, z0, z1, d1 = d, n = 64) => Manifold.cylinder(z1 - z0, d / 2, d1 / 2, n).translate([x, y, z0]);
    const cup = z => z * G.unit;

    /* how = {wall, ribs: [per room: hollow foot with ribs, or closed floor], holes: [per room: with push-out holes or not; left out: all]}: a light box, the same one with material taken away inside. Without it: the standard box */
    function box(cells, units, rooms, how = null, screws = true) {
      const h = cup(units), e = G.gap / 2, zc = h - K.below_rim, gd = K.groove_depth, lo = K.groove_flat_below, up = K.groove_flat_above, bi = B.rim_bevel_in, s = B.screw_hole, bores = [];
      const feet = cells.map(c => stack([c], G.foot.map(([d, z]) => [e + d, z])));
      const body = Manifold.union([stack(cells, [[e, G.foot[3][1]], [e, h - B.rim_bevel_out], [e + B.rim_bevel_out, h]]), ...feet]);
const thin = how && thinned(units, how.wall), away = rooms.map(q => stack(q, [[IN, B.floor], ...(thin ? slimmer(cells, q, thin) : []), [IN, zc - lo - gd], [IN - gd, zc - lo], [IN - gd, zc + up], [IN, zc + up + gd], [IN, h - bi], [IN - bi, h], [IN - bi, h + 1]]));
      const open = k => how?.holes?.[k] !== false; rooms.forEach((q, k) => { if (open(k)) for (const [i, j] of q) away.push(rod(i * g, j * g, B.push_hole_d, -1, B.floor + 1)); });
      if (screws) for (const q of corners(cells).flat()) if (q.convex) {                     // one hole per outer corner, from below, closed at the top
        const m = g / 2 - s.from_cell_centre, x = q.x - m * (q.a[1] + q.b[1]), y = q.y + m * (q.a[0] + q.b[0]); bores.push([x, y]); away.push(rod(x, y, s.d, -1, s.depth));
      }
      rooms.forEach((q, k) => { if (how?.ribs?.[k]) for (const c of q) away.push(hollow(c, open(k), bores.filter(p => Math.abs(p[0] - c[0] * g) < g / 2 && Math.abs(p[1] - c[1] * g) < g / 2))); });
      return Manifold.difference(body, Manifold.union(away));
    }
    /* Where the walls of a light box are thin, from the height `from` to `to`: an outer wall gives way by `out`, a wall between two spaces on each side by `deep`. Null when nothing gets thinner, or the box is too low */
    function thinned(units, wall) {
      const q = B.thin, out = B.wall - wall, deep = IN - wall / 2, from = B.floor + q.low, to = cup(units) - K.below_rim - K.groove_flat_below - K.groove_depth - q.band; return wall < B.wall && to - from > 2 * deep + .5 ? { out, deep, from, to } : null;
    }
    /* These steps for one space of a box: every side for itself, at 45 degrees, so nothing overhangs. A side counts as a wall between two spaces when the box goes on behind all of it */
    function slimmer(cells, room, { out, deep, from, to }) {
      const on = has(cells), inner = (q, p) => { const n = Math.round(Math.hypot(p.x - q.x, p.y - q.y) / g), [a, b] = q.b; for (let i = 0; i < n; i++) if (!on(Math.round((q.x + a * (i + .5) * g + b * g / 2) / g), Math.round((q.y + b * (i + .5) * g - a * g / 2) / g))) return false; return true; };
      const by = t => (q, p) => Math.min(t, inner(q, p) ? deep : out); return [[0, from], [out, from + out], [deep, from + deep], [deep, to - deep], [out, to - out], [0, to]].map(([t, z]) => [IN, z, by(t)]);
    }
    /* What is taken out of the foot of one cell: all but its bottom, its shell, a ring around the push-out hole, four ribs from there into the corners and the walls of the screw holes (bores), which stand on these ribs. Without the hole the ribs cross in the middle. An insert stands on them, as high as on a closed floor, and can't rock */
    function hollow([i, j], hole, bores) {
      const q = B.thin, F = G.foot, e = G.gap / 2, x = i * g, y = j * g, r = q.rib, side = e + F[1][0] + q.shell, slope = e + F[3][0] + F[3][1] + q.shell * Math.SQRT2, z1 = B.floor + 1, near = hole ? B.push_hole_d / 2 + r / 2 : -r / 2, far = g / 2;
      const keep_ = hole ? [rod(x, y, B.push_hole_d + 2 * r, 0, z1)] : [], turned = (a, poly) => poly.map(([u, v]) => [x + u * a[0] - v * a[1], y + u * a[1] + v * a[0]]);
      for (const a of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) keep_.push(rise(flat([turned(a.map(v => v * Math.SQRT1_2), bar(near, far * 1.3, -r / 2, r / 2))]), 0, z1));
      for (const [u, v] of bores) keep_.push(rod(u, v, B.screw_hole.d + 2 * q.boss, 0, z1));
      return stack([[i, j]], [[side, q.bottom], [side, slope - side], [IN + .1, slope - IN - .1], [IN + .1, B.floor + .5]]).subtract(Manifold.union(keep_));
    }

    /* Where walls stand along one axis (0 = x, 1 = y): the box inside is filled with slots of at least `slot`. Where the space is stepped, a wall follows on the line of the step. */
    function places(cells, axis, slot, t, exact, total) {
      const [i0, i1] = range(cells, axis), lo = (i0 - .5) * g + IN, hi = (i1 + .5) * g - IN, step = new Map();
      for (const q of corners(cells).flat()) if (!q.convex) { const X = axis ? q.y : q.x, s = Math.sign(axis ? q.a[0] + q.b[0] : -(q.a[1] + q.b[1])); step.set(X, step.has(X) && step.get(X) !== s ? 0 : s); }
      const fixed = [...step].map(([X, s]) => X + s * (IN - t / 2)).sort((a, b) => a - b), out = [];
      const edges = [lo, ...fixed.flatMap(c => [c - t / 2, c + t / 2]), hi], own = total && shared(edges, total);
      for (let k = 0; k < edges.length; k += 2) {
        const a = edges[k], L = edges[k + 1] - a, n = own ? own[k / 2] : Math.max(1, exact ? Math.round((L + t) / (slot + t)) : Math.floor((L + t) / (slot + t) + 1e-3)), w = (L - (n - 1) * t) / n;
        for (let i = 1; i < n; i++) out.push(a + i * (w + t) - t / 2);
        if (k + 2 < edges.length) out.push(fixed[k / 2]);
      }
      return out;
    }
    /* A number of fields over the stretches between the steps of a space: always the widest one is divided next, every stretch gets at least one */
    function shared(edges, total) {
      const long = edges.flatMap((v, k) => k % 2 ? [v - edges[k - 1]] : []), n = long.map(() => 1);
      for (let i = long.length; i < total; i++) { const w = long.map((l, k) => l / n[k]); n[w.indexOf(Math.max(...w))]++; }
      return n;
    }
    const widths = (cells, axis, at, t) => { const [i0, i1] = range(cells, axis), e = [(i0 - .5) * g + IN, ...at.flatMap(c => [c - t / 2, c + t / 2]), (i1 + .5) * g - IN], w = []; for (let k = 0; k < e.length; k += 2) w.push(e[k + 1] - e[k]); return w; };

    /* The walls of an insert, seen from above. {bars: rectangles, long: [{axis the wall runs along, at, t, from, to}], ends: closed ends for lanes, slots, size} */
    function layout(cells, spec) {
      const T = C.slots[spec.type], [i0, i1] = range(cells, 0), [j0, j1] = range(cells, 1), nx = i1 - i0 + 1, ny = j1 - j0 + 1, far = [[(i0 - .5) * g, (i1 + .5) * g], [(j0 - .5) * g, (j1 + .5) * g]];
      const thick = s => s < I.wall_grid_up_to_slot ? I.wall_grid : I.wall, walls = [], turn = !!spec.turn;
      const add = (run, at, t, from = far[run][0], to = far[run][1]) => { for (const c of at) walls.push({ run, at: c, t, from, to }); };
      const span = a => far[a][1] - far[a][0] - 2 * IN; let ends = null, slot, across;
      if (T.kind === 'saddle') return { walls, ends: null, ...saddleAt(cells, spec) };
      if (T.kind === 'half' && (spec.a || spec.b || spec.share)) return halves(cells, spec, far, (ny <= nx) !== turn ? 1 : 0);
      if (T.kind === 'half') {
        across = (ny <= nx) !== turn ? 1 : 0; const run = 1 - across, t = I.wall_grid, [lo, hi] = [far[across][0] + IN, far[across][1] - IN];
        const n = places(cells, across, T.slot, t), m = Math.max(1, Math.round(span(across) / 2 / (T.slot + t))), last = n[m - 1], rest = hi - last - t / 2, w = I.wall;
        const k = Math.max(1, Math.round((rest + w) / (I.half_lane + T.wide_lane + 2 * w))), wide = (rest - k * I.half_lane - (2 * k - 1) * w) / k;
        add(run, n.slice(0, m), t); let at = last + t / 2;
        for (let q = 0; q < 2 * k - 1; q++) { at += (q % 2 ? wide : I.half_lane) + w; add(run, [at - w / 2], w); }
        const cross = places(cells, run, T.slot, t); add(across, cross, t, lo - 5, last);
        const one = widths(cells, across, n, t)[0], long = widths(cells, run, cross, t);
        return { walls, ends: { across, from: last }, slots: m * (cross.length + 1), lanes: 2 * k, size: [one, I.half_lane, wide], across, middle: last, across_first: m, halves: [{ n: [cross.length + 1, m], size: [long[0], one] }, { n: [1, 2 * k], size: [span(run), wide], narrow: I.half_lane }], wide: [last - t / 2 - lo, rest] };
      }
      let nc = 0, nr = 0;                                             // own: the number of columns and rows is given
      if (T.kind === 'own') { nc = spec.cols || 2; nr = spec.rows || 1; }
      const all = spec.whole && cells.length > 1 && (T.kind === 'grid' || T.kind === 'lanes') ? inOneCell(spec.type) : 0; if (all && T.kind === 'grid') nc = nr = all;          // so many in the whole space
      const lanes = T.kind === 'lanes' || (T.kind === 'own' && Math.min(nc, nr) === 1), given = T.kind === 'own' || !!all;
      if (lanes) {
        across = T.kind === 'own' ? (nr === 1 ? 0 : 1) : (nx > ny) !== turn ? 1 : 0; const run = 1 - across; let t = I.wall; slot = T.slot;
        if (given) { const n = all || Math.max(nc, nr); slot = (span(across) - (n - 1) * t) / n; }
        const at = places(cells, across, slot, t, given, all), w = widths(cells, across, at, t); add(run, at, t);
        return { walls, ends: { across, from: -Infinity }, slots: 0, lanes: w.length, size: [Math.min(...w)], across };
      }
      const size = [0, 1].map(a => given ? (n => { const t = thick((span(a) - (n - 1) * I.wall_grid) / n); return (span(a) - (n - 1) * t) / n; })(a ? nr : nc) : T.slot), t = thick(Math.min(...size)), w = [];
      for (const a of [0, 1]) { const at = places(cells, a, size[a], t, given, all); add(1 - a, at, t); w.push(widths(cells, a, at, t)); }
      const n = isRect(cells) ? w[0].length * w[1].length : null, open = sides(cells).some(q => !carriers(walls, q).length);      // large fields: a side without a wall to carry the click is closed, all around
      return { walls, ends: open ? { all: true } : null, slots: n, lanes: 0, size: w.map((q, a) => Math.min(...q) - (open ? (q.length < 3 ? 2 / q.length : 1) * (I.end_wall + I.play_per_side) : 0)) };
    }

    /* How many slots or lanes a kind of insert has in one cell: what its name says */
    const counted = new Map(), inOneCell = type => { if (!counted.has(type)) counted.set(type, layout([[0, 0]], { type }).walls.filter(w => w.run).length + 1); return counted.get(type); };

    /* Half and half with a half, or the place of the wall between them, set by the user. The first half is the front or the left one. A half that was not touched stays as designed: slots in the first, a narrow and a wide lane in the second */
    function halves(cells, spec, far, across) {
      const T = C.slots[spec.type], run = 1 - across, [lo, hi] = [far[across][0] + IN, far[across][1] - IN], along = [far[run][0] + IN, far[run][1] - IN], walls = [], LEAST = 2.4, usual = layout(cells, { type: spec.type, turn: spec.turn });
      const thick = s => s < I.wall_grid_up_to_slot ? I.wall_grid : I.wall, put = (dir, at, t, from, to) => walls.push({ run: dir, at, t, from, to });
      const mid = spec.share ? lo + (hi - lo) * spec.share / 100 : usual.middle, first = spec.a || [usual.slots / usual.across_first, usual.across_first], t0 = first[0] > 1 ? I.wall_grid : I.wall;
      /* One half between p and q: [n fields along the wall between the halves, m across it] */
      const field = ([n, m], p, q, from, to) => {
        const long = along[1] - along[0], most = [long, q - p].map(l => Math.max(1, Math.floor((l + I.wall_grid) / (LEAST + I.wall_grid)))); n = Math.min(n, most[0]); m = Math.min(m, most[1]);
        let t = n === 1 || m === 1 ? I.wall : thick(Math.min((long - (n - 1) * I.wall_grid) / n, (q - p - (m - 1) * I.wall_grid) / m)); if ((n === 1 ? (q - p - (m - 1) * t) / m : m === 1 ? (long - (n - 1) * t) / n : 9) < 4) t = I.wall_grid;          // lanes have the thicker wall, except very narrow ones
        const w = (q - p - (m - 1) * t) / m, l = (long - (n - 1) * t) / n; for (let i = 1; i < m; i++) put(run, p + i * (w + t) - t / 2, t, ...far[run]); for (let i = 1; i < n; i++) put(across, along[0] + i * (l + t) - t / 2, t, from, to);
        return { n: [n, m], size: [l, w], most: most.map(v => Math.min(12, v)) };
      };
      const a = field(first, lo, mid - t0 / 2, lo - 5, mid); put(run, mid, t0, ...far[run]); let b;
      if (spec.b) b = field(spec.b, mid + t0 / 2, hi, mid, hi + 5);
      else {                                                          // pairs of a narrow and a wide lane, as many as fit
        const p = mid + t0 / 2, rest = hi - p, w = I.wall, k = Math.max(1, Math.round((rest + w) / (I.half_lane + T.wide_lane + 2 * w))), wide = (rest - k * I.half_lane - (2 * k - 1) * w) / k; let at = p;
        if (wide >= I.half_lane) { for (let i = 0; i < 2 * k - 1; i++) { at += (i % 2 ? wide : I.half_lane) + w; put(run, at - w / 2, w, ...far[run]); } b = { n: [1, 2 * k], size: [along[1] - along[0], wide], narrow: I.half_lane, most: null }; }
        else b = field([1, 1], p, hi, mid, hi + 5);                   // no room for the pair any more: one lane
        b.most = [Math.floor((along[1] - along[0] + I.wall_grid) / (LEAST + I.wall_grid)), Math.floor((rest + I.wall_grid) / (LEAST + I.wall_grid))].map(v => Math.min(12, Math.max(1, v)));
      }
      const [n1, m1] = a.n, [n2, m2] = b.n, few = m1 + m2 < 4, ends = n1 > 1 && n2 > 1 ? null : few ? { all: true } : { across, from: n1 > 1 ? mid : -Infinity, to: n2 > 1 ? mid : Infinity };          // lanes get closed ends; with few walls everything is closed, so it clicks on all four sides
      const off = I.end_wall + I.play_per_side; for (const h of [a, b]) if (ends?.all) h.size = [h.size[0] - (h.n[0] < 3 ? 2 / h.n[0] : 1) * off, h.size[1] - off]; else if (h.n[0] === 1) h.size = [h.size[0] - 2 * off, h.size[1]];          // what the closed ends take
      return { walls, ends, slots: n1 * m1, lanes: m2, size: [Math.min(...a.size, ...b.size, b.narrow ?? 99)], across, middle: mid, halves: [a, b], wide: [mid - t0 / 2 - lo, hi - mid - t0 / 2] };
    }
    const carriers = (walls, q) => walls.filter(w => w.run === q.run && (q.s < 0 ? w.from < q.line + 6 : w.to > q.line - 6) && w.at - w.t / 2 >= q.from && w.at + w.t / 2 <= q.to);
    /* The click bumps of one side: at every cell the ends of the walls nearest its middle; else the walls nearest the middle of the side */
    function bumpsAt(L, q, kind) {
      const all = carriers(L.walls, q), pick = (mid, reach, both) => {
        const near = all.filter(w => Math.abs(w.at - mid) <= reach).sort((a, b) => Math.abs(a.at - mid) - Math.abs(b.at - mid)), one = near[0]; if (!one) return [];
        return both ? near.slice(0, 2) : Math.abs(one.at - mid) < 3 ? [one] : [one, ...near.filter(w => (w.at - mid) * (one.at - mid) < 0).slice(0, 1)];
      };
      if (kind === 'half' && q.run === L.across) return K.bump_on_slot_side ? q.mids.flatMap(m => pick(m, g / 2 - R, false).slice(0, 1)) : [];
      const found = q.mids.flatMap(m => pick(m, g / 2 - R, kind === 'half'));
      return found.length ? [...new Set(found)] : pick((q.from + q.to) / 2, 1e9, false);
    }

    function saddleAt(cells, spec) {                                  // the pliers spread over at least two cells; one ridge for every two
      const [i0, i1] = range(cells, 0), [j0, j1] = range(cells, 1), n = [i1 - i0 + 1, j1 - j0 + 1], q = C.saddle.cells_across, first = n[0] >= n[1] ? 0 : 1;
      let across = spec.turn ? 1 - first : first; if (n[across] < q) across = first;
      const k = Math.floor(n[across] / q), lo = ([i0, j0][across] - .5) * g, w = n[across] * g / k;
      const long = n[1 - across] * g - 2 * BODY, most = Math.max(1, Math.floor(long / C.saddle.plier_width)), grooves = Math.min(most, Math.max(0, spec.grooves || 0)), pitch = grooves ? long / grooves : 0, high = Math.min(C.saddle.wave_height, C.saddle.wave_share * pitch), from = ([j0, i0][across] - .5) * g + BODY;
      /* A soft wave along the ridge, a hollow for every pair of pliers: how far it stands out at v. The hollows are as deep as the plain ridge, so the pliers hang at the same height */
      const wave = v => grooves ? high * Math.abs(Math.sin(Math.PI * ((v - from) / pitch + .5))) ** 3 : 0;
      return { across, ridges: Array.from({ length: k }, (_, i) => lo + (i + .5) * w), length: long, from, most, grooves, pitch, wave, pliers: (grooves || most) * k, canTurn: n[1 - first] >= q };
    }
    const fits = (cells, type) => { const k = C.slots[type].kind; if (k === 'saddle') { const [a, b] = range(cells, 0), [c, d] = range(cells, 1); return isRect(cells) && Math.max(b - a, d - c) + 1 >= C.saddle.cells_across; } return k !== 'half' || isRect(cells); };
    /* The closed floor of an insert: three layers. Thicker where no wall passes over a push-out hole: there the finger would bend the floor instead of lifting the insert */
    function floorOf(cells, spec) {
      if (C.slots[spec.type].kind === 'saddle') return I.bottom_open; if (spec.up) return I.bottom;
      const near = B.push_hole_d / 2 - 2, { walls } = layout(cells, spec);
      return cells.every(c => walls.some(w => { const along = c[w.run] * g, off = c[1 - w.run] * g - w.at, gone = Math.max(w.from - along, along - w.to, 0); return Math.hypot(off, gone) <= near; })) ? I.bottom : I.bottom_open;
    }
    /* How far the tools stand up (units). A saddle finds its own height: the ridge has to reach the groove and the rim. */
    function raised(units, spec) {
      if (C.slots[spec.type].kind !== 'saddle') return Math.min(spec.up || 0, units - 5);
      const top = I.bottom_open + (spec.pliers || 130) - C.saddle.ridge_less_than_pliers, need = cup(units) - B.floor - 8;
      return [0, 5, 10].find(u => top + cup(u) >= need) ?? 10;
    }

    function insert(cells, units, spec) {
      const up = raised(units, spec), base = floorOf(cells, spec) + cup(up), top = cup(units) - I.below_rim - B.floor, zc = cup(units) - K.below_rim - B.floor, L = layout(cells, spec), whole = flat(outline(cells, BODY + .004));
      const out = K.bump_out, half = K.bump_flat / 2, parts = [stack(cells, [[BODY + I.bottom_bevel, 0], [BODY, I.bottom_bevel], [BODY, base]])];
      const profile = [[-.5, zc - half - K.bump_ramp_in], [0, zc - half - K.bump_ramp_in], [out, zc - half], [out, zc + half], [0, zc + half + K.bump_ramp_out], [-.5, zc + half + K.bump_ramp_out]];
      /* On the end of a wall that runs along `axis`: at = the grid line, v = place along it, s = side, w = width. Wider than its wall (t): it widens upwards at 45 degrees, nothing starts in mid-air */
      const bump = (axis, at, v, s, w, t = w) => {
        const e = at - s * BODY; w -= .02; let m = Manifold.extrude(flat([profile]), w).rotate([90, 0, 0]).translate([0, w / 2, 0]);
        if (w > t) { const z = profile[0][1], n = t / 2 - .01; m = Manifold.union([m, Manifold.hull([-.5, 0].flatMap(x => [[x, -w / 2, z + .01], [x, w / 2, z + .01], [x, -n, z - (w / 2 - n)], [x, n, z - (w / 2 - n)]]))]); }
        m = m.rotate([0, 0, axis ? (s > 0 ? 90 : -90) : (s > 0 ? 0 : 180)]);
        parts.push(m.translate(axis ? [v, e, 0] : [e, v, 0]));
      };
      if (L.ridges) {
        const S = C.saddle, H = (spec.pliers || 130) - S.ridge_less_than_pliers, r = S.ridge_top / 2, a = S.ridge_bottom / 2, run = 1 - L.across, [lo, hi] = range(cells, run), len = (hi - lo + 1) * g - 2 * BODY;
        const arc = Array.from({ length: 25 }, (_, k) => { const t = Math.PI * k / 24; return [r * Math.cos(t), base + H - r + r * Math.sin(t)]; }), foot = a + (a - r) * .5 / (H - r), shape = flat([[[-foot, base - .5], [foot, base - .5], ...arc]]);     // the flanks run on into the floor: no edge lies in its surface
        /* The plain ridge, bent into the wave: flanks and top stand out by the same amount all the way up, so nothing overhangs */
        const bend = p => { const d = L.wave(L.from + len - p[2]), top = base + H - r; if (p[1] > top) { p[0] *= (r + d) / r; p[1] = top + (p[1] - top) * (r + d) / r; } else p[0] += Math.sign(p[0]) * d; };
        const wide = z => z <= base ? a : a + (r - a) * (z - base) / (H - r);
        for (const v of L.ridges) {
          let m = (L.grooves ? Manifold.extrude(shape, len, L.grooves * 24 - 1).warp(bend) : Manifold.extrude(shape, len)).rotate([90, 0, 0]).translate([0, len / 2, 0]); const mid = (lo + hi) / 2 * g;
          m = L.across ? m.rotate([0, 0, 90]).translate([mid, v, 0]) : m.translate([v, mid, 0]); parts.push(m);
          if (zc + 1.2 < base + H - r) for (const s of [-1, 1]) bump(run, ((s > 0 ? hi : lo) + s / 2) * g, v, s, Math.min(S.bump_width, 2 * wide(zc + 1) - 1));
        }
        return Manifold.union(parts);
      }
      const bars = L.walls.map(w => w.run ? bar(w.at - w.t / 2, w.at + w.t / 2, w.from, w.to) : bar(w.from, w.to, w.at - w.t / 2, w.at + w.t / 2));
      let walls = flat(bars);
      if (L.ends) {                                                  // closed ends, or closed all around: a wall that follows the round corners
        const { across, from, to = Infinity, all } = L.ends, cut = all ? [] : sides(cells).filter(q => q.run === across).map(q => across ? bar(q.from, q.to, q.line - 3, q.line + 3) : bar(q.line - 3, q.line + 3, q.from, q.to));     // the straight sides along the lanes stay open: there the box is the wall
        let ring = whole.subtract(flat(outline(cells, BODY + I.end_wall + .004))); if (cut.length) ring = ring.subtract(flat(cut));
        if (from > -Infinity || to < Infinity) { const [p, q] = [Math.max(from, -1e4), Math.min(to, 1e4)]; ring = ring.intersect(flat([across ? bar(-1e4, 1e4, p, q) : bar(p, q, -1e4, 1e4)])); }
        walls = walls.add(ring);
      }
      parts.push(rise(walls.intersect(whole), Math.max(I.bottom_bevel, base - .5), top));
      const kind = C.slots[spec.type].kind;
      for (const q of sides(cells)) {
        const at = bumpsAt(L, q, kind); for (const w of at) bump(q.run, q.line, w.at, q.s, Math.max(K.bump_width, w.t), w.t);
        if (!at.length && L.ends && (L.ends.all || q.run !== L.across)) for (const m of q.mids) bump(q.run, q.line, m, q.s, 2);      // no wall ends here: on the closed end itself
      }
      return Manifold.union(parts);
    }

    /* The key that holds two parts of a base together, pushed in from below where the bars cross; the same for both kinds of base. Long along x, its middle on the joint.
       It follows the bars: a neck through the joint, behind it a wide part that the rim holds on to, then an arm along the crossing bar. grow = larger all around, longer = at its ends (for the pocket), pull = its teeth stand this much closer to the joint (for the key) */
    function keyFlat(grow = 0, longer = 0, pull = 0) {
      const q = C.key, c = C.base.corner_r, r = c - C.base.opening[1][0] + q.wall, arm = c - r, end = q.reach + longer, t0 = Math.asin((c - q.tip) / r);
      const arc = Array.from({ length: 9 }, (_, k) => { const t = t0 + (Math.PI / 2 - t0) * k / 8; return [c - r * Math.cos(t), c - r * Math.sin(t)]; });
      const go = [[q.shoulder - pull, q.neck / 2], [q.shoulder - pull, q.tip], ...arc, [end - .6, arm], [end, arm - .6]], back = [...go].reverse(), loop = [...go, ...back.map(([x, y]) => [x, -y]), ...go.map(([x, y]) => [-x, -y]), ...back.map(([x, y]) => [-x, y])].reverse();
      return flat([loop]).offset(-q.round, 'Round', 2, 24).offset(q.round + grow, 'Round', 2, 24);
    }
    /* The key as printed, the same both ways up: its ends are slit, so they give way like a clothes peg when their ribs go into the pocket; the ends slope, so a small screwdriver gets under them */
    function key() {
      const q = C.key, end = q.reach, arm = C.base.opening[1][0] - q.wall, box = (x0, x1, y) => CrossSection.square([x1 - x0, 2 * y], false).translate([x0, -y]), t = q.thick, mid = q.slope_high / 2;
      const slits = CrossSection.union([1, -1].map(a => a > 0 ? box(q.slit_from, end + 1, q.slit / 2) : box(-end - 1, -q.slit_from, q.slit / 2))), wide = v => box(-end - 1, end + 1, v), whole = keyFlat(0, 0, q.pull).intersect(wide(q.tooth)).subtract(slits), foot = keyFlat(-q.bevel, 0, q.pull).intersect(wide(q.tooth - q.bevel)).subtract(slits), r = 1.2;
      const ribs = k => CrossSection.union([1, -1].flatMap(a => [1, -1].map(b => CrossSection.circle(r, 32).translate([a * q.rib_at, b * (arm + k - r)])))).subtract(slits), cut = (sec, off) => sec.intersect(box(-end + off, end - off, 5));
      const low = [[foot, 0, .2, q.slope], [whole, .2, mid, q.slope], [whole, mid, 2 * mid, q.slope / 2]], out = low.flatMap(([sec, a, b, off]) => [rise(cut(sec, off), a, b), rise(cut(sec, off), t - b, t - a)]);
      return Manifold.union([...out, rise(whole, 2 * mid, t - 2 * mid), rise(CrossSection.union([whole.intersect(box(-end + q.slope, end - q.slope, 5)), ribs(q.rib - .15)]).intersect(box(-end + q.slope, end - q.slope, 5)), .4, t - .4), rise(CrossSection.union([whole.intersect(box(-end + q.slope, end - q.slope, 5)), ribs(q.rib)]).intersect(box(-end + q.slope, end - q.slope, 5)), .8, t - .8)]);
    }
    /* joins = the sides that meet another part, of 'l', 'r', 'f', 'b': a pocket from below for half a key at every crossing there */
    function base(nx, ny, screws, joins = '') {
      const Q = C.base, all = []; for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) all.push([i, j]);
      const low = screws ? -Q.floor : 0, b = Q.bottom_bevel, holes = [], s = Q.screw, m = B.screw_hole.from_cell_centre;
      const edge = { l: [[1, 0, 0], -.5 * g], r: [[-1, 0, 0], -(nx - .5) * g], f: [[0, 1, 0], -.5 * g], b: [[0, -1, 0], -(ny - .5) * g] };          // at a joint a part ends a little before the grid line
      const body = [...joins].reduce((m, k) => m.trimByPlane(edge[k][0], edge[k][1] + C.key.back), stack(all, [[b, low], [0, low + b], [0, Q.height]])), cut = Q.opening.filter(p => p[1] < Q.height), [d2, z2] = cut[cut.length - 1], [d3, z3] = Q.opening[cut.length], top = d2 + (d3 - d2) * (Q.height - z2) / (z3 - z2);
      const slope = [...cut, [top, Q.height], [top, Q.height + 1]];
      holes.push(stack([[0, 0]], screws ? slope : [[cut[0][0], -1], ...slope]));          // what is cut away in one cell, calculated once; the cells don't touch each other
      if (screws) {
        const o = flat(outline([[0, 0]], cut[0][0])), p = m - Q.pad, r = Q.pad_r, far = g / 2, pads = [], cone = (s.head_d - s.d) / 2;
        for (const [sx, sy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
          const arc = Array.from({ length: ARC + 1 }, (_, k) => { const t = Math.PI + k / ARC * Math.PI / 2; return [sx * (p + r + r * Math.cos(t)), sy * (p + r + r * Math.sin(t))]; });
          const poly = [...arc, [sx * far, sy * p], [sx * far, sy * far], [sx * p, sy * far]]; pads.push(sx * sy > 0 ? poly : poly.reverse());
          for (const [d, z0, z1, d1] of [[s.d, low - 1, 1], [s.head_d, low - 1, low + s.recess], [s.head_d, low + s.recess, low + s.recess + cone, s.d]]) holes.push(rod(sx * m, sy * m, d, z0, z1, d1, 32));
        }
        holes.push(rise(o.subtract(flat(pads)), low - 1, .5));
      }
      const whole = l => { const m = Manifold.union(l); m.volume(); return m; }, cell = whole(holes), away = all.map(([i, j]) => cell.translate([i * g, j * g, 0]));
      const q = C.key, pocket = joins ? [[q.play + .4, -1, q.mouth / 2], [q.play + .2, 0, q.mouth], [q.play, 0, q.depth]].map(([d, z0, z1]) => rise(keyFlat(d, q.pry), low + z0, low + z1)) : [], half = joins && whole(pocket), turned = joins && half.rotate([0, 0, 90]);          // wider at the mouth, where the first layer spreads
      const put = (x, y, turn) => away.push((turn ? turned : half).translate([x * g, y * g, 0]));
      for (const s of joins) if (s === 'l' || s === 'r') for (let j = 0; j + 1 < ny; j++) put(s === 'l' ? -.5 : nx - .5, j + .5, false); else for (let i = 0; i + 1 < nx; i++) put(i + .5, s === 'f' ? -.5 : ny - .5, true);
      return body.subtract(Manifold.compose(away));
    }

    /* A closed mesh, moved to the middle of its own size: {v, f, size, at (that middle), volume, area} */
    function mesh(raw) {
      const m = raw.simplify(CLEAN);                                  // faces that lie on each other leave needles thinner than this
      const bb = m.boundingBox(), at = [0, 1, 2].map(k => (bb.min[k] + bb.max[k]) / 2), q = m.getMesh(), n = q.numProp, v = new Float32Array(q.numVert * 3);
      for (let i = 0; i < q.numVert; i++) for (let k = 0; k < 3; k++) v[3 * i + k] = q.vertProperties[n * i + k] - at[k];
      const own = m.decompose(), out = { v, f: Uint32Array.from(q.triVerts), size: [0, 1, 2].map(k => bb.max[k] - bb.min[k]), at, volume: m.volume(), area: m.surfaceArea(), solids: own.length, status: m.status() };
      for (const x of [...own, ...M.pool.splice(0)]) x.delete();
      return out;
    }
    const block = (cells, units) => rise(flat(outline(cells, .25)), 0, units * 7);          // a stand-in for a box no printer takes: only to be seen
    let loops = null; const keyLoops = () => loops ??= keyFlat(0, 0, C.key.pull).toPolygons().map(l => [...l].map(p => [p[0], p[1]]));
    return { box, thinned, insert, base, key, keyLoops, block, mesh, floorOf, inOneCell, layout, outline, corners, sides, places, raised, fits, isRect, range, IN, BODY };
  };
})(typeof module === 'object' ? module.exports : window);
