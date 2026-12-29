/* Where the organizer stands in the 3D picture: a drawer, a tool chest, a workbench, a desk. Only for looking at it, nothing here is printed.
   organizerScenes(THREE) -> {list, build, touch, env, organizer}
     list                      [{key, name, view: {a, b, d} (turn, height, distance), finishes: [[key, name, colour of its dot], ...]}]; the first one, "plain", is the empty dark picture
                               tops: the same list for its worktop, where that is chosen by itself; top(finish) = the worktop until the user picks one
     build(key, finish, size, top)  size = {w, d, h: the organizer in mm, floor: the height it stands on} -> a group around it, the organizer's middle at x 0, y 0
     env(renderer)             what shiny surfaces mirror
   One more surrounding = one entry in LIST and one function in ROOMS. Sizes in mm, z up, the front looks to -y. Everything is drawn here, textures too: no picture files, no brands.
   object.userData.front = y: the object is only shown while the camera is in front of it (it would stand in the way from behind). */
(function (root) {
  root.organizerScenes = function (THREE) {
    const OAK = ['oak', 'Smoked oak', '#5c4a3a'], ASH = ['ash', 'Black ash', '#242120'], STEEL = ['steel', 'Steel', '#a3a6a9'], DARK = ['blackened', 'Black steel', '#2c2d30'];          // calm surfaces, hardly any grain
    const TOPS = [OAK, ASH, STEEL, DARK], CHEST = [['red', 'Red', '#8a0a14'], DARK, STEEL, OAK, ASH];
    const top = body => body === 'oak' ? 'ash' : 'oak';                // not the wood of the drawers themselves
    const LIST = [
      { key: 'plain', name: 'Plain', view: { a: -.55, b: .85, d: 1 }, finishes: [] },
      { key: 'drawer', name: 'Drawer', view: { a: -.38, b: .86, d: 1.6 }, finishes: CHEST, tops: TOPS, top },
      { key: 'chest', name: 'Tool chest', view: { a: -.5, b: .42, d: 2.3 }, finishes: CHEST, tops: TOPS, top },
      { key: 'bench', name: 'Workbench', view: { a: -.5, b: .42, d: 1.7 }, finishes: TOPS },
      { key: 'desk', name: 'Desk', view: { a: .2, b: .36, d: 2.6 }, finishes: TOPS }];

    // ---------- textures, calculated once and kept
    const hash = (x, y, s) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 1442695041) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
    const mod = (a, n) => ((a % n) + n) % n, mix = (a, b, t) => a + (b - a) * t, step = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    function noise(x, y, s, nx, ny) {                                 // smooth noise 0 to 1 that repeats after nx, ny
      const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, p = u * u * (3 - 2 * u), q = v * v * (3 - 2 * v), a = mod(i, nx), b = mod(i + 1, nx), c = mod(j, ny), d = mod(j + 1, ny);
      return mix(mix(hash(a, c, s), hash(b, c, s), p), mix(hash(a, d, s), hash(b, d, s), p), q);
    }
    const clouds = (x, y, s, n, o = 4) => { let t = 0, k = .5, f = 1; for (let i = 0; i < o; i++) { t += k * noise(x * f, y * f, s + i, n * f, n * f); k /= 2; f *= 2; } return t / (1 - 1 / 2 ** o); };
    const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), kept = new Map(), once = (k, f) => { if (!kept.has(k)) kept.set(k, f()); return kept.get(k); };
    function paint(w, h, W, H, dot) {                                 // dot(x, y) -> [r, g, b]; drawn small, stretched to W x H (along the grain nothing is lost)
      const a = document.createElement('canvas'); a.width = w; a.height = h; const c = a.getContext('2d'), im = c.createImageData(w, h);
      for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) { const p = dot(x, y); im.data[i] = p[0]; im.data[i + 1] = p[1]; im.data[i + 2] = p[2]; im.data[i + 3] = 255; }
      c.putImageData(im, 0, 0); if (W === w && H === h) return a; const b = document.createElement('canvas'); b.width = W; b.height = H; const g = b.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(a, 0, 0, W, H); return b;
    }
    function texture(canvas, mm, colour = true) { const t = new THREE.CanvasTexture(canvas); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / mm[0], 1 / mm[1]); t.anisotropy = 8; if (colour) t.encoding = THREE.sRGBEncoding; return t; }
    /* Boards along x, 800 x 800 mm: straight, quiet grain between two tones close to each other, a few fine pores, boards that hardly differ. con = how much of the two tones is used, wave = how far the grain wanders */
    const WOOD = { oak: { light: '#5c4a3a', dark: '#42342a', con: .5, board: 200, wave: 6 }, ash: { light: '#302d2b', dark: '#181615', con: .55, board: 266.7, wave: 12 } };
    const wood = kind => once(`wood ${kind}`, () => {
      const K = WOOD[kind], L = rgb(K.light), A = rgb(K.dark), h = 2048;
      return paint(512, h, 2048, h, (x, y) => {
        const u = x / 512 * 800, v0 = y / h * 800, k = Math.floor(v0 / K.board), s = 40 + k * 11, v = v0 + K.wave * (noise(u / 266.7, v0 / 100, s, 3, 8) - .5);
        const n = .16 * noise(u / 100, v / .8, s + 1, 8, 1000) + .24 * noise(u / 200, v / 2.5, s + 2, 4, 320) + .32 * noise(u / 400, v / 8, s + 3, 2, 100) + .28 * noise(u / 800, v / 32, s + 4, 1, 25), pore = .3 * step(.72, .95, noise(u / 16, v / .55, s + 5, 50, 1455));
        const t = Math.min(1, Math.max(0, .5 + (n - .5) * 2.2 * K.con + .25 * (hash(k, 1, 4) - .5) + pore * .5)), gap = Math.min(v0 - k * K.board, (k + 1) * K.board - v0) < .4 ? .72 : 1;
        return [0, 1, 2].map(i => mix(L[i], A[i], t) * gap);
      });
    });
    /* A cast wall, 4800 x 2400 mm, and not a perfect one: panels of different tone, joints that don't quite meet, water stains, rough spots, cracks. blur = out of focus, like behind a close-up */
    const concrete = blur => once(`concrete ${blur}`, () => {
      const w = 512, h = 256, k = 4800 / w, z = 2, crack = [[900, 300, 1.1], [3300, 1500, -.6]].map(([x, y, s], n) => ({ x, y, s, n }));
      const sharp = paint(w, h, w, h, (x, y) => {
        const u = x * k, v = y * k, i = Math.floor(u / 1200), off = 14 * (hash(i, 1, 3) - .5), j = Math.floor((v + off) / 1200), px = mod(u, 1200), py = mod(v + off, 1200), big = clouds(z * x / 170.7, z * y / 170.7, 11, 6, 6), mid = clouds(z * x / 32, z * y / 32, 31, 32, 3), run = noise(z * x / 5, 0, 51, 205, 1) * noise(z * x / 40, z * y / 256, 52, 26, 2);
        let g = 122 + 52 * (hash(i, j, 21) - .5) + 215 * (big - .5) + 56 * (mid - .5) + 6 * (hash(x, y, 1) - .5);
        g -= 115 * step(.24, .7, run) * step(.1, .9, 1 - py / 1500);                                                              // water ran down from the joints
        const rough = step(.60, .70, clouds(z * x / 64, z * y / 64, 71, 16, 3)); if (rough && hash(x, y, 5) > .7) g *= 1 - .55 * rough;
        const e = Math.min(px, 1200 - px, py, 1200 - py); if (e < 9) g *= .3; else if (e < 34) g *= 1 - .2 * (1 - e / 34);
        const hole = Math.min(...[[240, 240], [960, 240], [240, 960], [960, 960]].map(([a, b]) => Math.hypot(px - a, py - b))); if (hole < 17) g *= .45; else if (hole < 50) g *= .88 + .12 * (hole - 17) / 33;
        for (const c of crack) { const t = u - c.x, y0 = c.y + t * c.s + 60 * (noise(u / 40, 0, 80 + c.n, 120, 1) - .5) + 22 * (noise(u / 11, 0, 90 + c.n, 437, 1) - .5); if (t > 0 && t < 620 && Math.abs(v - y0) < 9) g *= .3; }
        return [g, g * .982, g * .955];
      });
      if (!blur) return sharp; const g = sharp.getContext('2d'), im = g.getImageData(0, 0, w, h), a = im.data, r = blur;                           // three passes of a mean over 2 r + 1 pixels are as good as a lens
      for (let n = 0; n < 3; n++) for (const [len, rows, st, up] of [[w, h, 4, 4 * w], [h, w, 4 * w, 4]]) for (let j = 0; j < rows; j++) for (let c = 0; c < 3; c++) {
        const at = i => j * up + mod(i, len) * st + c, old = Array.from({ length: len }, (_, i) => a[at(i)]); let sum = 0; for (let i = -r; i <= r; i++) sum += old[mod(i, len)]; for (let i = 0; i < len; i++) { a[at(i)] = sum / (2 * r + 1); sum += old[mod(i + r + 1, len)] - old[mod(i - r, len)]; }
      }
      g.putImageData(im, 0, 0); return sharp;
    });
    const even = (cloud, grain) => once(`even ${cloud}`, () => paint(512, 512, 512, 512, (x, y) => { const g = 200 + cloud * (clouds(x / 64, y / 64, 61, 8, 5) - .5) + grain * (hash(x, y, 9) - .5); return [g, g, g]; }));          // steel without lines: only very soft clouds
    const ribs = () => once('ribs', () => paint(4, 32, 4, 32, (x, y) => { const g = 150 + 60 * step(4, 14, Math.abs(y - 16)); return [g, g, g]; }));
    const screen = () => once('screen', () => paint(256, 144, 1024, 576, (x, y) => { const u = x / 256, v = y / 144, r = Math.hypot(u - .72, (v - 1.05) * .8), g = 16 + 74 * step(.95, .1, r) + 1.5 * hash(x, y, 2); return [g, g * .985, g]; }));

    // ---------- materials
    const lin = h => new THREE.Color(h).convertSRGBToLinear();
    const MATS = {
      plastic: () => new THREE.MeshStandardMaterial({ color: lin('#161618'), roughness: .72, flatShading: true, envMapIntensity: .6 }), foot: () => new THREE.MeshStandardMaterial({ color: lin('#161618'), roughness: .72, flatShading: true, envMapIntensity: .6 }), inserts: () => new THREE.MeshStandardMaterial({ color: lin('#8f0f19'), roughness: .48, flatShading: true, envMapIntensity: .5 }),
      glass: () => new THREE.MeshStandardMaterial({ color: lin('#c9c9cc'), roughness: .3, transparent: true, opacity: .16, depthWrite: false }),
      red: () => coat('#940b16', .85),
      steel: () => sheet('#b9bbbd', even(10, 8), 400, .42), blackened: () => sheet('#3a3b3e', even(40, 10), 700, .4), silver: () => new THREE.MeshStandardMaterial({ color: lin('#b4b6b9'), roughness: .3, metalness: .95, envMapIntensity: 1.1 }), pull: () => new THREE.MeshStandardMaterial({ color: lin('#46474a'), roughness: .34, metalness: .9, envMapIntensity: 1.1 }),
      inside: () => new THREE.MeshStandardMaterial({ color: lin('#1d1d1f'), roughness: .45, metalness: .5, envMapIntensity: .8 }), dark: () => new THREE.MeshStandardMaterial({ color: lin('#161617'), roughness: .7, envMapIntensity: .5 }), hole: () => new THREE.MeshBasicMaterial({ color: 0x050505 }),
      rubber: () => new THREE.MeshStandardMaterial({ color: lin('#39393c'), map: texture(ribs(), [40, 4.2]), roughness: .85, envMapIntensity: .4 }),
      oak: () => board('oak'), ash: () => board('ash'),
      wall: () => new THREE.MeshStandardMaterial({ map: texture(concrete(1), [4800, 2400]), color: lin('#d2cfca'), roughness: .95, envMapIntensity: .3 }), floor: () => new THREE.MeshPhysicalMaterial({ reflectivity: .1, map: texture(concrete(1), [4800, 2400]), color: lin('#55555a'), roughness: .9, envMapIntensity: .2 }),
      shade: () => new THREE.MeshBasicMaterial({ map: texture(once('shade', () => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), r = g.createRadialGradient(104, 118, 12, 128, 128, 128); r.addColorStop(0, 'rgba(0,0,0,0)'); r.addColorStop(.4, 'rgba(0,0,0,.16)'); r.addColorStop(.75, 'rgba(0,0,0,.6)'); r.addColorStop(1, 'rgba(0,0,0,.88)'); g.fillStyle = r; g.fillRect(0, 0, 256, 256); return c; }), [1, 1]), transparent: true, depthWrite: false }),
      night: () => new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: .88, depthWrite: false }),
      black_glass: () => new THREE.MeshStandardMaterial({ color: 0x020202, roughness: .12, emissive: 0xffffff, emissiveMap: texture(screen(), [600, 337.5]), emissiveIntensity: .55, envMapIntensity: .55 }),
    };
    const coat = (c, metal) => new THREE.MeshPhysicalMaterial({ color: lin(c), roughness: .38, metalness: metal, clearcoat: .15, clearcoatRoughness: .2, envMapIntensity: .8 });          // metallic paint on sheet metal
    const board = k => new THREE.MeshPhysicalMaterial({ reflectivity: .22, map: texture(wood(k), [800, 800]), bumpMap: texture(wood(k), [800, 800], false), bumpScale: .12, roughness: .62, envMapIntensity: .5 });          // oiled, not lacquered: no glare from behind
    const sheet = (c, look, mm, r) => new THREE.MeshStandardMaterial({ color: lin(c), map: texture(look, [mm, mm]), roughness: r, metalness: .95 });
    const mat = k => once(`mat ${k}`, MATS[k]);
    const tint = (k, c) => mat(k).color.copy(lin(c).multiplyScalar(k === 'inserts' ? .62 : .9));          // plastic in the colour of its filament; a little deeper, as the light of a room is warm and strong

    // ---------- shapes
    function wrap(g, grain = 0) {                                     // the texture lies on every side in true size; grain = the axis it runs along
      g = g.index ? g.toNonIndexed() : g; const p = g.attributes.position, uv = new Float32Array(p.count * 2), at = (i, k) => p.array[3 * i + k], A = new THREE.Vector3(), Bv = new THREE.Vector3();
      for (let i = 0; i < p.count; i += 3) {
        A.set(at(i + 1, 0) - at(i, 0), at(i + 1, 1) - at(i, 1), at(i + 1, 2) - at(i, 2)); Bv.set(at(i + 2, 0) - at(i, 0), at(i + 2, 1) - at(i, 1), at(i + 2, 2) - at(i, 2)); A.cross(Bv); const n = [Math.abs(A.x), Math.abs(A.y), Math.abs(A.z)], k = n.indexOf(Math.max(...n)), o = [0, 1, 2].filter(q => q !== k), [a, b] = o.includes(grain) ? [grain, o.find(q => q !== grain)] : o;
        for (let j = 0; j < 3; j++) { uv[2 * (i + j)] = at(i + j, a); uv[2 * (i + j) + 1] = at(i + j, b); }
      }
      g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g;
    }
    function kit(big = 1) {                                          // big = how many times larger than usual the room is
      const G = new THREE.Group(), add = (g, m, more = {}) => { const o = new THREE.Mesh(g, typeof m === 'string' ? mat(m) : m); o.castShadow = more.cast !== false; o.receiveShadow = more.shadow !== false; if (more.front !== undefined) o.userData.front = more.front; G.add(o); return o; };
      const block = (x0, x1, y0, y1, z0, z1, m, more = {}) => add(wrap(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), more.grain), m, more);
      /* A plate with round corners (r) and edges (e): lying (z0 to z1) or, with up, standing with its thickness along y */
      const plate = (x0, x1, a0, a1, b0, b1, m, { r = 4, e = 1.5, up = false, tilt = 0, ...more } = {}) => {
        const w = x1 - x0 - 2 * e, h = a1 - a0 - 2 * e, c = Math.max(.1, r - e), s = new THREE.Shape(), X = -w / 2, Y = -h / 2;
        s.moveTo(X + c, Y); s.lineTo(-X - c, Y); s.absarc(-X - c, Y + c, c, -Math.PI / 2, 0); s.lineTo(-X, -Y - c); s.absarc(-X - c, -Y - c, c, 0, Math.PI / 2); s.lineTo(X + c, -Y); s.absarc(X + c, -Y - c, c, Math.PI / 2, Math.PI); s.lineTo(X, Y + c); s.absarc(X + c, Y + c, c, Math.PI, 1.5 * Math.PI);
        const t = b1 - b0, g = new THREE.ExtrudeGeometry(s, { depth: t - 2 * e, bevelEnabled: true, bevelThickness: e, bevelSize: e, bevelSegments: 3, curveSegments: 8 }).translate(0, 0, -t / 2 + e); if (up) g.rotateX(Math.PI / 2 - tilt);
        return add(wrap(g.translate((x0 + x1) / 2, up ? (b0 + b1) / 2 : (a0 + a1) / 2, up ? (a0 + a1) / 2 : (b0 + b1) / 2), more.grain), m, more);
      };
      const room = (y, z) => {
        const w = add(wrap(new THREE.PlaneGeometry(9600 * big, 4800 * big).rotateX(Math.PI / 2).translate(500, y, z + 2400 * big)), 'wall', { cast: false, shadow: false }), f = add(wrap(new THREE.PlaneGeometry(9600 * big, 6000 * big).translate(0, y - 3000 * big, z)), 'floor', { cast: false }), s = add(new THREE.PlaneGeometry(4600 * big, 3400 * big).rotateX(Math.PI / 2).translate(0, y - 2, 250 * big), 'shade', { cast: false }); s.receiveShadow = false;
        for (const [x0, x1, z0, z1] of [[-4800 * big, -2300 * big, z, z + 4800 * big], [2300 * big, 4800 * big, z, z + 4800 * big], [-2300 * big, 2300 * big, 1950 * big, z + 4800 * big]]) { const o = add(new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(Math.PI / 2).translate((x0 + x1) / 2, y - 2, (z0 + z1) / 2), 'night', { cast: false }); o.receiveShadow = false; }
        return [w, f];
      };
      return { G, add, block, plate, room };
    }
    /* A roller cabinet. y = its front, top = the height of its worktop; open = {z0, z1}: the place of the drawer that stands open, else null */
    function cabinet({ block, plate, add }, { w, d, y, top, body, lid, open, front }) {
      const more = { front }, T = 30, z = top - T, H = [70, 95, 95, 145, 200], n = open ? [open.z1 - open.z0, ...H.slice(1)] : H, sum = n.reduce((a, b) => a + b, 0), low = z - 12 - sum - 14;
      plate(-w / 2 - 8, w / 2 + 8, y - 12, y + d + 4, z, top, lid, { r: 6, e: 2.5, ...more }); plate(-w / 2, w / 2, y, y + d, low, z - .2, body, { r: 9, e: 1.5, ...more });
      let at = z - 12;
      n.forEach((h, i) => {
        if (open && !i) block(-w / 2 + 12, w / 2 - 12, y - .4, y + 1, at - h + 4, at - 2, 'hole', { cast: false, ...more }); else drawerFront({ plate, block }, w - 20, y - 17, at - h + 3, at - 3, body, more);
        at -= h;
      });
      for (const sx of [-1, 1]) for (const yy of [y + 60, y + d - 60]) { add(new THREE.CylinderGeometry(52, 52, 34, 40).rotateZ(Math.PI / 2).translate(sx * (w / 2 - 62), yy, low - 66), 'dark', more); block(sx * (w / 2 - 62) - 30, sx * (w / 2 - 62) + 30, yy - 32, yy + 32, low - 22, low, 'pull', more); }
      return low - 118;                                               // the floor of the room
    }
    function drawerFront({ plate }, w, y, z0, z1, body, more) {       // front with a pull over its whole width, dark metal; on a steel chest steel
      const pull = body === 'steel' ? 'silver' : 'pull';
      plate(-w / 2, w / 2, z0, z1 - 13, y, y + 17, body, { r: 3, e: 1.5, up: true, ...more });
      plate(-w / 2, w / 2, y - 11, y + 17, z1 - 12, z1, pull, { r: 3, e: 2, ...more }); plate(-w / 2, w / 2, z1 - 24, z1 - 6, y - 11, y - 8, pull, { r: 1.4, e: 1, up: true, ...more });
    }

    const ROOMS = {
      drawer(k, body, { w, d, h, floor }, lid) {
        const W = Math.max(540, w + 90), DD = Math.max(370, d + 50), side = [50, 75, 100, 150].find(q => q >= h + 4) || 150, x = W / 2, y = DD / 2, z = floor, F = y + 14, more = {};
        k.block(-x, x, -y, y, z - 5, z - 2, 'inside'); k.block(-x + 1, x - 1, -y + 1, y - 1, z - 2, z - .15, 'rubber', { cast: false });
        for (const s of [-1, 1]) { k.plate(...(s < 0 ? [-x - 2, -x] : [x, x + 2]), -y, y, z - 5, z + side, 'inside', { r: .9, e: .6 }); k.block(s * (x + 8) - 5, s * (x + 8) + 5, -y + 30, y + 60, z + 8, z + 46, 'steel'); }
        k.block(-x, x, y - 2, y, z - 5, z + side, 'inside'); k.block(-x, x, -y, -y + 2, z - 5, z + side - 6, 'inside');
        drawerFront(k, W + 40, -y - 17, z - 12, z + side + 12, body, more);
        const low = cabinet(k, { w: W + 60, d: DD + 60, y: F, top: z + side + 15 + 12 + 30, body, lid, open: { z0: z - 15, z1: z + side + 15 }, front: F }); k.room(F + DD + 130, low);
      },
      chest(k, body, { w, d, floor }, lid) {
        const W = Math.max(680, w + 200), DD = Math.max(460, d + 110), low = cabinet(k, { w: W, d: DD, y: -DD / 2, top: floor - .15, body, lid, open: null }); k.room(DD / 2 + 70, low);
      },
      bench(k, top, { w, d, floor }) {
        const X = Math.max(900, w / 2 + 240), Y = Math.max(340, d / 2 + 90), z = floor - .15, low = z - 900; k.plate(-X, X, -Y, Y, z - 55, z, top, { r: 5, e: 3 });
        for (const s of [-1, 1]) { for (const t of [-1, 1]) k.block(s * (X - 90) - 35, s * (X - 90) + 35, t * (Y - 70) - 35, t * (Y - 70) + 35, low, z - 55, 'dark'); k.block(s * (X - 90) - 25, s * (X - 90) + 25, -Y + 70, Y - 70, low + 150, low + 200, 'dark'); }
        k.block(-X + 90, X - 90, -Y + 45, -Y + 95, z - 135, z - 55, 'dark'); k.room(Y + 40, low);
      },
      desk(k, top, { w, d, floor }) {
        const X = Math.max(860, w / 2 + 560), z = floor - .15, back = Math.max(250, d / 2 + 160), front = -Math.max(330, d / 2 + 130), low = z - 730, cx = -(w / 2 + 195), y = back - 95; k.plate(-X - 160, X - 160, front, back, z - 28, z, top, { r: 10, e: 3 });
        for (const s of [-1, 1]) k.block(-160 + s * (X - 120) - 30, -160 + s * (X - 120) + 30, front + 60, back - 60, low, z - 28, 'dark');
        const more = { front: y }, lift = 118, sw = 624, sh = 363; k.plate(cx - 100, cx + 100, y - 95, y + 75, z, z + 6, 'silver', { r: 8, e: 1.5, ...more }); k.plate(cx - 60, cx + 60, z + 2, z + lift + 150, y + 22, y + 29, 'silver', { r: 3, e: 1.5, up: true, ...more });
        k.plate(cx - sw / 2, cx + sw / 2, z + lift, z + lift + sh, y, y + 18, 'silver', { r: 13, e: 2.5, up: true, ...more });
        const g = new THREE.PlaneGeometry(sw - 9, sh - 9), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 600, u.getY(i) * 337.5); k.add(g.rotateX(Math.PI / 2).translate(cx, y - .4, z + lift + sh / 2), 'black_glass', { cast: false, ...more });
        k.room(back + 60, low);
      },
    };
    function build(key, finish, size, lid = top(finish)) {
      const k = kit(Math.max(1, Math.hypot(size.w, size.d) / 900)); ROOMS[key](k, finish, size, lid);
      return k.G;
    }
    /* The soft dark edge where the organizer touches what it stands on. full, open = [[x, y, wide, deep], ...] in mm from its front left corner: what lies on the ground, and the cells of the base one can look through */
    function touch(size, full, open) {
      const m = 60, s = Math.min(2, 2400 / (Math.max(size.w, size.d) + 120)), c = document.createElement('canvas'), W = size.w + 2 * m, H = size.d + 2 * m; c.width = W * s; c.height = H * s; const g = c.getContext('2d'), put = l => { g.beginPath(); for (const [x, y, w, h] of l) g.rect((m + x) * s - 9999, (m + size.d - y - h) * s, w * s, h * s); g.fill(); };
      g.shadowColor = 'rgba(0,0,0,.85)'; g.shadowOffsetX = 9999; for (const b of [34, 12]) { g.shadowBlur = b * s; put(full); }
      g.globalCompositeOperation = 'destination-out'; g.shadowBlur = 7 * s; put(open);
      const dark = new THREE.Mesh(new THREE.PlaneGeometry(W, H).translate(0, 0, size.floor + .1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, opacity: .8 })); return dark;
    }
    function env(renderer) {                                          // a dark hall with a large window at the left and lamps above
      const s = new THREE.Scene(), b = (w, h, x, y, z, v, col = 0xffffff) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(v), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
      s.add(new THREE.Mesh(new THREE.BoxGeometry(20, 20, 12), [.1, .1, .05, .13, .2, .03].map(v => new THREE.MeshBasicMaterial({ color: new THREE.Color(v, v, v), side: THREE.BackSide })))); for (const y of [-5.6, -2.6]) b(1.5, 4.5, -9, y, 3, 5.5, 0xf4f8ff); b(9, 3, 0, -2, 5.8, 4); b(4, 4, 9, -5, 2, 1.6, 0xfff2e2); b(14, 5, 0, -9.5, 1, .7);
      const p = new THREE.PMREMGenerator(renderer), t = p.fromScene(s, .03).texture; b(9, 2.2, 3.5, 8, 5.2, 3); b(3, 7, -7, 6, 5, 1.6); b(5, 3.2, 5.5, -8, -3.6, 1.5); b(3, 4, -6, -8, -3, .8); const m = p.fromScene(s, .02).texture; p.dispose();          // bare steel gets more lamps to mirror, at the back and low in front: without them it looks like grey paper
      for (const k of ['steel', 'blackened', 'silver', 'red']) { mat(k).envMap = m; mat(k).needsUpdate = true; } return t;
    }
    return { list: LIST, build, touch, env, mat, paint: tint };
  };
})(typeof module === 'object' ? module.exports : window);
