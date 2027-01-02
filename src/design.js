/* What a design is made of: used by the page and by the checks (node).
   design = {base: [columns, rows], printer: one of D.printers or an own one {name, w, d: its bed}, nozzle: 0.4 | 0.6, speed: "standard" | "fast" | "fastest", fil: [boxes and base, inserts], each {k: one of D.fils, c: colour} or an own one {k: "own", kind: one of D.kinds, name, nozzle, bed: temperatures, c},
             plate: "plain" = a frame without a floor | "screws" | "magnets" | "none", join: true = the base has pockets for connection pins on every edge,
             make: how all boxes are built: {wall in mm, ribs: "none" = closed floor | "inserts" = hollow feet with ribs in every space with an insert | "all" | "bare" = hollow without ribs, the feet show from inside (classic; a space with an insert gets ribs), layers: of the bottom, holes to push an insert out: "none" | "inserts" | "all", infill in %, under = holes from below: "none" | "screws" | "magnets", spots = where these are: "corners" = the outer corners of the box | "all" = all four corners of every cell}, want: {key of a piece: how many to print, when not as many as in the design; the page asks this anew for every print and never keeps it},
             split: [[column, row, wide, deep], ...] = the parts of the base as the user cut them; left out: the builder cuts,
             boxes: [{cells: [[column, row], ...], units, open: ["i,j,x" = no wall between i,j and i+1,j; "i,j,y" = between i,j and i,j+1], fill: {"i,j": spec}, own: {what of make this box has different}}]}; spec: see insert() in shapes.js
   organizerDesign(S, D): S = shapes.js, D = what build.mjs -> data() gives. P = who(design): the printer with its nozzle and both filaments, and how fast it is.
   Rule for the page: whatever can be added can be taken away in the same place; no step is refused without a reason to see. */
(function (root) {
  root.organizerDesign = function (S, D) {
    const MOST = 50;                                               // columns and rows of the largest base
    const id = c => `${c[0]},${c[1]}`, same = (a, b) => a[0] === b[0] && a[1] === b[1], has = (cells, c) => cells.some(q => same(q, c)), AROUND = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    const wall = (a, b) => a[0] < b[0] ? `${id(a)},x` : a[0] > b[0] ? `${id(b)},x` : a[1] < b[1] ? `${id(a)},y` : `${id(b)},y`;
    const pairs = cells => { const on = new Set(cells.map(id)); return cells.flatMap(c => [[1, 0], [0, 1]].map(d => [c, [c[0] + d[0], c[1] + d[1]]]).filter(([, b]) => on.has(id(b)))); };
    const group = (cells, joined) => {                              // cells that hang together
      const left = [...cells], out = [];
      while (left.length) { const todo = [left.shift()], room = []; while (todo.length) { const c = todo.pop(); room.push(c); for (let i = left.length - 1; i >= 0; i--) if (Math.abs(left[i][0] - c[0]) + Math.abs(left[i][1] - c[1]) === 1 && joined(c, left[i])) todo.push(...left.splice(i, 1)); } out.push(room); }
      return out;
    };
    const oneSpace = cells => group(cells, () => true).length === 1;
    const order = cells => [...cells].sort((a, b) => b[1] - a[1] || a[0] - b[0]);          // from the back left, row by row
    /* The spaces of a box, each with what goes in: [{cells, spec}] */
    function rooms(box) {
      const open = new Set(box.open);
      return group(order(box.cells), (a, b) => open.has(wall(a, b))).map(q => { const cells = order(q), spec = cells.map(c => box.fill[id(c)]).find(Boolean) || null; return { cells, spec: spec && S.fits(cells, spec.type) ? spec : null }; });
    }
    const roomOf = (box, c) => rooms(box).find(r => has(r.cells, c));
    /* Every cell knows what goes into its space: so it stays when the space is cut */
    const spread = box => ({ ...box, fill: Object.fromEntries(rooms(box).flatMap(r => r.spec ? r.cells.map(c => [id(c), r.spec]) : [])) });
    /* The same before walls come out; a cell without an insert is marked with null, so it is empty again when they are back */
    const marked = box => ({ ...(rooms(box).some(r => r.spec) && Object.fromEntries(box.cells.map(c => [id(c), null]))), ...spread(box).fill, ...box.fill });
    /* Take the wall between a and b out, or put it back; then every cell gets back what it had, if nothing else was chosen meanwhile. Back: the whole straight wall through this space; if the space still hangs together, all its walls. */
    function flip(box, a, b) {
      const open = new Set(box.open), k = wall(a, b), one = roomOf(box, a);
      if (!has(one.cells, b)) { open.add(k); return { ...box, fill: marked(box), open: [...open] }; }
      box = { ...box, fill: { ...spread(box).fill, ...box.fill } }; const ax = a[0] === b[0] ? 1 : 0, at = Math.min(a[ax], b[ax]), in_ = pairs(one.cells);
      for (const [p, q] of in_) if (p[ax] === at && q[ax] === at + 1) open.delete(wall(p, q));
      if (has(group(one.cells, (p, q) => open.has(wall(p, q))).find(r => has(r, a)), b)) for (const [p, q] of in_) open.delete(wall(p, q));
      return { ...box, open: [...open] };
    }
    /* Several walls one after the other, [[a, b], ...]: out = taken out, else put back; what is so already stays */
    const sweep = (box, list, out) => list.reduce((b, [p, q]) => has(roomOf(b, p).cells, q) === out ? b : flip(b, p, q), box);
    const allWalls = (box, on) => ({ ...box, fill: on ? { ...spread(box).fill, ...box.fill } : marked(box), open: on ? [] : pairs(box.cells).map(([a, b]) => wall(a, b)) });
    const walls = box => { const at = new Map(rooms(box).flatMap((r, i) => r.cells.map(c => [id(c), i]))); return pairs(box.cells).map(([a, b]) => ({ a, b, open: at.get(id(a)) === at.get(id(b)) })); };
    function grow(box, c) {                                         // a box without walls inside stays without
      const p = walls(box), bare = p.length && p.every(q => q.open), cells = [...box.cells, c];
      return { ...box, cells, open: bare ? pairs(cells).map(([a, b]) => wall(a, b)) : box.open };
    }
    /* Take cells away. What doesn't hang together any more becomes a box of its own: returns the boxes that are left */
    function drop(box, gone) {
      box = spread(box); const left = box.cells.filter(c => !has(gone, c));
      return group(left, () => true).map(q => { const cells = left.filter(c => has(q, c)), ok = new Set(pairs(cells).map(([a, b]) => wall(a, b))); return { ...box, cells, open: box.open.filter(k => ok.has(k)), fill: Object.fromEntries(cells.filter(c => box.fill[id(c)]).map(c => [id(c), box.fill[id(c)]])) }; });
    }
    function shift(box, dx, dy) {
      const m = k => { const [i, j, w] = k.split(','); return [+i + dx, +j + dy, w].filter(q => q !== undefined).join(','); };
      return { ...box, cells: box.cells.map(c => [c[0] + dx, c[1] + dy]), open: box.open.map(m), fill: Object.fromEntries(Object.entries(box.fill).map(([k, v]) => [m(k), v])) };
    }
    const stands = new WeakMap(), owner = boxes => { let m = stands.get(boxes); if (!m) { m = new Map(); boxes.forEach((b, i) => b.cells.forEach(c => m.set(id(c), i))); stands.set(boxes, m); } return m; };          // which box stands on a cell; a list of boxes is never changed, always made new
    const within = (d, c) => c[0] >= 0 && c[1] >= 0 && c[0] < d.base[0] && c[1] < d.base[1], free = (d, c, but) => { if (!within(d, c)) return false; const n = owner(d.boxes).get(id(c)); return n === undefined || n === but; };
    const fits = (d, box, but) => box.cells.every(c => free(d, c, but));
    /* Box n moved by dx, dy; boxes that stand there change places with it. Returns all boxes, or null when that doesn't work out */
    function place(d, n, dx, dy) {
      const to = shift(d.boxes[n], dx, dy), on = b => b.cells.every(c => c[0] >= 0 && c[1] >= 0 && c[0] < d.base[0] && c[1] < d.base[1]); if (!on(to)) return null;
      const long = a => { const [p, q] = S.range(to.cells, a); return q - p + 1; }, there = d.boxes.map((b, i) => i !== n && b.cells.some(c => has(to.cells, c))), tries = [[-dx, -dy]];
      if (!dy) tries.push([-Math.sign(dx) * long(0), 0]); if (!dx) tries.push([0, -Math.sign(dy) * long(1)]);
      for (const [x, y] of tries) { const boxes = d.boxes.map((b, i) => i === n ? to : there[i] ? shift(b, x, y) : b), all = boxes.flatMap(b => b.cells.map(id)); if (boxes.every(on) && new Set(all).size === all.length) return boxes; }
      return null;
    }
    /* The straight sides of a box, to pull on: {a: 0 = left or right, 1 = front or back, s: outwards, at: the row of cells along it, from, to} */
    const edges = box => S.sides(box.cells).map(q => { const m = q.mids.map(v => Math.round(v / 42)); return { a: q.run ? 1 : 0, s: q.s, at: Math.round(q.line / 42 - q.s / 2), from: Math.min(...m), to: Math.max(...m) }; });
    /* Pull a side out (k > 0) or push it in (k < 0) by up to k rows: as far as cells are free, and one cell always stays */
    function pull(d, n, e, k) {
      let box = d.boxes[n], done = 0; const row = i => Array.from({ length: e.to - e.from + 1 }, (_, j) => e.a ? [e.from + j, i] : [i, e.from + j]);
      for (; done < k; done++) { const r = row(e.at + e.s * (done + 1)); if (!r.every(c => free(d, c))) break; for (const c of r) box = grow(box, c); }
      for (; done > k; done--) { const r = row(e.at + e.s * done); if (!r.some(c => has(box.cells, c))) break; const left = drop(box, r); if (left.length !== 1) break; box = left[0]; }
      return { box, done };
    }
    /* The base with n columns (a = 0) or rows (a = 1), changed at its right or back edge, or at the left or front one (low). Smaller: empty ones go first, the one nearest to that edge before the others; then the outermost with what stands on it. Returns {design, gone, cut}: boxes lost and made smaller */
    function resized(d, a, n, low = false) {
      let gone = 0, cut = 0; n = Math.min(MOST, Math.max(1, n));
      while (d.base[a] > n) {
        const used = new Set(d.boxes.flatMap(b => b.cells.map(c => c[a]))); const free = Array.from({ length: d.base[a] }, (_, i) => i).filter(i => !used.has(i)), at = low ? free[0] ?? 0 : free.at(-1) ?? d.base[a] - 1;
        const boxes = d.boxes.flatMap(b => { const out = b.cells.filter(c => c[a] === at), left = out.length ? drop(b, out) : [b]; if (out.length) left.length ? cut++ : gone++; return left.map(q => q.cells[0][a] > at ? shift(q, a ? 0 : -1, a ? -1 : 0) : q); });
        d = { ...d, base: d.base.map((v, i) => i === a ? v - 1 : v), boxes, ...(d.split && { split: d.split.map(p => p.map((v, i) => i === a ? (v > at ? v - 1 : v) : i === a + 2 && p[a] <= at && at < p[a] + v ? v - 1 : v)).filter(p => p[a + 2]) }) };
      }
      while (d.base[a] < n) {                                       // larger: the parts at that edge grow with it as long as the printer takes them
        const old = d.base[a]; d = { ...d, base: d.base.map((v, i) => i === a ? v + 1 : v), ...(low && { boxes: d.boxes.map(b => shift(b, a ? 0 : 1, a ? 1 : 0)) }) };
        if (d.split && low) d = { ...d, split: d.split.map(p => { const q = p.map((v, i) => i === a + 2 ? v + 1 : v); return !p[a] && onBed(d, q[2], q[3]) ? q : p.map((v, i) => i === a ? v + 1 : v); }) };
        else if (d.split) d = { ...d, split: d.split.map(p => { const q = p.map((v, i) => i === a + 2 ? v + 1 : v); return p[a] + p[a + 2] === old && onBed(d, q[2], q[3]) ? q : p; }) };
      }
      return { design: d, gone, cut };
    }
    // ---------- printer, nozzle, filaments
    const word = (v, n) => String(v ?? '').replace(/[^\p{L}\p{N} .,+()/-]/gu, '').trim().slice(0, n), whole = (v, lo, hi, or) => Number.isFinite(+v) && v !== null && v !== '' ? Math.min(hi, Math.max(lo, Math.round(+v))) : or, isOwn = p => typeof p === 'object', has1 = (o, k) => typeof k === 'string' && Object.hasOwn(o, k);          // only names that are really in the list
    const ownPrinter = p => word(p?.name, 24) ? { name: word(p.name, 24), w: whole(p.w, 90, 1000, 220), d: whole(p.d, 90, 1000, 220) } : null;
    const ownFil = f => word(f?.name, 24) && has1(D.kinds, f.kind) ? { k: 'own', kind: f.kind, name: word(f.name, 24), nozzle: whole(f.nozzle, 180, 320, 240), bed: whole(f.bed, 0, 120, 70) } : null;
    const SPEEDS = ['standard', 'fast', 'fastest'];
    const lacks = (printer, f) => !isOwn(printer) && D.printers[printer].lacks.includes(f.k === 'own' ? D.kinds[f.kind][1] : f.k);          // this printer can't print it
    /* The part of a design that says how it is printed; whatever is missing or impossible gets the usual value */
    function printing(d) {
      const printer = isOwn(d?.printer) ? ownPrinter(d.printer) ?? 'x1c' : has1(D.printers, d?.printer) ? d.printer : 'x1c', nozzle = D.nozzles.includes(d?.nozzle) ? d.nozzle : isOwn(printer) ? .4 : D.printers[printer].nozzle;
      const fil = (D.start ?? D.usual).map((u, i) => { const q = d?.fil?.[i], f = q?.k === 'own' ? ownFil(q) : has1(D.fils, q?.k) ? { k: q.k } : { k: u.k }; return { ...(f && !lacks(printer, f) ? f : { k: 'petg' }), c: /^#[0-9a-f]{6}$/i.test(q?.c) ? q.c.toLowerCase() : u.c }; });
      const q = d?.fil?.[2], own = q && !q.same && (q.k === 'own' ? ownFil(q) : has1(D.fils, q.k) ? { k: q.k } : null);          // the base: printed like the boxes, or with a filament of its own
      fil.push(own ? { ...(lacks(printer, own) ? { k: 'petg' } : own), c: /^#[0-9a-f]{6}$/i.test(q.c) ? q.c.toLowerCase() : fil[0].c } : { ...fil[0], same: true });
      return { printer, nozzle, speed: SPEEDS.includes(d?.speed) ? d.speed : SPEEDS[0], fil };
    }
    /* What has to be flushed out of the nozzle when colour a is followed by colour b, in mm³, the way Bambu Studio calculates it: more for a lighter or another colour; least = what is in the nozzle anyway */
    function flushed(a, b, least) {
      const of = c => { const [r, g, u] = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255), v = Math.max(r, g, u), k = v - Math.min(r, g, u), h = k && (v === r ? ((g - u) / k + 6) % 6 : v === g ? (u - r) / k + 2 : (r - g) / k + 4) * Math.PI / 3; return { x: k * Math.cos(h), y: k * Math.sin(h), v, l: .3 * r + .59 * g + .11 * u }; }, p = of(a), q = of(b);
      let hue = Math.min(1.2, Math.hypot(p.x - q.x, p.y - q.y)), light = q.l >= p.l ? (q.l - p.l) ** .7 * 560 : (p.l - q.l) * 80; if (q.l < p.l) hue = Math.min(.67 * q.v + .33 * p.v, hue); hue *= 230;
      return Math.min(900, Math.round(Math.max(60, Math.sqrt(hue * hue + light * light + hue * light)) + least));
    }
    const colour = c => (D.colours.find(q => q[1] === c)?.[0] ?? '').toLowerCase(), told = new Map();
    /* A piece's filament: 1 boxes, 2 inserts, 3 base. Times are measured for boxes with the base, and for inserts */
    const like = fil => fil === 2 ? 2 : 1;
    function who(d) {
      const key = JSON.stringify([d.printer, d.nozzle, d.speed, d.fil]); if (told.has(key)) return told.get(key);
      const own = isOwn(d.printer), at = `${own ? 'x1c' : d.printer} ${d.nozzle}`, p = own ? { name: d.printer.name, bed: [d.printer.w, d.printer.d], area: [0, 0, d.printer.w, d.printer.d], corner: null } : D.printers[d.printer], t = { ...D.times[at], ...D.times[at].speeds?.[d.speed] };          // the times of this speed, where they differ
      const heavy = f => { const c = D.sets.sets[at].fil[f].cols; return c.filament_density[0] * c.filament_flow_ratio[0]; }, k = d.fil.map(f => f.k === 'own' ? D.kinds[f.kind][1] : f.k);
      const bare = d.fil.map(({ same, ...f }) => JSON.stringify(f)), spools = [...new Set(bare)], of = k => D.sets.sets[at].cfg[k] ?? D.sets.base[k], least = +of('nozzle_volume')[0], heat = (f, k) => f.k === 'own' ? [f.nozzle, f.bed] : ['nozzle_temperature', 'textured_plate_temp'].map(q => +D.sets.sets[at].fil[k].cols[q][0]);          // the spools of a design: a filament used twice is one
      const out = { ...p, slot: bare.map(b => spools.indexOf(b) + 1), flush: spools.map(a => spools.map(b => a === b ? 0 : flushed(JSON.parse(a).c, JSON.parse(b).c, least))), heads: (of('extruder_max_nozzle_count') ?? ['1']).reduce((s, n) => s + +n, 0), key: own ? null : d.printer, at, nozzle: d.nozzle, times: t, rate: k.map((f, i) => t.rate[like(i + 1) - 1] * (t.fil[f]?.[like(i + 1) - 1] ?? 1)), least: k.map((f, i) => [t.least[like(i + 1)] + Math.min(0, t.slow[f] - t.slow[D.usual[like(i + 1) - 1].k]), t.slow[f] + 1.5]), heavy: k.map((f, i) => heavy(f) / heavy(D.usual[like(i + 1) - 1].k)),
        fil: d.fil.map((f, i) => ({ colour: f.c, name: `${colour(f.c)} ${f.k === 'own' ? f.name : D.fils[f.k].short}`.trim(), kind: f.k === 'own' ? D.fils[k[i]].kind : D.fils[f.k].kind, heat: heat(f, k[i]) })) };
      told.set(key, out); return out;
    }
    /* What the user set in "half and half": each half [fields along the wall between them, fields across it], and the share of the first one */
    const halfOf = s => { const two = v => Array.isArray(v) && v.length === 2 && v.every(n => Number.isInteger(n) && n >= 1 && n <= 12) ? [...v] : null, a = two(s.a), b = two(s.b), share = Number.isInteger(s.share) && s.share >= 15 && s.share <= 85 ? s.share : 0; return { ...(a && { a }), ...(b && { b }), ...(share && { share }) }; };
    /* How boxes are built: STANDARD, what is set for all of them (d.make), and what one box has different (box.own). Every one of them fits every insert, base and box printed before */
    const BX = D.geom.box, [LOW, HIGH] = BX.infills, usualLayers = ribs => ribs === 'none' ? BX.layers_closed : BX.layers_hollow, STANDARD = { wall: BX.wall, rim: 'plain', ribs: 'none', layers: BX.layers_closed, holes: 'all', infill: BX.infill, under: 'screws', spots: 'corners' };
    const CHOICES = { wall: BX.walls, rim: ['plain', 'stack'], ribs: ['none', 'inserts', 'all', 'bare'], layers: BX.layers, holes: ['none', 'inserts', 'all'], infill: null, under: ['none', 'screws', 'magnets'], spots: ['corners', 'all'] }, built = (d, box) => ({ ...STANDARD, ...d.make, ...box?.own });
    const made = m => Object.fromEntries(Object.keys(STANDARD).filter(k => m && typeof m === 'object' && (k === 'infill' ? Number.isFinite(m[k]) : CHOICES[k].includes(m[k]))).map(k => [k, k === 'infill' ? Math.min(HIGH, Math.max(LOW, Math.round(m[k]))) : m[k]]));          // only what makes sense
    /* What of a box differs from all the others now: {key: value}. It may hold more of its own (box.own), which counts again when all boxes change */
    const differs = (d, b) => { const all = built(d); return Object.fromEntries(Object.entries(b?.own ?? {}).filter(([k, v]) => v !== all[k])); };
    /* A change for all boxes (n missing) or for box n only. With another floor the usual number of bottom layers comes along, unless somebody chose one. What is the same as for all boxes is no difference any more: this box follows again */
    function remake(d, change, n) {
      const old = built(d, d.boxes[n]), next = { ...change }; if (change.ribs && change.layers === undefined && old.layers === usualLayers(old.ribs)) next.layers = usualLayers(change.ribs);
      if (n === undefined) return { ...d, make: { ...built(d), ...next } }; const all = built(d), own = Object.fromEntries(Object.entries({ ...d.boxes[n].own, ...next }).filter(([k, v]) => v !== all[k]));
      return { ...d, boxes: d.boxes.map((b, i) => { if (i !== n) return b; const { own: _, ...rest } = b; if (change.rim === 'stack') rest.fill = {}; return Object.keys(own).length ? { ...rest, own } : rest; }) };
    }
    /* Is a box stackable? Only without inserts: they don't pass its rim, so a box that holds one keeps the plain rim. tall = its height in mm */
    const stacks = (d, b) => built(d, b).rim === 'stack' && !rooms(b).some(r => r.spec), tall = (d, b) => b.units * 7 + (stacks(d, b) ? BX.lip.height : 0);
    /* What of a box is really built, space by space: {wall, open: [no insert goes in], ribs: [true | 'bare' | false], holes: [...], flat: [closed floor]} */
    function spaces(m, full) {
      const ribs = full.map(f => m.ribs === 'all' || (f ? m.ribs !== 'none' : m.ribs === 'bare' && 'bare')), holes = full.map((f, i) => ribs[i] !== 'bare' && (m.holes === 'all' || (m.holes === 'inserts' && f)));
      return { wall: m.wall > BX.wall && full.every(Boolean) ? BX.wall : m.wall, open: full.map(f => !f), ribs, holes };
    }
    /* A design from outside (address, storage): only what makes sense stays */
    function clean(d) {
      const before = q => { const m = q?.make && typeof q.make === 'object' ? q.make : null; if (q?.weight === undefined) return made(m); const old = q.weight === 'light' ? { wall: .84, ribs: 'inserts' } : q.weight === 'own' ? { wall: .84, ribs: 'inserts', ...m, ...(typeof m?.ribs === 'boolean' && { ribs: m.ribs ? 'inserts' : 'none' }) } : {}, out = made(old), hollow = out.ribs === 'inserts' && !(Array.isArray(q.boxes) ? q.boxes : []).some(b => b?.fill && Object.keys(b.fill).length) ? 'none' : out.ribs ?? 'none'; return { ...out, layers: usualLayers(hollow) }; };          // a design from before 2026-12-29: weight = standard, light, or own (then make)
      const seen = new Set(), n = v => Math.min(MOST, Math.max(1, Math.round(+v) || 1)), int = v => Number.isInteger(v) ? v : 0;
      const out = { base: [n(d?.base?.[0] ?? 4), n(d?.base?.[1] ?? 4)], ...printing(d), plate: ['screws', 'magnets', 'plain', 'none'].includes(d?.plate) ? d.plate : 'screws', join: d?.join !== false, make: { ...STANDARD, ...before(d) }, want: Object.fromEntries(Object.entries(d?.want && typeof d.want === 'object' ? d.want : {}).filter(([, v]) => Number.isInteger(v) && v >= 0 && v <= 5000)), boxes: [] };
      for (const b of Array.isArray(d?.boxes) ? d.boxes : []) {
        const cells = (Array.isArray(b?.cells) ? b.cells : []).filter(c => Array.isArray(c) && Number.isInteger(c[0]) && Number.isInteger(c[1])).map(c => [c[0], c[1]]); if (!cells.length || new Set(cells.map(id)).size !== cells.length || !oneSpace(cells)) continue;
        const ok = new Set(pairs(cells).map(([p, q]) => wall(p, q))), fill = {};
        for (const c of cells) { const s = b.fill?.[id(c)]; if (s === null) fill[id(c)] = null; else if (s && D.types.some(t => t.key === s.type)) fill[id(c)] = { type: s.type, up: [0, 5, 10].includes(s.up) ? s.up : 0, turn: !!s.turn, cols: Math.min(12, Math.max(1, int(s.cols) || 2)), rows: Math.min(12, Math.max(1, int(s.rows) || 2)), pliers: [100, 130, 160].includes(s.pliers) ? s.pliers : 130, grooves: Math.min(40, Math.max(0, int(s.grooves))), ...halfOf(s), ...(typeof s.whole === 'boolean' && { whole: s.whole }), ...(firmed(s.firm) && { firm: firmed(s.firm) }) }; }
        const box = { cells, units: [5, 10, 15].includes(b.units) ? b.units : 15, open: (Array.isArray(b.open) ? b.open : []).filter(k => ok.has(k)), fill }, own = made(b.own); if (Object.keys(own).length) box.own = own; for (const r of rooms(box)) for (const c of r.cells) { const s = fill[id(c)]; if (s && s.whole === undefined) s.whole = r.cells.length === 1 || !['grid', 'lanes'].includes(D.types.find(t => t.key === s.type).kind); }          // a design from before there was a choice: counted per cell, as it was printed
        if (cells.every(c => within(out, c) && !seen.has(id(c)))) { cells.forEach(c => seen.add(id(c))); out.boxes.push(box); }
      }
      const split = []; for (const p of Array.isArray(d?.split) ? d.split : []) if (Array.isArray(p) && p.length === 4 && p.every(Number.isInteger) && p[0] >= 0 && p[1] >= 0 && p[2] > 0 && p[3] > 0 && p[0] + p[2] <= out.base[0] && p[1] + p[3] <= out.base[1] && !split.some(q => over(p, q))) split.push([...p]);
      for (const b of out.boxes) for (const r of rooms(b)) if (r.spec && kindOf(r.spec) !== 'saddle') { const cells = near(r.cells), { layers, wall, ends, ...s } = plain(cells, b.units, r.spec), k = q => `insert|${cells.map(id).join(' ')}|${b.units}|${JSON.stringify(q)}`, now = k(plain(cells, b.units, r.spec)); if (out.want[k(s)] !== undefined) out.want[now] ??= out.want[k(s)]; }          // a design from before 2026-12-29: how many of an insert are wanted, though it is built sturdier now
      if (split.length) out.split = split; if (['high', 'one'].includes(d?.lay)) out.lay = d.lay;
      return out;          // lay: how the plates are filled, left out: 'few'
    }

    // ---------- what fits on the printer
    const known = new Map(), onBed = (d, n, m) => { const k = `${JSON.stringify(d.printer)} ${n} ${m}`; if (!known.has(k)) known.set(k, !!pack([[n * 42, m * 42]], who(d))); return known.get(k); };       // one piece of n x m cells
    const tooBig = (d, cells) => !onBed(d, ...[0, 1].map(a => { const [p, q] = S.range(cells, a); return q - p + 1; }));
    /* The largest pieces the printer takes, [wide, deep]: for the X1 Carbon 6 x 5 and 5 x 6 */
    const most = new Map(), limits = d => { const k = JSON.stringify(d.printer); let l = most.get(k); if (!l) { const all = [], n = Math.ceil(Math.max(...who(d).bed) / 42); for (let i = 1; i <= n; i++) for (let j = 1; j <= n; j++) if (onBed(d, i, j)) all.push([i, j]); most.set(k, l = all.filter(p => !all.some(q => q !== p && q[0] >= p[0] && q[1] >= p[1]))); } return l; };
    const largest = d => limits(d).reduce((p, q) => q[0] * q[1] >= p[0] * p[1] ? q : p);

    // ---------- the base in parts, each [column, row, wide, deep]
    const over = (p, q) => p[0] < q[0] + q[2] && q[0] < p[0] + p[2] && p[1] < q[1] + q[3] && q[1] < p[1] + p[3], cellsOf = ([x, y, w, h]) => Array.from({ length: w * h }, (_, i) => [x + i % w, y + Math.floor(i / w)]), sorted = l => [...l].sort((p, q) => p[1] - q[1] || p[0] - q[0]);
    /* Which part a cell belongs to: a list of numbers, column by column within each row; -1 = none yet */
    const map = (d, list) => { const m = new Int32Array(d.base[0] * d.base[1]).fill(-1); list.forEach(([x, y, w, h], i) => { for (let b = y; b < y + h; b++) m.fill(i, b * d.base[0] + x, b * d.base[0] + x + w); }); return m; };
    /* How many parts nothing holds to the others: no box across, and no key (keys: pairs of parts) */
    function loose(d, list, keys = [], m = map(d, list)) {
      const team = list.map((_, i) => i), head = i => { while (team[i] !== i) i = team[i] = team[team[i]]; return i; };
      for (const b of d.boxes) { let one = -1; for (const c of b.cells) { const i = m[c[1] * d.base[0] + c[0]]; if (i < 0) continue; if (one < 0) one = i; else team[head(i)] = head(one); } }
      for (const [p, q] of keys) team[head(p)] = head(q);
      return team.filter((t, i) => t === i).length - 1;
    }
    /* The straight lines between the parts, each as long as it looks: {a: 0 = between columns, 1 = between rows, at, from, to, lo, hi: the parts before and behind it} */
    function seams(list) {
      const out = [];
      for (const a of [0, 1]) for (const at of [...new Set(list.map(p => p[a]))].filter(Boolean).sort((p, q) => p - q)) {
        const on = list.flatMap((p, i) => p[a] === at ? [[i, 'hi']] : p[a] + p[a + 2] === at ? [[i, 'lo']] : []).sort(([i], [j]) => list[i][1 - a] - list[j][1 - a]); let s = null;
        for (const [i, k] of on) { const lo = list[i][1 - a], hi = lo + list[i][3 - a]; if (!s || lo > s.to) out.push(s = { a, at, from: lo, to: hi, lo: [], hi: [] }); s.to = Math.max(s.to, hi); s[k].push(i); }
      }
      return out;
    }
    /* Cut by the builder: straight through, in as few parts as the printer allows, and those as equal as possible. The boxes don't matter, so nothing moves while they are laid out */
    function even(d) {
      let best = null; const row = (n, k) => { const q = Math.floor(n / k), r = n % k; let at = 0; return Array.from({ length: k }, (_, i) => { const w = q + (i < r ? 1 : 0); at += w; return [at - w, w]; }); };
      for (const [w, h] of limits(d)) {
        const X = row(d.base[0], Math.ceil(d.base[0] / w)), Y = row(d.base[1], Math.ceil(d.base[1] / h)), odd = l => l[0][1] - l[l.length - 1][1], score = [X.length * Y.length, odd(X) + odd(Y), Math.abs(X[0][1] - Y[0][1])], k = best ? score.findIndex((v, i) => v !== best.score[i]) : 0;
        if (!best || (k >= 0 && score[k] < best.score[k])) best = { score, list: Y.flatMap(([y, b]) => X.map(([x, a]) => [x, y, a, b])) };
      }
      return best.list;
    }
    /* Cells that belong to no part yet: as few parts as possible, then few lines, and no slivers. rest = the parts that are there already */
    function tile(d, cells, rest) {
      const largest = Math.max(...limits(d).map(([w, h]) => w * h)), far = cells.length > 64 ? 300 : 3000, [x0, x1, y0, y1] = [0, 1].flatMap(a => [Math.min(...cells.map(c => c[a])), Math.max(...cells.map(c => c[a]))]); let best = null, tries = 0;
      rest = rest.filter(p => over(p, [x0 - 1, y0 - 1, x1 - x0 + 3, y1 - y0 + 3]));          // only what lies around them
      const better = (p, q) => { for (let i = 0; i < p.length; i++) if (p[i] !== q[i]) return p[i] < q[i]; return false; };
      const go = (left, done) => {
        if (!left.size) { const all = [...rest, ...done], score = [done.length, seams(all).length, -Math.min(...done.map(p => p[2] * p[3]))]; if (!best || better(score, best.score)) best = { score, done }; return; }
        if (best && (tries++ > far || done.length + Math.ceil(left.size / largest) > best.score[0])) return;
        const [x, y] = [...left.values()].reduce((p, c) => c[1] < p[1] || (c[1] === p[1] && c[0] < p[0]) ? c : p), ways = [];
        for (let w = 1, high = MOST; left.has(id([x + w - 1, y])) && onBed(d, w, 1); w++) { let h = 1; while (h < high && left.has(id([x + w - 1, y + h])) && onBed(d, w, h + 1)) h++; high = h; for (let j = 1; j <= h; j++) if (onBed(d, w, j)) ways.push([x, y, w, j]); }
        for (const p of ways.sort((p, q) => q[2] * q[3] - p[2] * p[3])) { const next = new Map(left); for (const c of cellsOf(p)) next.delete(id(c)); go(next, [...done, p]); }
      };
      if (cells.length) go(new Map(cells.map(c => [id(c), c])), []); return best?.done ?? [];
    }
    /* The base as it is printed. The user's parts stay as they are; what this printer can't print in one piece is cut once more, what is left over is filled.
       Returns {list, own: cut by the user, more: parts of the user that were too large, n: how many, seams, tone: a number per part, never the same side by side, of(cell): its part,
       keys: [[column, row, 1 = the joint runs along x], ...] the crossings of a joint where a connection pin goes, loose: parts that neither a pin nor a box holds} */
    const cutUp = new Map(), seenBy = new WeakMap();
    function parts(d) {
      let out = seenBy.get(d); if (out) return out; const key = JSON.stringify([d.base, d.printer, d.split, d.join, d.boxes.map(b => b.cells)]); out = cutUp.get(key); if (out) { seenBy.set(d, out); return out; }
      const [nx, ny] = d.base; let list, more = 0; if (!d.split) list = even(d);
      else {
        list = d.split.filter(p => onBed(d, p[2], p[3])); const large = d.split.filter(p => !list.includes(p)); more = large.length;
        if (large.reduce((s, p) => s + p[2] * p[3], 0) > 150) for (const p of large) list = [...list, ...tile(d, cellsOf(p), list)];          // many: each for itself
        const m = map(d, list), left = cellsOf([0, 0, nx, ny]).filter(c => m[c[1] * nx + c[0]] < 0); if (left.length) list = [...list, ...tile(d, left, list)]; list = sorted(list);
      }
      const m = map(d, list), at = (x, y) => m[y * nx + x], near = list.map(() => new Set()), keys = [], pairs = [], tone = [];
      for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) for (const [a, b] of [[1, 0], [0, 1]]) {
        if (x + a >= nx || y + b >= ny) continue; const p = at(x, y), q = at(x + a, y + b); if (p === q) continue; near[p].add(q); near[q].add(p);
        if (d.join && x + b < nx && y + a < ny && at(x + b, y + a) === p && at(x + 1, y + 1) === q) { keys.push(b ? [x + 1, y + 1, 1] : [x + 1, y + 1, 0]); pairs.push([p, q]); }          // the bar across the joint lies in one part on either side
      }
      list.forEach((_, i) => { let t = 0; while ([...near[i]].some(j => j < i && tone[j] === t)) t++; tone.push(t); });
      out = { list, own: !!d.split, more, n: list.length, loose: loose(d, list, pairs, m), seams: seams(list), tone, of: c => m[c[1] * nx + c[0]], keys };
      if (cutUp.size > 300) cutUp.clear(); cutUp.set(key, out); seenBy.set(d, out); return out;
    }
    /* The design with these parts, as the user wants them: they stay, whatever happens to the boxes */
    const cutAs = (d, list) => { const { split, ...rest } = d; return { ...rest, split: sorted(list) }; };
    /* A part drawn from cell a to cell b, no larger than the printer takes: {rect, full: it wanted to be larger} */
    function reach(d, a, b) {
      const [w, h] = [0, 1].map(i => Math.abs(b[i] - a[i]) + 1); let best = null;
      for (let i = 1; i <= w; i++) for (let j = 1; j <= h; j++) if (onBed(d, i, j)) { const off = Math.abs(Math.log(i / j * h / w)); if (!best || i * j > best.i * best.j || (i * j === best.i * best.j && off <= best.off)) best = { i, j, off }; }
      return { rect: [b[0] < a[0] ? a[0] - best.i + 1 : a[0], b[1] < a[1] ? a[1] - best.j + 1 : a[1], best.i, best.j], full: best.i < w || best.j < h };
    }
    /* That part put into the base: what is left of the parts it lies on is cut anew, the others stay */
    function carve(d, rect) {
      if (rect[0] < 0 || rect[1] < 0 || rect[0] + rect[2] > d.base[0] || rect[1] + rect[3] > d.base[1]) return d;
      const list = parts(d).list, rest = [...list.filter(p => !over(p, rect)), rect], left = list.filter(p => over(p, rect)).flatMap(cellsOf).filter(c => !over(rect, [...c, 1, 1]));
      return cutAs(d, [...rest, ...tile(d, left, rest)]);
    }
    /* A line moved by k cells, as far as the printer and the parts allow. Returns {design, done, stop: 'large' | 'end' | undefined, grown: the largest part on the side that grows} */
    function slide(d, { a, lo, hi }, k) {
      let list = parts(d).list, done = 0, stop; const s = Math.sign(k), side = s < 0 ? hi : lo;
      while (done !== k) {
        const next = list.map((p, i) => p.map((v, m) => lo.includes(i) && m === a + 2 ? v + s : hi.includes(i) && m === a ? v + s : hi.includes(i) && m === a + 2 ? v - s : v));
        stop = next.some(p => p[a + 2] < 1) ? 'end' : next.some(p => !onBed(d, p[2], p[3])) ? 'large' : undefined; if (stop) break; list = next; done += s;
      }
      return { design: done ? cutAs(d, list) : d, done, stop, grown: side.map(i => list[i]).reduce((p, q) => q[2] * q[3] > p[2] * p[3] ? q : p) };
    }
    /* A line taken out: the parts on both sides become one, wherever that is a rectangle the printer takes. Returns {design (missing: nothing possible), large: [wide, deep] that would be too large, odd: they make no rectangle} */
    function unite(d, { a, lo, hi }) {
      const list = parts(d).list, b = 1 - a, teams = []; let large = null, odd = false;
      for (const i of [...lo, ...hi].sort((i, j) => list[i][b] - list[j][b])) { const t = teams[teams.length - 1], end = list[i][b] + list[i][b + 2]; if (t && list[i][b] < t.end) { t.all.push(i); t.end = Math.max(t.end, end); } else teams.push({ all: [i], end }); }
      let out = list, done = 0;
      for (const { all } of teams) {
        const p = all.map(i => list[i]), x = Math.min(...p.map(q => q[0])), y = Math.min(...p.map(q => q[1])), one = [x, y, Math.max(...p.map(q => q[0] + q[2])) - x, Math.max(...p.map(q => q[1] + q[3])) - y];
        if (p.reduce((s, q) => s + q[2] * q[3], 0) !== one[2] * one[3]) odd = true; else if (!onBed(d, one[2], one[3])) large = one.slice(2); else { out = [...out.filter(q => !p.includes(q)), one]; done++; }
      }
      return { ...(done && { design: cutAs(d, out) }), large, odd };
    }
    /* The most this printer prints in one piece, around a part and inside the base; back = [true: it grows to the left, true: to the front]. Null when the whole base fits */
    function limit(d, rect, back = []) {
      const seen = ([w, h]) => Math.min(w, d.base[0]) * Math.min(h, d.base[1]), of = limits(d).filter(([w, h]) => w >= rect[2] && h >= rect[3]).reduce((p, q) => !p || seen(q) >= seen(p) ? q : p, null); if (!of || onBed(d, ...d.base)) return null;
      const size = of.map((v, a) => Math.min(v, d.base[a])), at = size.map((v, a) => Math.min(d.base[a] - v, Math.max(0, back[a] ? rect[a] + rect[a + 2] - v : rect[a]))); return { rect: [...at, ...size], of };
    }

    // ---------- pieces, their names, time and weight
    const near = cells => { const [a] = S.range(cells, 0), [b] = S.range(cells, 1); return [...cells].map(c => [c[0] - a, c[1] - b]).sort((p, q) => p[1] - q[1] || p[0] - q[0]); };
    const shape = cells => { const [a, b] = S.range(cells, 0), [c, d] = S.range(cells, 1), w = b - a + 1, h = d - c + 1; if (w * h === cells.length) return `${w} x ${h}`; const n = S.corners(cells).flat().filter(q => !q.convex).length; return `${n === 1 ? 'L' : 'shape'} of ${cells.length} cells`; };
    // ---------- how sturdy an insert is: spec.firm = 'light' | 'strong' | 'heavy', {wall, ends: 'tee' | 'arch' | 'frame', layers} of its own, or left out: what this space needs
    const IS = D.geom.insert, LEVELS = IS.levels, kindOf = spec => D.types.find(t => t.key === spec.type).kind;
    /* How far the weakest wall gives way at its top, in mm, when a finger pushes with 5 N (half a kilo). One-line formulas for about 1000 calculations with finite elements over 24 inserts in their boxes; not measured on a print. A wall whose end is free slides along the box and leans over; where the ends are joined or closed all around it can only bend.
       Plates that are not joined help little on a long wall: the click would have to hold them down, and it can't */
    function gives(cells, units, spec) {
      if (kindOf(spec) === 'saddle') return 0; const L = S.layout(cells, spec), sides = [0, 1].map(k => { const [i, j] = S.range(cells, k); return [(i - .5) * 42 + S.IN, (j + .5) * 42 - S.IN]; }), H = units * 7 - 8.6 - S.raised(units, spec) * 7, twist = [0, 1].every(r => L.walls.filter(w => w.run === r).length === 1) ? H * H / 1200 : 0; let most = 0;          // twist: one wall each way, an open cross
      for (const w of L.walls) {
        const [lo, hi] = sides[w.run], cross = L.walls.filter(o => o.run !== w.run && o.from < w.at && o.to > w.at).flatMap(o => [o.at - o.t / 2, o.at + o.t / 2]).filter(v => v > w.from && v < w.to).sort((x, y) => x - y), cuts = [Math.max(lo, w.from), ...cross, Math.min(hi, w.to)];
        const shut = s => L.ends?.all || (L.ends && w.run !== L.ends.across && w.at > (L.ends.from ?? -1e9) - .1 && w.at < (L.ends.to ?? 1e9) + .1) || L.tees?.some(q => q.shut && q.run === w.run && q.s === s && q.a < w.at && q.b > w.at);
        for (let k = 0; k + 1 < cuts.length; k += 2) {
          const c = cuts[k + 1] - cuts[k], free = (!k && w.from <= lo && !shut(-1)) || (k + 2 >= cuts.length && w.to >= hi && !shut(1)); if (c < 1) continue;
          most = Math.max(most, (free ? (L.tees ? c * c / 95 : c * c / 60 + twist) : c * c / (L.windows?.length || L.tees ? 870 : 1000)) / w.t ** 3);
        }
      }
      return most;
    }
    /* Automatic: the lightest one that is about as sturdy as those that proved themselves in use */
    const needs = (cells, units, spec) => ['light', 'strong'].find(k => gives(cells, units, { ...spec, ...LEVELS[k] }) <= IS.gives) ?? 'heavy';
    /* spec with wall, ends and layers as they are built, for shapes.js */
    function sturdy(cells, units, spec) {
      const { firm, wall, ends, layers, ...rest } = spec; if (kindOf(spec) === 'saddle') return rest; return { ...rest, ...(firm && typeof firm === 'object' ? firm : LEVELS[firm] ?? LEVELS[needs(cells, units, rest)]) };
    }
    const firmed = f => { if (typeof f === 'string') return has1(LEVELS, f) ? f : null; if (!f || typeof f !== 'object') return null; return { layers: IS.layers.includes(f.layers) ? f.layers : LEVELS.light.layers, ...((IS.walls.includes(f.wall) || f.wall === 'up') && { wall: f.wall }), ...(['tee', 'arch', 'frame'].includes(f.ends) && { ends: f.ends }) }; };          // only what makes sense
    /* The weight of an insert in g, without building it */
    function insertGrams(d, cells, units, spec) {
      const s = plain(cells, units, spec), up = S.raised(units, s) * 7, low = S.floorOf(cells, s), top = units * 7 - IS.below_rim - BX.floor; return grams(zones({ kind: 'insert', args: [near(cells), units, s] }, { size: [0, 0, top], volume: (cells.length * 1764 - corner(cells)) * (low + up) + S.area(cells, s) * (top - low - up) - S.holes(cells, units, s) }), 2, who(d));
    }
    /* spec with only what matters for this space: two pieces with the same key are the same print */
    function plain(cells, units, given) {
      const spec = sturdy(cells, units, given);
      const k = D.types.find(t => t.key === spec.type).kind, s = { type: spec.type };
      if (k === 'own') Object.assign(s, { cols: spec.cols, rows: spec.rows }); if ((k === 'grid' || k === 'lanes') && spec.whole && cells.length > 1) s.whole = true; if (k === 'half') Object.assign(s, halfOf(spec)); if (k === 'saddle') { s.pliers = spec.pliers; if (spec.grooves) s.grooves = S.layout(cells, spec).grooves; }
      if (k !== 'saddle') s.up = S.raised(units, spec); if (spec.turn && (k === 'lanes' || k === 'half' || (k === 'saddle' && S.layout(cells, spec).canTurn))) s.turn = true;
      if (k === 'saddle') return s; const { wall, ends, layers, ...usual } = spec, L = S.layout(cells, usual), thick = l => l.walls.map(w => w.t).join(), now = { ...usual, ...(ends && { ends }) };
      s.layers = layers; const as = v => thick(S.layout(cells, { ...now, wall: v })); if (wall && as(wall) !== as()) s.wall = wall === 'up' ? IS.walls.find(v => as(v) === as(wall)) ?? wall : wall; if (ends && !L.ends?.all && (ends === 'frame' || !(L.ends && L.lanes && !L.halves))) s.ends = ends;          // what changes nothing here isn't named
      return s;
    }
    /* Which level a spec is, as it is built in this space; null = one of its own */
    const levelOf = (cells, units, spec) => { const k = JSON.stringify(plain(cells, units, spec)); return Object.keys(LEVELS).find(l => JSON.stringify(plain(cells, units, { ...spec, firm: l })) === k) ?? null; };
    function firmName(cells, units, s) {
      const { wall, ends, layers, ...rest } = s, l = levelOf(cells, units, { ...rest, firm: { wall, ends, layers } }); if (l) return l === 'light' ? '' : `, ${l}`;
      return [wall && (wall === 'up' ? 'thicker walls' : `walls ${wall}`), { tee: 'T-shaped ends', arch: 'joined ends', frame: 'closed all around' }[ends], layers !== LEVELS.light.layers && `${layers} floor layers`].filter(Boolean).map(q => `, ${q}`).join('');
    }
    function insertName(cells, units, s) {
      const L = S.layout(cells, s), t = D.types.find(q => q.key === s.type), n = cells.length === 1 ? '' : `, ${shape(cells).replace(/^(\d+ x \d+)$/, '$1 cells')}`, up = S.raised(units, s), lines = run => L.walls.filter(w => w.run === run).length + 1;
      const what = t.kind === 'saddle' ? `Pliers saddle${s.grooves ? ` for ${L.pliers}` : ''}, up to ${s.pliers} mm` : t.kind === 'own' ? (s.cols * s.rows === 1 ? 'Open tray' : Math.min(s.cols, s.rows) === 1 ? `${s.cols * s.rows} lanes` : `${s.cols} x ${s.rows} fields`) : t.kind === 'lanes' ? `${L.lanes} lanes` : t.kind === 'grid' && S.isRect(cells) ? `${lines(1)} x ${lines(0)} grid` : t.kind === 'grid' && !s.whole ? `${t.one} in every cell` : t.kind === 'half' && (s.a || s.b || s.share) ? `Half and half, ${L.halves.map(h => (L.across ? h.n : [...h.n].reverse()).join(' x ')).join(' and ')}` : t.one;
      return `${what}${n}, ${units} high${up && t.kind !== 'saddle' ? `, raised ${up}` : ''}${s.turn ? ', turned' : ''}${t.kind === 'saddle' ? '' : firmName(cells, units, s)}`;
    }
    /* Everything of a design that can be printed: [{key, kind, name, fil, n, args (for shapes.js), spots: where it stands, [column, row] of its first cell}] */
    function pieces(d) {
      const out = new Map(), from = new Map(), add = ({ spot, box, ...q }) => { const o = out.get(q.key); if (o) { o.n++; o.spots.push(spot); } else out.set(q.key, { ...q, n: 1, spots: [spot] }); if (box !== undefined) from.set(q.key, (from.get(q.key) ?? new Set()).add(box + 1)); };
      if (d.plate !== 'none') {
        const p = parts(d), kind = { plain: false, screws: true, magnets: 'magnets' }[d.plate];          // pockets for pins on every edge, so another base can be joined at any time; at the crossings, so an edge of one cell has none
        for (const [x, y, a, b] of p.list) add({ key: `base|${a}x${b}|${d.plate}${d.join ? '' : '|alone'}`, kind: 'base', name: `Base ${a} x ${b}${kind ? `, for ${d.plate}` : ''}${d.join ? '' : ', no connections'}`, fil: 3, args: [a, b, kind, d.join ? `${b > 1 ? 'lr' : ''}${a > 1 ? 'fb' : ''}` : ''], spot: [x, y] });
        for (const spot of p.keys) add({ key: 'key', kind: 'key', name: 'Connection pin', fil: 3, args: [], spot });
        if (d.join && !p.keys.length && Math.max(...d.base) > 1) out.set('key', { key: 'key', kind: 'key', name: 'Connection pin, to join another base', fil: 3, args: [], n: 0, spare: Math.max(...d.base) - 1, spots: [] });          // on offer, not chosen: pins for one side
      }
      for (const [box, b] of d.boxes.entries()) {
        const cells = near(b.cells), [a] = S.range(b.cells, 0), [c] = S.range(b.cells, 1), all = rooms(b).map(r => ({ full: !!r.spec, cells: r.cells.map(q => [q[0] - a, q[1] - c]).sort((p, q) => p[1] - q[1] || p[0] - q[0]) })).sort((p, q) => p.cells[0][1] - q.cells[0][1] || p.cells[0][0] - q.cells[0][0]), rs = all.map(r => r.cells);
        const how = rs.length === cells.length || cells.length === 1 ? '' : rs.length === 1 ? ', no walls inside' : `, ${rs.length} spaces`;
        const q = spaces(built(d, b), all.map(r => r.full)), yes = l => l.some(Boolean), every = l => l.every(Boolean), hollow = yes(q.ribs), closed = !every(q.ribs), heavy = q.wall > BX.wall, lip = stacks(d, b), m = { ...built(d, b), ...(cells.length === 1 && { spots: 'corners' }) }; if (!closed && rs.length === 1 && !lip && m.under !== 'magnets') m.infill = BX.infill;          // what makes no difference in this box: one cell has only outer corners, and nothing in it is filled
        const plainBox = !lip && q.wall === BX.wall && m.infill === BX.infill && !hollow && every(q.holes) && m.layers === BX.layers_closed, how_ = plainBox ? null : { wall: q.wall, ribs: q.ribs, holes: q.holes, infill: m.infill, layers: m.layers, ...(hollow && { bottom: +(m.layers * .2).toFixed(1) }), ...(heavy && { open: q.open }), ...(lip && { lip }) }, under = m.under === 'none' ? false : `${m.under}${m.spots === 'all' ? ' all' : ''}`;          // null: the standard box
        const flat = [lip && 'stackable', q.wall !== BX.wall && `walls ${q.wall.toFixed(1)}${heavy && !every(q.open) ? ' in empty spaces' : ''}`, hollow && [...new Set(q.ribs)].map(r => ({ true: 'ribs', bare: 'classic hollow bottom', false: 'closed floor in empty spaces' })[r]).sort((x, y) => (y === 'ribs') - (x === 'ribs')).join(', '), m.layers !== usualLayers(hollow ? 'all' : 'none') && `${m.layers} bottom layers`,
          !q.ribs.every(r => r === 'bare') && !every(q.holes.filter((_, i) => q.ribs[i] !== 'bare')) && (yes(q.holes) ? 'holes only under inserts' : 'no push-out holes'), under !== 'screws' && (under ? `${m.under === 'magnets' ? 'magnet' : 'screw'} holes${m.spots === 'all' ? ' in every cell' : ''}` : 'no holes underneath'), m.infill !== BX.infill && `${m.infill} % infill`].filter(Boolean).map(t => `, ${t}`).join('');
        add({ key: `box|${rs.map(r => r.map(id).join(' ')).join('/')}|${b.units}${how_ ? `|${JSON.stringify(how_)}` : ''}${under === 'screws' ? '' : `|${under || 'nothing'} below`}`, kind: 'box', name: `Box ${shape(cells)}, ${b.units} high${how}${flat}`, fil: 1, box, args: [cells, b.units, rs, how_, under], spot: [a, c], big: tooBig(d, b.cells) });
      }
      for (const [box, b] of d.boxes.entries()) for (const r of rooms(b)) if (r.spec) {
        const cells = near(r.cells), s = plain(cells, b.units, r.spec); add({ key: `insert|${cells.map(id).join(' ')}|${b.units}|${JSON.stringify(s)}`, kind: 'insert', name: insertName(cells, b.units, s), fil: 2, box, args: [cells, b.units, s], big: tooBig(d, r.cells), spot: [S.range(r.cells, 0)[0], S.range(r.cells, 1)[0]] });
      }
      const all = [...out.values()], apart = tell => { const l = new Map(); for (const q of all) l.set(q.name, [...l.get(q.name) ?? [], q]); for (const s of l.values()) if (s.length > 1) for (const q of s) if (from.has(q.key)) q.name += tell(q); };          // different pieces that would be called the same: which box of the plan it is, or is for; both in one box: where in it
      apart(q => { const n = [...from.get(q.key)], most = n.slice(0, 4), more = n.length - most.length; return `, ${n.length > 1 ? 'boxes' : 'box'} ${most.length > 1 && !more ? `${most.slice(0, -1).join(', ')} and ${most.at(-1)}` : most.join(', ')}${more ? ` and ${more} more` : ''} of the plan`; });
      apart(q => ` at column ${q.spots[0][0] + 1}, row ${q.spots[0][1] + 1}`);
      return all;
    }
    /* What is printed: the pieces with the number wanted; not what is larger than the printer */
    const chosen = (d, list) => list.map(q => ({ ...q, n: d.want[q.key] ?? q.n })).filter(q => q.n && !q.big);
    /* How many holes from below a cell has: for screws or magnets, at the outer corners of the box or in all four of its own */
    const spotsOf = (cells, c, under) => !under ? 0 : String(under).endsWith('all') ? 4 : AROUND.filter(([x, y]) => !has(cells, [c[0] + x, c[1] + y]) && !has(cells, [c[0] - y, c[1] + x])).length;
    /* What holds the boxes to the base: {screws, magnets: how many to buy for all of it, other: [boxes made for the other kind], none: [boxes without holes]}; the last two only for a base that takes screws or magnets */
    function held(d) {
      const out = { screws: 0, magnets: 0, other: [], none: [] }, on = ['screws', 'magnets'].includes(d.plate);
      d.boxes.forEach((b, i) => {
        const m = built(d, b), n = m.under === 'none' ? 0 : b.cells.reduce((s, c) => s + spotsOf(b.cells, c, m.spots === 'all' ? 'all' : 'corners'), 0); if (on && m.under !== d.plate) out[n ? 'other' : 'none'].push(i);
        if (m.under === 'magnets') out.magnets += n * (d.plate === 'magnets' ? 2 : 1); if (m.under === 'screws' && d.plate === 'screws') out.screws += n;          // magnets: one in the box, one in the base
      });
      return out;
    }
    /* What decides time and weight of a piece: its zones [{z0, z1, a...}] in mm; one layer takes q0 + the sum of the areas (or lengths) times their factors in P.times */
    function zones(q, m) {
      const top = m.size[2];
      if (q.kind === 'base' || q.kind === 'key') return [{ z0: 0, z1: top, base: m.volume / top }];
      if (q.kind === 'box') {
        const [cells, units, rs, how] = q.args, sum = (list, f) => list.reduce((s, c) => s + f(c), 0), out = sum(cells, c => AROUND.filter(d => !has(cells, [c[0] + d[0], c[1] + d[1]])).length) * 42, mid = pairs(cells).filter(([a, b]) => !rs.some(r => has(r, a) && has(r, b))).length * 42;
        const under = q.args[4], bores = c => spotsOf(cells, c, under), magnet = String(under).startsWith('magnets'), zone = (z0, z1, l) => ({ z0, z1, ...l });          // holes for screws in a foot: at the outer corners, or at all four of every cell
        if (!how) return [zone(0, 5.6, { foot: cells.length, [magnet ? 'sunk' : 'drill']: sum(cells, bores) }), zone(5.6, top, { out, mid })];
        const count = (rib, hole) => rs.reduce((s, r, i) => s + (how.ribs[i] === rib && (how.holes?.[i] !== false) === hole ? r.length : 0), 0), solid = count(false, true), plug = count(false, false), bare = count('bare', false) + count('bare', true), ribs = count(true, true), cross = count(true, false), more = (how.infill - BX.infill) / 100, t = how.wall < BX.wall && S.thinned(units, how.wall, how.lip), high = units * 7 - (how.lip ? 1.4 : 0), rim = how.lip ? [zone(high, top, { out, lip: out })] : [];          // lip: mm of stacking rim, what it takes more than a wall
        const less = ((how.layers ?? BX.layers_closed) - BX.layers_closed) * .2 * (1 - how.infill / 100) / 5.6, low = how.bottom ?? .8, feet = rs.flatMap((r, i) => r.map(c => [how.ribs[i], bores(c)])), open = how.open ? sum(cells, c => how.open[rs.findIndex(r => has(r, c))] ? AROUND.filter(d => !has(cells, [c[0] + d[0], c[1] + d[1]])).length : 0) * 42 : 0;          // open: mm of outer wall that is thicker
        const thick = { out, mid, tie: mid * 1.2 * more, ...(open && { heavy: open }) };          // fill, tie: mm2 of plastic more (or less) than with the usual infill and bottom, in solid feet and in the thick walls between two spaces (none with the 0.6 nozzle: four lines fill those walls)
        const foot = zone(0, 5.6, { foot: solid, plug, ribs, cross, bare, [magnet ? 'sunk' : 'drill']: sum(feet, ([r, n]) => r ? 0 : n), [magnet ? 'pit' : 'bore']: sum(feet, ([r, n]) => r ? n : 0), fill: (solid * 700 + plug * 1000) * more + (solid * 1000 + plug * 1300) * less }), sole = low - .8 && ribs + cross + bare ? [zone(0, 5.6, { extra: 1300 * (ribs + cross + bare) * (low - .8) / 5.6 })] : [];          // feet: closed, with ribs or classic, the first two each with or without the hole to push out; extra: a thicker or thinner bottom of hollow feet
        return t ? [foot, ...sole, zone(5.6, t.from, thick), zone(t.from, t.to, { ...(how.wall < .9 ? { w84: out + mid, in84: mid } : { w100: out + mid, in100: mid }) }), zone(t.to, high, thick), ...rim] : [foot, ...sole, zone(5.6, high, thick), ...rim];
      }
      const [cells, units, s] = q.args, L = S.layout(cells, s), up = S.raised(units, s) * 7, area = cells.length * 1764 - corner(cells), low = S.floorOf(cells, s), list = [{ z0: 0, z1: low, floor: area }]; if (up) list.push({ z0: low, z1: low + up, block: area });
      const rest = m.volume - area * (low + up), stoutest = Math.max(0, ...L.walls.map(w => w.t)), small = Math.min(...L.size ?? [99]) < 10, row = L.lanes || L.halves, kind = row ? (small ? 'thin' : 'thick') : small && s.ends === 'frame' ? 'snug' : stoutest < 1 ? 'thin' : 'thick'; if (rest > 1) list.push({ z0: low + up, z1: top, ...(L.ridges ? { ridge: rest / (top - low - up) } : { walls: rest / (top - low - up), [kind]: crossings(cells, L) + (kind === 'snug' ? L.walls.length + 1 : 0), gaps: L.windows?.length ?? 0, lanes: L.lanes ? L.walls.length : 0, stout: stoutest > 1.5 && kind !== 'snug' ? crossings(cells, L) + L.walls.length : 0 }) });          // crossings of thin and of thick walls; snug: how many small fields closed on all sides, each of them slow because of its short sides
      return list;
    }
    const crossings = (cells, L) => { const on = c => has(cells, c), at = v => Math.round(v / 42); return L.walls.filter(w => w.run).reduce((n, a) => n + L.walls.filter(b => !b.run && a.at > b.from && a.at < b.to && on([at(a.at), at(b.at)])).length, 0); };
    const corner = cells => { const l = S.outline(cells, S.BODY); let a = 0; for (const p of l) p.forEach((q, i) => { const n = p[(i + 1) % p.length]; a += (q[0] * n[1] - n[0] * q[1]) / 2; }); return cells.length * 1764 - a; };
    const grams = (zs, fil, P) => P.heavy[fil - 1] * zs.reduce((s, z) => s + (z.z1 - z.z0) * Object.entries(P.times.g).reduce((t, [k, v]) => t + (z[k] || 0) * v, 0), 0);
    /* What all boxes of a design take together, built like this: {g, min}; without the start of a print, to compare two ways */
    function boxes(d, way = {}) {
      const P = who(d), start = P.times.start * P.rate[0] / 60; let g = 0, min = 0; for (const q of pieces({ ...d, ...way, plate: 'none' })) if (q.kind === 'box' && !q.big) { const z = zones(q, { size: [0, 0, q.args[1] * 7 + (q.args[3]?.lip ? BX.lip.height : 0)] }); g += q.n * grams(z, 1, P); min += q.n * (minutes([z], 1, P) - start); } return { g, min };
    }
    const secs = (z, fil, P) => P.times.each[like(fil)] + Object.entries(P.times.s).reduce((t, [k, v]) => t + (z[k] || 0) * v, 0);
    /* A plate: every layer takes as long as its lines, at least the time a layer of this filament needs to cool (P.least: measured, and its setting), but the nozzle goes slower only down to a limit (times.most). zs = the zones of each piece on it, fil = its filament, or one per piece */
    function minutes(zs, fil, P) {
      if (!zs.length) return 0; const f = zs.map((_, i) => Array.isArray(fil) ? fil[i] : fil), all = zs.flatMap((l, i) => l.map(z => ({ ...z, f: f[i] }))), cuts = [...new Set(all.flatMap(z => [z.z0, z.z1]))].sort((a, b) => a - b); let s = P.times.start * P.rate[f[0] - 1];
      for (let i = 0; i + 1 < cuts.length; i++) {
        const mid = (cuts[i] + cuts[i + 1]) / 2, on = all.filter(z => z.z0 < mid && z.z1 > mid); let own = 0, rated = 0, cool = 0; for (const z of on) { const t = secs(z, z.f, P); own += t; rated += t * P.rate[z.f - 1]; }
        for (const k of new Set(on.map(z => z.f))) cool = Math.max(cool, P.rate[k - 1] * Math.max(Math.min(P.least[k - 1][0], own * (P.times.most?.[like(k)] ?? 1e9)), Math.min(P.least[k - 1][1], own * 2.4)));
        s += (cuts[i + 1] - cuts[i]) / .2 * Math.max(rated, cool);
      }
      return (s + swaps(zs, f, P).s) / 60;
    }
    /* How often the filament changes on a plate, and the seconds and grams that costs: one change less per layer than there are filaments in it. On a nozzle of its own (P.heads = how many the printer has) a filament only prints a little on the prime tower (swap.own);
       on a shared one the old filament is flushed out as well, the more the further the colours are apart. Of three filaments on two nozzles Bambu Studio lets those share that flush the least */
    function swaps(zs, fil, P) {
      const spool = fil.map(f => P.slot[f - 1]), high = zs.map(l => Math.max(...l.map(z => z.z1))), tops = [...new Set(spool)].map(k => [k, Math.max(...high.filter((_, i) => spool[i] === k))]).sort((a, b) => b[1] - a[1]); const c = P.times.swap; let n = 0, s = 0, g = 0;
      tops.slice(1).forEach(([k, top], i) => { const m = Math.round(top / .2); n += m; if (i + 1 < P.heads) { s += m * c.own.s; g += m * c.own.g; return; }
        const each = tops.slice(0, i + 1).map(([q]) => (P.flush[k - 1][q - 1] + P.flush[q - 1][k - 1]) / 2), flush = P.heads > 1 ? Math.min(...each) : each.reduce((a, b) => a + b, 0) / each.length; s += m * (c.s + flush * c.w); g += m * (c.g + flush * .00126); });
      return { n, s, g };
    }

    // ---------- plates
    /* A plate that is being filled: put(width, depth) finds a free place and says whether there was one; done() = [[x, y, turned by 90 degrees], ...] around the plate's centre, all of it moved to the middle.
       gap = between two pieces; turn = pieces may be turned by 90 degrees; far = only the first piece comes closer to the edge than 3 mm, and the place next to the printer's corner is taken last; rule = which free place is taken: 0 the one nearest to the back, 1 nearest to the left, 2 where the piece reaches least far to the front.
       The front left corner (P.corner, X1 Carbon 18 x 28), and whatever is outside P.area, belong to the printer */
    function sheet(P, { gap = 6, turn = true, rule = 0, far = false } = {}) {
      const [x0, y0, x1, y1] = P.area, W = x1 - x0, H = y1 - y0, [cx, cy] = P.corner || [0, 0], on = [], E = .01;          // y from the back edge
      const inside = (q, x, y, m, c) => x >= m - E && y >= m - E && x + q.w <= W - m + E && y + q.h <= H - m + E && !(cx && x < cx + c && y + q.h > H - cy - c), clear = (x, y, w, h) => on.every(q => x >= q.x + q.w + gap - E || x + w + gap <= q.x + E || y >= q.y + q.h + gap - E || y + h + gap <= q.y + E);
      const worth = [(x, y) => y * 1e4 + x, (x, y) => x * 1e4 + y, (x, y, w, h) => (y + h) * 1e4 + x][rule];
      function put(w, h, fixed = !turn) {
        for (const [m, c] of far && on.length ? [[3, 2]] : [[3, 2], [2, .5]]) {                     // closer to the edge only where there is no other room: a box of six cells is as wide as the plate; far: only a piece on its own
          const xs = [...new Set([m, ...(cx ? [cx + c] : []), ...on.map(q => q.x + q.w + gap)])], ys = [...new Set([m, ...on.map(q => q.y + q.h + gap)])]; let best = null;
          for (const [a, b, r] of fixed || Math.abs(w - h) < E ? [[w, h, 0]] : [[w, h, 0], [h, w, 1]]) for (const y of ys) for (const x of xs) { const v = worth(x, y, a, b) + r * .5 + (far && cx && x === cx + c ? 1e9 : 0); if ((!best || v < best.v) && inside({ w: a, h: b }, x, y, m, c) && clear(x, y, a, b)) best = { x, y, w: a, h: b, r, m, c, v }; }
          if (best) { on.push(best); return true; }
        }
        return false;
      }
      function done() {
        const lo = k => Math.min(...on.map(q => q[k])), hi = (k, s) => Math.max(...on.map(q => q[k] + q[s])), dx = (W - lo('x') - hi('x', 'w')) / 2, dy = (H - lo('y') - hi('y', 'h')) / 2, fits = (a, b) => on.every(q => inside(q, q.x + a, q.y + b, Math.min(q.m, 2), q.c)); let to = [0, 0];
        for (let k = 0; k <= 40; k++) { const t = 1 - k / 40; if (fits(dx, dy * t)) { to = [dx, dy * t]; break; } if (fits(dx * t, dy)) { to = [dx * t, dy]; break; } }          // too close to that corner: further back, or further right
        const ox = (x0 + x1 - P.bed[0]) / 2 - W / 2, oy = (y0 + y1 - P.bed[1]) / 2 + H / 2; return on.map(q => [q.x + to[0] + q.w / 2 + ox, oy - q.y - to[1] - q.h / 2, q.r]);
      }
      return { put, done };
    }
    /* Pieces on one plate, [[index, x, y, turned], ...] around its centre, or null when they don't fit */
    function pack(sizes, P, gap) { const order = sizes.map((_, i) => i).sort((a, b) => sizes[b][1] - sizes[a][1] || sizes[b][0] - sizes[a][0]), t = sheet(P, { gap }); return order.every(i => t.put(...sizes[i])) ? t.done().map(([x, y, r], n) => [order[n], x, y, r]) : null; }
    /* Ways to lay the same pieces: in which order, turned or not, how close. The first ones are the calmest to look at; a later one only counts when it needs fewer plates */
    const ORDERS = [(a, b) => b[1] - a[1] || b[0] - a[0], (a, b) => b[0] * b[1] - a[0] * a[1], (a, b) => Math.max(...b) - Math.max(...a) || Math.min(...b) - Math.min(...a), (a, b) => b[0] - a[0] || b[1] - a[1]], CALM = { gap: 6, turn: false, order: 0, rule: 0 }, TRIES = [CALM, { ...CALM, far: true }, ...[6, 3].flatMap(gap => [false, true].flatMap(turn => ORDERS.flatMap((_, order) => [0, 1, 2].map(rule => ({ gap, turn, order, rule }))))).slice(1)];
    /* For many pieces, where trying all of them takes too long: those that found the fewest plates in 660 random sets */
    const BEST = [...TRIES.slice(0, 2), ...[[3, 1, 1, 1], [3, 1, 1, 0], [3, 1, 1, 2], [3, 1, 3, 1], [6, 1, 0, 1], [3, 1, 2, 0], [3, 0, 3, 0], [6, 1, 0, 2], [3, 1, 0, 2]].map(([gap, turn, order, rule]) => ({ gap, turn: !!turn, order, rule }))];
    /* No filling needs fewer plates than this: by area, and because two pieces that are both larger than half of the plate never share one */
    function least(sizes, P, gap = 3) { const [x0, y0, x1, y1] = P.area, W = x1 - x0 - 4 + gap, H = y1 - y0 - 4 + gap, sum = sizes.reduce((s, [w, h]) => s + (w + gap) * (h + gap), 0), large = sizes.filter(([w, h]) => 2 * (Math.min(w, h) + gap) > Math.max(W, H)).length; return Math.max(1, large, Math.ceil(sum / (W * H) - 1e-6)); }

    const WAYS = ['few', 'high', 'one'], KINDS = ['base', 'box', 'insert', 'key'], laid = new WeakMap();          // laid = where the pieces lie, kept per printer and filaments: the page asks again after every change
    /* May these filaments share a plate? Only with much the same temperatures */
    const mixes = (fils, P) => { const on = fils.map(f => P.fil[f - 1]), apart = i => Math.max(...on.map(f => f.heat[i])) - Math.min(...on.map(f => f.heat[i])); return new Set(on.map(f => ({ fibre: 'petg' })[f.kind] ?? f.kind)).size < 2 && apart(0) <= 25 && apart(1) <= 15; };          // °C of the nozzle, and of the bed, which has only one temperature for all of them
    /* list = pieces with {mesh, zones}. how: 'few' = as few plates as possible, one filament on each; 'high' = bases, boxes of one height and inserts apart, and nothing more on a plate that would take over D.hours with it; 'one' = everything on one plate, whatever its filament: null when that can't be.
       Keys lie in the openings of the bases, two in a cell; spots = the parts of the base on a plate; keys beyond that are laid like the other pieces. tower = the place kept free for the prime tower, {at: its middle, size, from: the point Bambu Studio places it by}: measured for every printer (P.times.swap.tower: left, front, right, back of that point, for 2 and 3 filaments).
       items: [[key, x, y, 1 = turned by 90 degrees], ...] */
    function plates(list, P, how = 'few') {
      const all = list.flatMap(q => Array.from({ length: q.n }, (_, i) => q.kind === 'base' ? { ...q, spot: q.spots?.[i] } : q)), size = q => [q.mesh.size[0], q.mesh.size[1]], places = all.reduce((s, q) => s + (q.kind === 'base' ? 2 * q.args[0] * q.args[1] : 0), 0), pins = all.filter(q => q.kind === 'key'), keys = pins.slice(0, places), spool = q => P.slot[q.fil - 1], spools = new Set(all.map(spool)).size, many = spools > 1, [tl, tf, tr, tb] = P.times.swap.tower[Math.min(3, spools)] ?? [0, 0, 0, 0];
      if (how === 'one' && many && (!P.key || !mixes(all.map(q => q.fil), P))) return null;
      const alike = (o, q) => how === 'one' || (how === 'few' ? spool(o.items[0]) === spool(q) : o.items[0].kind === q.kind && (q.kind !== 'box' || Math.abs(o.items[0].mesh.size[2] - q.mesh.size[2]) < .1) && minutes([...o.items, q].map(i => i.zones), q.fil, P) <= D.hours * 60);
      const lay = (l, way, out = []) => { const by = ORDERS[way.order]; for (const q of [...l].sort((a, b) => (how === 'few' && !way.mixed ? spool(a) - spool(b) : 0) || (way.mixed ? 0 : KINDS.indexOf(a.kind) - KINDS.indexOf(b.kind)) || (how === 'high' && b.mesh.size[2] - a.mesh.size[2]) || by(size(a), size(b)))) {
        const room = o => { if (o.no.has(q.key)) return false; const ok = alike(o, q) && o.sheet.put(...size(q)); if (!ok) o.no.add(q.key); return ok; };          // a plate only gets fuller: what didn't fit once never will
        const p = out.find(room); if (p) p.items.push(q); else { const o = { items: [q], no: new Set(), sheet: sheet(P, way), tower: how === 'one' && many }; if (o.tower) o.sheet.put(tr - tl, tb - tf, true); if (!o.sheet.put(...size(q))) { o.sheet = sheet(P, { ...way, turn: true }); o.sheet.put(...size(q)); o.tight = true; } out.push(o); }
      } return out; };
      /* The first way that needs as few plates as can be, else the best of them. Many pieces: fewer ways, or the page would have to wait */
      const best = l => {
        if (!l.length) return []; const by = new Map(); for (const q of l) { const k = how === 'one' ? 0 : spool(q); if (!by.has(k)) by.set(k, []); by.get(k).push(size(q)); } const goal = how === 'one' ? 1 : [...by.values()].reduce((s, v) => s + least(v, P), 0), many = l.length > 24, ways = l.length > 400 ? BEST.slice(1, how === 'high' ? 2 : 4) : many ? BEST.slice(0, how === 'high' ? 3 : 11) : how === 'high' ? BEST : [...TRIES, ...TRIES.map(w => ({ ...w, mixed: true }))];
        let out = null; for (const way of ways) { const now = lay(l, way); if (how === 'one' ? now.length === 1 && !now[0].tight : !out || now.length < out.length) out = now; if (out && out.length <= goal) break; } return out ?? lay(l, TRIES[0]);
      };
      const rest = [...all.filter(q => q.kind !== 'key'), ...pins.slice(places)], seen = laid.get(P) ?? laid.set(P, new Map()).get(P), told = `${how} ${rest.map(q => `${q.key}:${q.fil}`).join('#')}`;
      if (!seen.has(told)) { if (seen.size > 60) seen.clear(); seen.set(told, best(rest).map(o => ({ ids: o.items.map(i => rest.indexOf(i)), at: o.sheet.done(), tower: o.tower, tight: o.tight }))); }
      const out = seen.get(told).map(o => ({ ...o, items: o.ids.map(i => rest[i]) }));
      if (how === 'one' && (out.length > 1 || out[0]?.tight)) return null;
      const from = o => Math.min(...o.items.map(q => q.spot ? q.spot[1] * 1000 + q.spot[0] : 1e6)), bases = o => o.items.filter(q => q.kind === 'base'), first = o => Math.min(...o.items.map(q => KINDS.indexOf(q.kind)));          // plates of the base in the order of its parts: from the front, left to right
      return out.map((o, i) => [o, i]).sort(([p, i], [q, j]) => (bases(q).length > 0) - (bases(p).length > 0) || (bases(p).length ? from(p) - from(q) : first(p) - first(q)) || i - j).map(([o]) => {
        const at = [...o.at], tower = o.tower && !o.tight ? at.shift() : null, items = o.items.map((q, i) => { const [x, y, r] = at[i]; return r ? [q.key, x, y, 1] : [q.key, x, y]; }), on = [...o.items];
        const cells = o.items.flatMap((q, i) => q.kind !== 'base' ? [] : Array.from({ length: q.args[0] * q.args[1] }, (_, k) => { const u = (k % q.args[0] - (q.args[0] - 1) / 2) * 42, v = (Math.floor(k / q.args[0]) - (q.args[1] - 1) / 2) * 42, [x, y, r] = at[i]; return r ? [x - v, y + u] : [x + u, y + v]; }));
        for (const dy of [4, -4]) for (const [x, y] of cells) { const q = keys.pop(); if (!q) break; items.push([q.key, x, y + dy]); on.push(q); }
        const zones = on.map(q => q.zones), fils = on.map(q => q.fil), used = [...new Set(fils)], kinds = KINDS.filter(k => on.some(q => q.kind === k)), change = swaps(zones, fils, P), names = [...new Set(used.map(f => P.fil[f - 1].name))];
        return { name: `${kinds.map(k => ({ base: 'Base', box: 'Boxes', insert: 'Inserts', key: 'Pins' })[k]).join(', ')} - ${names.join(', ')}`, kinds, names, fil: o.items[0].fil, min: minutes(zones, fils, P), g: on.reduce((s, q) => s + grams(q.zones, q.fil, P), 0) + change.g, swaps: change.n, items, ...(tower && { tower: { at: tower.slice(0, 2), size: [tr - tl, tb - tf], from: [tower[0] - (tl + tr) / 2, tower[1] - (tf + tb) / 2] } }), ...(cells.length && { spots: bases(o).map(q => q.spot).filter(Boolean) }) };
      });
    }
    /* The plates of a design: as chosen; what can't be on one plate is put on as few as possible */
    const filled = (list, P, how) => plates(list, P, how) ?? plates(list, P);
    return { MOST, SPEEDS, who, printing, ownPrinter, ownFil, lacks, isOwn, id, same, has, wall, walls, rooms, roomOf, flip, sweep, allWalls, grow, drop, shift, place, edges, pull, resized, free, fits, clean, parts, cutAs, reach, carve, slide, unite, limit, limits, tooBig, largest, oneSpace, near, shape, pieces, chosen, zones, grams, minutes, boxes, built, differs, remake, stacks, tall, spaces, held, usualLayers, STANDARD, CHOICES, LEVELS, gives, needs, sturdy, levelOf, insertGrams, plain, swaps, pack, plates, filled, least, WAYS, mixes, order, pairs };
  };
})(typeof module === 'object' ? module.exports : window);
