/* Where the organizer stands in the 3D picture: in the open drawer of a roll cabinet, on a desk, in a steel bookcase. Only for looking at it, nothing here is printed.
   organizerScenes(THREE) -> {list, build, touch, env, mat, paint}
     list                      [{key, name, view, finishes: [[key, name, colour of its dot], ...]}]; the first one, "plain", is the empty dark picture
                               view(size, room) = {a, b, d, at}: turn, height and distance of the first look; at = [x, y, z] in mm beside the organizer, the middle of that look: closer in, it moves to the organizer. The drawer is seen steeply, or its own front would hide the boxes behind it
                               tops: the same list for its worktop, where that is chosen by itself; top(finish) = the worktop until the user picks one
                               wheels: the same list for its wheels, the first one until the user picks one
                               room: {names, lo, hi, usual(size)}: the space the organizer stands in, {w, d, h} in mm: what its sides are called, the smallest and largest, and a common size that takes this organizer
     build(key, finish, size, top, room, wheels)  finish, top, wheels = a key of their list, or any colour as '#rrggbb'; size = {w, d, h: the organizer in mm, floor: the height it stands on} -> a group around it, the organizer's middle at x 0, y 0. An organizer too large for its space is cut off there, clear red shows what does not fit
     env(renderer)             what shiny surfaces mirror; also lets the renderer cut (localClippingEnabled)
   One more surrounding = one entry in LIST and one function in ROOMS. Sizes in mm, z up, the front looks to -y. Everything is drawn here, textures too: no picture files.
   object.userData.front = y: the object is only shown while the camera is in front of it (it would stand in the way from behind).
   object.userData.seen(p) = false: it stands between the camera at p and the organizer, better leave it out.
   group.userData.big = how many times larger than usual the light has to be to reach all of the furniture. */
(function (root) {
  root.organizerScenes = function (THREE) {
    const OAK = ['oak', 'Smoked oak', '#5c4a3a'], ASH = ['ash', 'Black ash', '#242120'], STEEL = ['steel', 'Steel', '#a3a6a9'], DARK = ['blackened', 'Black steel', '#2c2d30'], GREY = ['charcoal', 'Charcoal', '#4a4c50'], RED = ['red', 'Red', '#8a0a14'];
    const TOPS = [OAK, ASH, STEEL, DARK], AIR = 4;                     // AIR: between the organizer and the walls of the drawer
    const least = (v, l) => l.find(q => q >= v) ?? Math.ceil(v / 50) * 50, inside = (v, a, b) => Math.min(b, Math.max(a, v)), high = s => s.h - s.floor;
    const usual = (lo, hi, f) => size => { const q = f(size); for (const k in q) q[k] = inside(q[k], lo[k], hi[k]); return q; }, names = { w: 'Wide', d: 'Deep', h: 'High' };
    /* The first look: mm = how much of the picture's width is seen where the organizer stands */
    const sizes = (lo, hi, f) => ({ names, lo, hi, usual: usual(lo, hi, f) }), from = (s, mm, a, b, at) => ({ a, b, d: Math.max(.7, mm / 1.153 / Math.hypot(s.w, s.d, s.h)), at });
    const LIST = [
      { key: 'plain', name: 'Plain', view: () => ({ a: -.55, b: .85, d: 1 }), finishes: [] },
      { key: 'drawer', name: 'Drawer', view: (s, r) => { const mm = inside(Math.max(s.w, .85 * s.d) / .29, 420, Math.max(r.w + 170, 1.35 * s.w)); return from(s, mm, -.4, inside(.88 + r.h / 560, .98, 1.3), [inside((r.w - s.w) / 2, 0, .17 * mm), inside((r.d - s.d) / 2 + 60, 0, .17 * mm), 0]); }, finishes: [RED, DARK, STEEL, OAK, ASH],          // steep, or the drawer's own front hides the boxes behind it
        tops: TOPS, top: body => body === 'oak' ? 'ash' : 'oak',          // not the wood of the drawers themselves
        wheels: [['red', 'Red', '#a3101b'], ['black', 'Black', '#1c1c1e']], room: sizes({ w: 200, d: 250, h: 40 }, { w: 2000, d: 900, h: 400 }, s => ({ w: least(s.w + 2 * AIR, [560, 700, 850, 1000, 1200, 1400, 1700]), d: least(s.d + 2 * AIR, [420, 500, 600, 700]), h: least(high(s) + 3, [75, 100, 120, 150, 200, 250, 300]) })) },
      { key: 'desk', name: 'Desk', view: () => ({ a: .2, b: .36, d: 2.6 }), finishes: TOPS },
      { key: 'shelf', name: 'Shelf', view: (s, r) => { const mm = inside(s.w / .34, 1.3 * (r.h + 60), Math.max(r.w + 90, 1.2 * s.w)); return from(s, mm, .42, inside(.75 * Math.atan2(r.h - high(s), s.d + 25), .1, .34), [0, 0, inside(.36 * r.h - .4 * s.h, 0, 90)]); }, finishes: [DARK, GREY, STEEL, RED],
        room: sizes({ w: 300, d: 200, h: 120 }, { w: 2400, d: 900, h: 900 }, s => ({ w: least(s.w + 40, [850, 1000, 1200, 1500, 1800]), d: least(s.d + 20, [300, 400, 500, 600, 800]), h: least(high(s) + 120, [330, 400, 450, 500, 600]) })) }];

    /* Shadows as a large window makes them: sharp where two things touch, softer the further apart they are. In place of the 17 fixed samples of the library, shadow.radius = how large the window is: first how far away is what stands in the light, then as wide a circle as that needs, turned differently at every point */
    const C = THREE.ShaderChunk, SOFT = `float turn = 6.2832 * fract( 52.98292 * fract( dot( gl_FragCoord.xy, vec2( .0671106, .0058372 ) ) ) ), near = 0., found = 0., lit = 0.;
      for ( int i = 0; i < 8; i ++ ) { float a = turn + 2.39996 * float( i ); vec2 o = sqrt( ( float( i ) + .5 ) / 8. ) * .022 * vec2( cos( a ), sin( a ) ); float q = unpackRGBAToDepth( texture2D( shadowMap, shadowCoord.xy + o ) ); if ( q < shadowCoord.z + min( 0., dot( slope, o ) ) - .0004 ) { near += q; found += 1.; } }
      if ( found > 0. ) { float r = clamp( ( shadowCoord.z - near / found ) * .07 * shadowRadius, .0011, .034 ); for ( int i = 0; i < 12; i ++ ) { float a = turn + 2.39996 * float( i ); vec2 o = sqrt( ( float( i ) + .5 ) / 12. ) * r * vec2( cos( a ), sin( a ) ); lit += texture2DCompare( shadowMap, shadowCoord.xy + o, shadowCoord.z + min( 0., dot( slope, o ) ) ); } shadow = lit / 12.; }`;
    const chunk = C.shadowmap_pars_fragment, from0 = chunk.indexOf('vec2 texelSize'), to0 = chunk.indexOf('#elif defined( SHADOWMAP_TYPE_PCF_SOFT )'), top0 = 'float shadow = 1.0;';
    if (from0 > 0 && to0 > from0 && chunk.includes(top0)) C.shadowmap_pars_fragment = (chunk.slice(0, from0) + SOFT + '\n' + chunk.slice(to0)).replace(top0, `${top0} vec3 px = dFdx( shadowCoord.xyz ), py = dFdy( shadowCoord.xyz ); float area = px.x * py.y - px.y * py.x; vec2 slope = abs( area ) < 1e-12 ? vec2( 0. ) : clamp( vec2( py.y * px.z - px.y * py.z, px.x * py.z - py.x * px.z ) / area, -2., 2. );`);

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
    const even = (cloud, grain) => once(`even ${cloud}`, () => paint(512, 512, 512, 512, (x, y) => { const g = 200 + cloud * (clouds(x / 64, y / 64, 61, 8, 5) - .5) + grain * (hash(x, y, 9) - .5); return [g, g, g]; }));          // steel without lines: only very soft clouds
    const screen = () => once('screen', () => paint(256, 144, 1024, 576, (x, y) => { const u = x / 256, v = y / 144, r = Math.hypot(u - .72, (v - 1.05) * .8), g = 16 + 74 * step(.95, .1, r) + 1.5 * hash(x, y, 2); return [g, g * .985, g]; }));
    /* Black that gets denser where f(u, v) does (0 to 1 across and up): the soft dark where surfaces meet, which the lamps of the picture don't make */
    const veil = (k, dark, f) => once(`veil ${k}`, () => { const c = document.createElement('canvas'), n = c.width = c.height = 128, g = c.getContext('2d'), im = g.createImageData(n, n); for (let y = 0, i = 3; y < n; y++) for (let x = 0; x < n; x++, i += 4) im.data[i] = 255 * dark * f((x + .5) / n, 1 - (y + .5) / n) + hash(x, y, 7) - .5; g.putImageData(im, 0, 0); return new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 }); });          // polygonOffset: lies on a surface without flickering
    const rim = (u, w) => step(w, 0, Math.min(u, 1 - u)), VEILS = { spot: [.7, (u, v) => step(1, .1, Math.hypot(u - .5, v - .5) * 2)], touch: [.95, (u, v) => step(1, .25, Math.hypot(u - .5, v - .5) * 2)], long: [.6, (u, v) => (1 - rim(u, .45)) * (1 - rim(v, .3))],
      tray: [.42, (u, v) => 1 - (1 - .55 * rim(u, .07)) * (1 - .75 * step(.25, 1, v)) * (1 - .4 * step(.08, 0, v))], back: [.42, (u, v) => 1 - (1 - .5 * rim(u, .07)) * (1 - .9 * step(.45, 1, v)) * (1 - .5 * step(.1, 0, v))] };          // the light comes from the front: darker towards the back, a narrow edge in the corners
    /* The wall: plaster in one soft mottled grey, out of focus: patches of light and dark, faint streaks downwards. Once around the whole room, so nothing repeats; its lowest part is plain, as the floor it grows out of */
    const plaster = () => once('plaster', () => { const w = 1024, h = 256; return paint(w, h, 2 * w, 2 * h, (i, j) => {
      const x = i / w, y = 1 - j / h, b = .7 * noise(x * 16, y * 5, 71, 16, 999), n = .4 * noise(x * 7 + b, y * 2.6 + b, 72, 7, 999) + .2 * noise(x * 17 + b, y * 5 - b, 73, 17, 999) + .13 * noise(x * 40 + b, y * 11 + b, 74, 40, 999) + .1 * noise(x * 96 + b, y * 22, 75, 96, 999) + .09 * noise(x * 190, y * 7, 76, 190, 999) + .08 * noise(x * 330, y * 70, 77, 330, 999), g = 178 + 190 * step(.02, .2, y) * (n - .5); return [g, g * .996, g * .984]; }); });
    const grain = () => once('grain', () => paint(256, 256, 256, 256, (x, y) => { const g = 236 + 34 * (hash(x, y, 81) - .5) + 30 * (noise(x / 2, y / 6.4, 82, 128, 40) - .5); return [g, g, g]; }));

    // ---------- materials
    const lin = h => new THREE.Color(h).convertSRGBToLinear(), std = (c, roughness, metalness, envMapIntensity, more) => new THREE.MeshStandardMaterial({ color: lin(c), roughness, metalness, envMapIntensity, ...more });
    const MATS = {
      plastic: () => std('#161618', .72, 0, .6, { flatShading: true }), foot: () => std('#161618', .72, 0, .6, { flatShading: true }), inserts: () => std('#8f0f19', .48, 0, .5, { flatShading: true }),
      glass: () => std('#c9c9cc', .3, 0, 1, { transparent: true, opacity: .16, depthWrite: false }),
      red: () => coat('#8d0b16', .45), black: () => coat('#3f4043', .3), shelf_steel: () => { const m = sheet('#a4a6a8', even(10, 8), 400, .42); m.envMapIntensity = .62; return m; }, powder_red: () => powder('#74080f'), powder_charcoal: () => powder('#4b4d50'), powder_blackened: () => powder('#323336'), own_coat: () => coat('#888888', .2), powder_own: () => powder('#888888'), own_top: () => new THREE.MeshPhysicalMaterial({ roughness: .55, reflectivity: .3, envMapIntensity: .5 }), wheel_own: () => std('#888888', .5, 0, .6),          // own_...: in any colour somebody picks
      steel: () => sheet('#b9bbbd', even(10, 8), 400, .34), blackened: () => sheet('#3a3b3e', even(40, 10), 700, .4), silver: () => std('#b4b6b9', .3, .95, 1.1), pull: () => std('#46474a', .34, .9, 1.1),
      dark: () => std('#3c3d40', .6, 0, 1), stand: () => std('#7d7f83', .55, .55, .55), hole: () => new THREE.MeshBasicMaterial({ color: 0x050505 }), nothing: () => new THREE.MeshBasicMaterial({ colorWrite: false, transparent: true }), liner: () => std('#434346', .9, 0, .5, { map: texture(even(10, 8), [300, 300]) }),
      slots: () => { const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 32; c.height = 64; g.fillStyle = '#060607'; g.beginPath(); g.arc(16, 22, 9, Math.PI, 0); g.arc(16, 42, 9, 0, Math.PI); g.fill(); const m = new THREE.MeshBasicMaterial({ map: texture(c, [1, 1]), transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 }); return m; },
      over: () => new THREE.MeshBasicMaterial({ color: lin('#d01824'), transparent: true, opacity: .3, depthWrite: false, toneMapped: false }), over_edge: () => new THREE.LineBasicMaterial({ color: lin('#ef3b46'), depthTest: false, toneMapped: false }),
      zinc: () => std('#8e9195', .36, .9, 1), wheel_red: () => std('#820c16', .45, 0, .6), wheel_black: () => std('#1c1c1e', .6, 0, .7),
      oak: () => board('oak'), ash: () => board('ash'),
      floor: () => new THREE.MeshBasicMaterial({ vertexColors: true, dithering: true, toneMapped: false, map: texture(even(16, 5), [2300, 2300]) }), wall: () => { const m = new THREE.MeshBasicMaterial({ vertexColors: true, dithering: true, toneMapped: false, map: texture(plaster(), [1, 1]), aoMap: texture(grain(), [1, 1], false) }); m.map.wrapT = THREE.MirroredRepeatWrapping; return m; },
      black_glass: () => new THREE.MeshStandardMaterial({ color: 0x020202, roughness: .12, emissive: 0xffffff, emissiveMap: texture(screen(), [600, 337.5]), emissiveIntensity: .42, envMapIntensity: .4 }),
    };
    const coat = (c, metal) => new THREE.MeshPhysicalMaterial({ color: lin(c), roughness: .38, metalness: metal, clearcoat: .15, clearcoatRoughness: .2, envMapIntensity: .8 });          // metallic paint on sheet metal
    const powder = c => new THREE.MeshPhysicalMaterial({ color: lin(c), roughness: .6, reflectivity: .2, envMapIntensity: .6 });          // powder paint, half matt: no white glare on a shelf
    const board = k => new THREE.MeshPhysicalMaterial({ reflectivity: .22, map: texture(wood(k), [800, 800]), bumpMap: texture(wood(k), [800, 800], false), bumpScale: .12, roughness: .62, envMapIntensity: .5 });          // oiled, not lacquered: no glare from behind
    const sheet = (c, look, mm, r) => new THREE.MeshStandardMaterial({ color: lin(c), map: texture(look, [mm, mm]), roughness: r, metalness: .95, envMapIntensity: .85 });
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
    function kit() {
      const G = new THREE.Group(), add = (g, m, more = {}) => { const o = new THREE.Mesh(g, typeof m === 'string' ? mat(m) : m); o.castShadow = more.cast !== false; o.receiveShadow = more.shadow !== false; if (more.front !== undefined) o.userData.front = more.front; if (more.seen) o.userData.seen = more.seen; G.add(o); return o; };
      const block = (x0, x1, y0, y1, z0, z1, m, more = {}) => add(wrap(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), more.grain), m, more);
      /* A plate with round corners (r) and edges (e): lying (z0 to z1) or, with up, standing with its thickness along y */
      const plate = (x0, x1, a0, a1, b0, b1, m, { r = 4, e = 1.5, up = false, ...more } = {}) => {
        const w = x1 - x0 - 2 * e, h = a1 - a0 - 2 * e, c = Math.max(.1, r - e), s = new THREE.Shape(), X = -w / 2, Y = -h / 2;
        s.moveTo(X + c, Y); s.lineTo(-X - c, Y); s.absarc(-X - c, Y + c, c, -Math.PI / 2, 0); s.lineTo(-X, -Y - c); s.absarc(-X - c, -Y - c, c, 0, Math.PI / 2); s.lineTo(X + c, -Y); s.absarc(X + c, -Y - c, c, Math.PI / 2, Math.PI); s.lineTo(X, Y + c); s.absarc(X + c, Y + c, c, Math.PI, 1.5 * Math.PI);
        const t = b1 - b0, g = new THREE.ExtrudeGeometry(s, { depth: t - 2 * e, bevelEnabled: true, bevelThickness: e, bevelSize: e, bevelSegments: 3, curveSegments: 8 }).translate(0, 0, -t / 2 + e); if (up) g.rotateX(Math.PI / 2);
        return add(wrap(g.translate((x0 + x1) / 2, up ? (b0 + b1) / 2 : (a0 + a1) / 2, up ? (a0 + a1) / 2 : (b0 + b1) / 2), more.grain), m, more);
      };
      /* A profile [[y, z], ...] pulled along x; a point with four numbers is a curve, its first two the corner it rounds */
      const bar = (l, x0, x1, y, z, m, more = {}) => { const s = new THREE.Shape(); l.forEach((p, i) => i ? p.length > 2 ? s.quadraticCurveTo(...p) : s.lineTo(...p) : s.moveTo(...p)); return add(wrap(new THREE.ExtrudeGeometry(s, { depth: x1 - x0, bevelEnabled: false, curveSegments: 7 }).applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0)).setPosition(x0, y, z))), m, more); };
      const rod = (r, long, at, turn, m, more = {}, n = 32) => { const g = new THREE.CylinderGeometry(r, r, long, n); if (turn === 'x') g.rotateZ(Math.PI / 2); if (turn === 'z') g.rotateX(Math.PI / 2); return add(g.translate(...at), m, more); };          // turn = the axis it lies along
      const veiled = (kind, w, h, at, up, more = {}) => { const g = new THREE.PlaneGeometry(w, h); if (up) g.rotateX(Math.PI / 2); const o = add(g.translate(...at), veil(kind, ...VEILS[kind]), { cast: false, shadow: false, ...more }); o.renderOrder = -2; return o; };
      const many = (g, m, spots, more) => { const p = (g.index ? g.toNonIndexed() : g).attributes, all = new THREE.BufferGeometry(), put = (n, f) => all.setAttribute(n, new THREE.Float32BufferAttribute(spots.flatMap(at => Array.from(p[n].array, (v, i) => f(v, at[i % 3]))), 3)); put('position', (v, q) => v + q); put('normal', v => v); return add(all, m, more); };          // the same piece at many places, as one
      const lamps = (...l) => { for (const [x, y, z, v, c] of l) { const q = new THREE.DirectionalLight(c ?? 0xffffff, v); q.position.set(x, y, z); G.add(q); } };          // besides the window of the picture: they only brighten, no shadows. Every surrounding has two, or the shaders are made again at each change
      /* The photo studio: a plain dark floor that curves up into a lighter wall all around, seen only from its inside, so there is a wall behind the furniture from every side and never an edge.
         [x0, x1, y0, y1] = what stands on the floor (height z); soft = how far its shadow runs out, dark = how dark it is, reach = the least radius: from far away its sides must not come into the picture */
      const studio = (z, [x0, x1, y0, y1], { soft = 160, dark = .5, reach = 0 } = {}) => {
        const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, R = Math.max(1900, .9 * Math.hypot(x1 - x0, y1 - y0) + 520, reach), k = R / 1900, c = 620 * k, r0 = R - c, N = 180, ground = [], wall = [], FLOOR = .4, e = (a, a0, a1) => step(a0 - soft, a0 + soft * .6, a) * step(a1 + soft, a1 - soft * .6, a);
        for (let i = 0; i <= 40; i++) ground.push([r0 * i / 40, 0]); for (let i = 1; i <= 12; i++) ground.push([r0 * 1.32 ** i, 0]); for (let i = 0; i <= 14; i++) { const q = i / 14 * Math.PI / 2; wall.push([r0 + c * Math.sin(q), c * (1 - Math.cos(q))]); } for (let i = 1, h = c; i <= 26; i++) wall.push([R, h += 60 * k * 1.1 ** i]);
        const below = (x, y) => FLOOR * (1 - .14 * step(.25, 1, Math.hypot(x, y) / r0)) * (1 - .5 * step(1.5, 4, Math.hypot(x, y) / r0)) * (1 - dark * e(x + cx, x0, x1) * e(y + cy, y0, y1));
        const behind = (q, h) => mix(FLOOR * .86 * 1.165, .55 + .05 * Math.cos(q - 1.2), step(0, .8 * c, h)) * (1 - .52 * step(.45, 1.6, h / R));          // light from the front: brightest low and a little to the right
        for (const [l, m, tone] of [[ground, 'floor', (x, y) => below(x, y)], [wall, 'wall', (x, y, h) => behind(Math.atan2(y, x), h)]]) {
          const p = [], col = [], uv = [], fine = [], f = []; let long = 0; l.forEach(([r, h], i) => { if (i) long += Math.hypot(r - l[i - 1][0], h - l[i - 1][1]); for (let j = 0; j <= N; j++) { const q = j / N * 2 * Math.PI, x = r * Math.cos(q), y = r * Math.sin(q), g = tone(x, y, h) ** 2.2; p.push(cx + x, cy + y, z + h); col.push(g, g, g); if (m === 'wall') { uv.push(j / N, long / (3800 * k)); fine.push(j / N * 20, long / 600 / k); } else uv.push(x, y); if (i && j) { const a = (i - 1) * (N + 1) + j - 1, b = i * (N + 1) + j - 1; f.push(a, b, b + 1, a, b + 1, a + 1); } } });
          const g = new THREE.BufferGeometry(), set = (n, a, s) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, s)); set('position', p, 3); set('color', col, 3); set('uv', uv, 2); if (fine.length) set('uv2', fine, 2); g.setIndex(f); add(g, m, { cast: false, shadow: false });
        }
      };
      /* What does not fit into the space is not drawn through the metal: cut off there (CUT), and its outline goes on in clear red. x0 to x, y, z = where the space ends */
      const rest = (s, x0, x, y, z) => { const w = s.w / 2, d = s.d / 2, h = s.floor + high(s), put = (...b) => { if (b[1] - b[0] < 1 || b[3] - b[2] < 1 || b[5] - b[4] < 1) return; const o = block(...b, 'over', { cast: false, shadow: false }); o.renderOrder = 4; const l = new THREE.LineSegments(new THREE.EdgesGeometry(o.geometry), mat('over_edge')); l.renderOrder = 5; G.add(l); }; put(x, w, -d, d, s.floor, h); put(-w, x0, -d, d, s.floor, h); const a = Math.max(-w, x0), b = Math.min(w, x); put(a, b, y, d, s.floor, h); put(a, b, -d, Math.min(d, y), z, h); };
      return { G, add, block, plate, bar, rod, many, veiled, lamps, studio, rest };
    }
    /* The pull along the top edge of a drawer: aluminium, with a lip to reach behind */
    const PULL = [[0, 0], [-15, 0], [-23, 0, -23, -8], [-23, -15], [-20, -15], [-20, -9], [-20, -4, -14, -4], [-3, -4], [-3, -26], [0, -26]];
    function front({ plate, bar }, x0, x1, y, z0, z1, body, more) {    // of a drawer; y = its face
      plate(x0, x1, z0, z1 - 1, y, y + 20, body, { r: 3, e: 2, up: true, ...more }); bar(PULL, x0, x1, y, z1, body === 'steel' ? 'pull' : 'silver', more);
    }
    function caster({ add, block, rod, veiled }, x, y, low, floor, tyre, out, more) {          // rolls along x; low = underside of the cabinet, out = the wheel stands this much beside its pivot
      const r = 78, z = floor + r, X = x + out;
      const ring = (l, m) => add(new THREE.LatheGeometry([...l.map(([a, b]) => new THREE.Vector2(a, -b)), ...l.slice().reverse().map(([a, b]) => new THREE.Vector2(a, b))], 56).translate(X, y, z), m, more);
      ring([[57, 23], [70, 24], [75, 22.5], [77.4, 18], [78, 12]], tyre); ring([[.1, 27], [17, 27], [19, 25], [20, 13], [24, 11], [46, 11], [50, 13], [52, 23], [57, 23.5], [58, 20]], 'silver');
      block(x - 52, x + 52, y - 45, y + 45, low - 6, low, 'zinc', more); rod(36, 14, [x, y, low - 13], 'z', 'silver', more);
      block(Math.min(x - 36, X - 30), Math.max(x + 36, X + 30), y - 36, y + 36, low - 25, low - 19, 'zinc', more);
      for (const s of [-1, 1]) {
        const g = new THREE.Shape(), a = x - X, top = low - 20 - z; g.moveTo(a - 36, top); g.lineTo(-17, 4); g.absarc(0, 0, 17.5, Math.PI, 2 * Math.PI); g.lineTo(a + 36, top);
        add(new THREE.ExtrudeGeometry(g, { depth: 5, bevelEnabled: true, bevelSize: .8, bevelThickness: .8, bevelSegments: 2 }).rotateX(Math.PI / 2).translate(X, y + s * 33.5 + 2.5, z), 'zinc', more); rod(11, 7, [X, y + s * 40, z], 'y', 'silver', more, 6);
      }
      veiled('spot', 300, 190, [X, y, floor + .5], false, more); veiled('touch', 120, 58, [X, y, floor + .9], false, more);
    }
    /* A heavy roll cabinet. x0 to x1 = its width, y0 to y1 = front to back, top = the underside of its worktop, slot = [bottom, top] of the drawer that stands open. From behind it is only seen where one looks over it into the drawer */
    function cabinet(k, x0, x1, y0, y1, top, slot, body, lid, tyre) {
      const { add, block, plate, rod } = k, more = { seen: p => p.y < y0 || Math.min(p.z / p.y * y0, p.z / p.y * y1) > top + 90 }, P = 28, foot = 192, low = Math.min(top - 770, slot[0] - 330), floor = low - foot, a = x0 + P, b = x1 - P;
      plate(x0 - 9, x1 + 9, y0 - 14, y1 + 4, top, top + 38, lid, { r: 7, e: 3, ...more });
      for (const [q, r] of [[x0, a], [b, x1]]) plate(q, r, y0, y1, low, top - .2, body, { r: 7, e: 1.5, ...more });
      block(a - 2, b + 2, y1 - 20, y1 - 2, low + 2, top - .3, body, more); plate(a - 6, b + 6, slot[1], top - .2, y0 + .4, y0 + 24, body, { r: 1, e: .8, up: true, ...more }); plate(a - 6, b + 6, low, low + 34, y0 + .4, y0 + 24, body, { r: 1, e: .8, up: true, ...more }); block(a - 2, b + 2, y0 + 20, y1 - 10, low + 1, low + 8, body, more);
      block(a, b, y0 + 6, y1 - 20, low + 30, slot[0] - 5, 'hole', { ...more, cast: false }); block(a, b, y0 + Math.min(240, .6 * (y1 - y0)), y1 - 21, slot[0] - 4, slot[1] + 20, 'hole', { ...more, cast: false });          // dark behind the gaps, and in the place of the open drawer
      rod(12, 6, [(x0 + x1) / 2, y0 - 1, (slot[1] + top) / 2], 'y', 'silver', more); block((x0 + x1) / 2 - 1.2, (x0 + x1) / 2 + 1.2, y0 - 4.3, y0 - 3, (slot[1] + top) / 2 - 6, (slot[1] + top) / 2 + 6, 'hole', more);          // the lock
      const rest = slot[0] - 4 - (low + 37), stack = (u, v, n) => { const l = Array.from({ length: n }, (_, i) => 1 + .42 * i), sum = l.reduce((p, q) => p + q, 0); let z = slot[0] - 4; for (const q of l) { const h = rest * q / sum; front(k, u, v, y0, z - h + 4, z, body, more); z -= h; } };          // the drawers below, each one higher than the one above it
      if (b - a > 900) { const m = a + .4 * (b - a); stack(a + 3, m - 13, Math.max(2, Math.round(rest / 170))); stack(m + 13, b - 3, Math.max(2, Math.round(rest / 118))); plate(m - 10, m + 10, low + 30, slot[0] - 4, y0 + .4, y0 + 20, body, { r: 1, e: .8, up: true, ...more }); } else stack(a + 3, b - 3, Math.max(2, Math.round(rest / 135)));
      const c = new THREE.CurvePath(), V = (y, x) => new THREE.Vector3(x1 + x, y, top - 95), h0 = y0 + 70, h1 = Math.min(y1 - 60, y0 + 620), q = 42, o = 62;          // the handle to push it by
      for (const l of [[V(h0, 0), V(h0, o - q)], [V(h0, o - q), V(h0, o), V(h0 + q, o)], [V(h0 + q, o), V(h1 - q, o)], [V(h1 - q, o), V(h1, o), V(h1, o - q)], [V(h1, o - q), V(h1, 0)]]) c.add(l.length > 2 ? new THREE.QuadraticBezierCurve3(...l) : new THREE.LineCurve3(...l));
      add(new THREE.TubeGeometry(c, 72, 14, 18), 'silver', more); for (const y of [h0, h1]) rod(27, 6, [x1 + 3, y, top - 95], 'x', 'pull', more);
      const xs = x1 - x0 > 1150 ? [x0 + 100, (x0 + x1) / 2, x1 - 100] : [x0 + 92, x1 - 92]; for (const x of xs) for (const y of [y0 + 72, y1 - 72]) caster(k, x, y, low, floor, tyre, x < (x0 + x1) / 2 ? -34 : 34, more);
      return floor;
    }

    const painted = body => body === 'blackened' ? 'black' : body;     // large sides of bare black steel would only mirror the dark
    const wide = s => 3.7 * Math.hypot(s.w, s.d, s.h);                 // the wall behind a large organizer, seen from far away
    const ROOMS = {
      drawer(k, look, size, lid, room, wheels) {
        const body = painted(look), { block, plate, rod, veiled } = k, x0 = -size.w / 2 - AIR, x1 = x0 + room.w, y0 = -size.d / 2 - AIR, y1 = y0 + room.d, z = size.floor, z1 = z + room.h, side = z1 - inside(.09 * room.h, 4, 14), T = 1.5, box = ['oak', 'ash'].includes(body) ? 'black' : body, F = y1 + 12, a = x0 - 19, b = x1 + 19;
        block(x0 - T, x1 + T, y0, y1 + T, z - 5, z - 2.5, box); block(x0, x1, y0, y1, z - 2.5, z - .5, 'liner', { cast: false }); veiled('tray', room.w, room.d, [(x0 + x1) / 2, (y0 + y1) / 2, z - .1]);
        for (const [q, r] of [[x0 - T, x0], [x1, x1 + T]]) { block(q, r, y0, y1 + T, z - 5, side, box); rod(3, room.d, [(q + r) / 2, (y0 + y1) / 2, side], 'y', box); } block(x0, x1, y1, y1 + T, z - 5, side, box); rod(3, room.w, [(x0 + x1) / 2, y1 + T / 2, side], 'x', box);
        front(k, a, b, y0 - 20, z - 10, z1, body, {});
        const rect = (q, a0, a1, b0, b1) => { q.moveTo(a0, b0); q.lineTo(a1, b0); q.lineTo(a1, b1); q.lineTo(a0, b1); q.closePath(); return q; }, far = 70 + Math.max(0, size.w - room.w, size.d - room.d), around = rect(new THREE.Shape(), x0 - 70, x1 + far, y0 - 70, y1 + far); around.holes.push(rect(new THREE.Path(), x0, x1, y0, y1));
        k.add(new THREE.ShapeGeometry(around).translate(0, 0, z + .3), 'nothing', { cast: false, shadow: false }).renderOrder = -1;          // not seen itself: it keeps the dark edge under the organizer (touch) inside the drawer
        const s0 = z + Math.max(4, room.h * .3 - 22), s1 = s0 + Math.min(45, room.h * .7); for (const s of [-1, 1]) { const at = (p, q, u, v, m, o, more) => block(...(s < 0 ? [x0 - T - q, x0 - T - p] : [x1 + T + p, x1 + T + q]), u, v, s0 + o, s1 - o, m, more); at(.3, 4, y0 + 6, y1 - 30, 'silver', 6); at(4, 8, y0 + .45 * room.d, F + 10, 'pull', 3); at(8, 13, F - 6, F + 120, 'silver', 0, { front: F }); }          // ball bearing slides, pulled out all the way
        const Y = F + room.d + 70, top = z1 + 4 + 44, floor = cabinet(k, a - 31, b + 31, F, Y, top, [z - 13, z1 + 4], body, lid, mat(`wheel_${wheels}`));
        k.rest(size, -1e9, x1, y1, 1e9); k.lamps([350, -700, 700, .3], [-300, 700, 600, .2]);
        k.G.userData.big = Math.max(1, Math.max(b, -a, -y0) / 620); k.studio(floor, [a - 31, b + 31, F, Y], { soft: 190, dark: .5, reach: Math.max(Math.hypot((b - a) / 2 + 40, (F + Y) / 2 - y0) + 900, wide(size)) });
        return [[-1, 0, 0, x1], [0, -1, 0, y1]];
      },
      desk(k, top, size) {
        const { w, d, floor } = size;
        const X = Math.max(860, w / 2 + 560), z = floor - .15, back = Math.max(250, d / 2 + 160), front = -Math.max(330, d / 2 + 130), low = z - 730, cx = -(w / 2 + 195), y = back - 95; k.plate(-X - 160, X - 160, front, back, z - 28, z, top, { r: 10, e: 3 });
        for (const s of [-1, 1]) { const x = -160 + s * (X - 120); k.block(x - 30, x + 30, front + 60, back - 60, low, z - 28, 'dark'); k.veiled('long', 280, back - front + 240, [x, (front + back) / 2, low + .8]); }
        const more = { front: y }, lift = 118, sw = 624, sh = 363; k.plate(cx - 100, cx + 100, y - 95, y + 75, z, z + 6, 'stand', { r: 8, e: 1.5, ...more }); k.plate(cx - 60, cx + 60, z + 2, z + lift + 150, y + 22, y + 29, 'stand', { r: 3, e: 1.5, up: true, ...more });
        k.plate(cx - sw / 2, cx + sw / 2, z + lift, z + lift + sh, y, y + 18, 'silver', { r: 13, e: 2.5, up: true, ...more });
        const g = new THREE.PlaneGeometry(sw - 9, sh - 9), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 600, u.getY(i) * 337.5); k.add(g.rotateX(Math.PI / 2).translate(cx, y - .4, z + lift + sh / 2), 'black_glass', { cast: false, ...more });
        k.lamps([500, -700, 500, .14], [-300, 700, 600, .1]); k.studio(low, [-X - 160, X - 160, front, back], { soft: 420, dark: .3, reach: wide(size) });
      },
      /* A steel bookcase: four folded uprights with a row of slots, shelves with folded edges bolted between them, sheets as sides and back, feet to level it */
      shelf(k, look, size, lid, room) {
        const body = look === 'steel' ? 'shelf_steel' : `powder_${look}`, { block, plate, bar, rod, many, veiled } = k, S = 34, T = room.w > 1150 ? 38 : 30, X = room.w / 2, gap = Math.min(25, room.d - size.d - 2), y0 = -size.d / 2 - gap, y1 = y0 + room.d, z = size.floor - .6, step1 = room.h + T, n = inside(Math.round(1750 / step1), 2, 6), m = inside(Math.round(900 / step1), 1, n - 1), low = z - T - m * step1 - 60, high = low + 60 + n * step1 + T, floor = low - 26, tall = high - low;
        const aside = s => p => !(s * p.x > X && p.y * X / (s * p.x) > y0 - 40), above = h => p => !(p.z > h && p.y * h / p.z > y0 - 40);
        const slots = (x, y, turn, more) => { const g = new THREE.PlaneGeometry(12.5, tall - 70), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setY(i, u.getY(i) * Math.round((tall - 70) / 25)); k.add(g.rotateX(Math.PI / 2).rotateZ(turn).translate(x, y, (low + 60 + high) / 2), 'slots', { cast: false, shadow: false, ...more }); };
        for (const s of [-1, 1]) {
          const x = q => s < 0 ? [-X - q, -X] : [X, X + q];
          for (const [u, v, f] of [[y0 - 5, y0 + 27, y0 - 5], [y1 - 32, y1 + 2, null]]) { plate(...x(S), u, v, low, high - .3, body, { r: 4, e: 1, cast: false }); if (f !== null) slots(s * (X + S / 2), f - .1, 0); slots(s * (X - .1), (u + v) / 2, Math.PI / 2); slots(s * (X + S + .1), (u + v) / 2, Math.PI / 2); rod(5, 26, [s * (X + S / 2), (u + v) / 2, low - 13], 'z', 'zinc'); rod(17, 7, [s * (X + S / 2), (u + v) / 2, floor + 3.5], 'z', 'dark'); veiled('touch', 90, 90, [s * (X + S / 2), (u + v) / 2, floor + .8]); }
          const [q, r] = x(2); block(q, r, y0 + 26, y1 - 31, low, high - .3, body, { cast: false }).userData.seen = aside(s);
        }
        for (const [q, r] of [[low, z - T], [z - T, high - 2]]) block(-X, X, y1, y1 + 2, q, r, body, { front: y1, shadow: r > z });          // below the organizer no shadows: they would fall through the shelf
        const mids = room.w < 1200 || room.d - size.d < 45 ? [] : Array.from({ length: Math.round(room.w / 650) - 1 }, (_, i, c = Math.round(room.w / 650)) => -X + (i + 1) * room.w / c); for (const x of mids) { plate(x - 22, x + 22, y1 - 13, y1, low, high - T, body, { r: 3, e: 1, cast: false, front: y1 }); slots(x, y1 - 13.1, 0, { front: y1 }); rod(17, 26, [x, y0 + 30, low - 13], 'z', 'dark'); }          // a wide one is held at its back too: in front nothing may stand in the space
        plate(-X, X, low, low + 58, y0 + 2, y0 + 5, body, { r: .8, e: .6, up: true });
        /* a shelf: a sheet whose front edge is folded down and back */
        const EDGE = [[0, -3], [0, 0, 3, 0], [room.d - 1, 0], [room.d - 1, -2], [3, -2], [2, -2, 2, -4], [2, -T + 2], [16, -T + 2], [16, -T], [3, -T], [0, -T, 0, -T + 3]];
        for (let i = 0; i <= n; i++) {
          const h = low + 60 + T + i * step1, seen = i > m ? above(h - T) : undefined, more = { cast: i === m, shadow: i >= m }, o = bar(EDGE, i < n ? -X + .4 : -X - S, i < n ? X - .4 : X + S, i < n ? y0 : y0 - 6, i < n ? h : high, body, more); o.userData.seen = seen;
          for (const s of [-1, 1]) block(...(s < 0 ? [-X + .3, -X + 1.8] : [X - 1.8, X - .3]), y0 + 3, y1 - 2, h - T + (i === n), h - 1.5, body, more).userData.seen = seen;          // its folded ends
          if (i < n) { veiled('tray', room.w, room.d, [0, (y0 + y1) / 2, h + .45]).userData.seen = seen; veiled('back', room.w, room.h, [0, y1 - .5, h + room.h / 2], true, { front: y1 }); }
        }
        const bolt = new THREE.CylinderGeometry(5, 5.4, 4, 6).rotateX(Math.PI / 2), all = Array.from({ length: n + 1 }, (_, i) => low + 60 + T / 2 + i * step1); many(bolt, 'zinc', all.flatMap(h => [-1, 1].map(s => [s * (X + S / 2), y0 - 6.8, h])));
        k.rest(size, -X, X, 1e9, z + room.h); k.lamps([900, -700, 260, .75], [-420, 500, 500, .2]);
        k.G.userData.big = Math.max(1, Math.hypot(X, room.h) / 620); k.studio(floor, [-X - S, X + S, y0 - 6, y1], { soft: 150, dark: .55, reach: wide(size) }); return [[-1, 0, 0, X], [1, 0, 0, X], [0, 0, -1, z + room.h]];
      },
    };
    const SHINE = { drawer: 1, desk: .7, shelf: 1.7 };                // what the plastic mirrors: black in a black cabinet needs more of it to show its shape
    const OWN = /^#[0-9a-f]{6}$/i, any = (v, k, as = k) => OWN.test(v) ? (mat(k).color.copy(lin(v).multiplyScalar(k === 'powder_own' ? .55 : .75)), as) : v;          // a colour of one's own instead of a key of the list; a little deeper, as with the plastic
    function build(key, finish, size, lid, room, wheels) {
      finish = key === 'shelf' ? any(finish, 'powder_own', 'own') : any(finish, key === 'desk' ? 'own_top' : 'own_coat'); lid = any(lid, 'own_top'); wheels = any(wheels, 'wheel_own', 'own');
      const k = kit(), q = LIST.find(s => s.key === key), cut = ROOMS[key](k, finish ?? q.finishes[0][0], size, lid ?? q.top?.(finish), { ...q.room?.usual(size), ...room }, wheels ?? q.wheels?.[0][0]), far = { x: size.w / 2, y: size.d / 2, z: size.floor + high(size) };
      const CUT = (cut ?? []).filter(([x, y, z, at]) => at < (x ? far.x : y ? far.y : far.z)).map(([x, y, z, at]) => new THREE.Plane(new THREE.Vector3(x, y, z), at)); for (const p of ['plastic', 'foot', 'inserts', 'glass']) { mat(p).clippingPlanes = CUT.length ? CUT : null; mat(p).clipShadows = !!CUT.length; if (p !== 'glass') mat(p).envMapIntensity = SHINE[key] * (p === 'inserts' ? .5 : 1); }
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
      renderer.localClippingEnabled = true; for (const k of ['steel', 'blackened', 'shelf_steel', 'silver', 'red', 'black', 'own_coat', 'pull', 'zinc']) { mat(k).envMap = m; mat(k).needsUpdate = true; } return t;
    }
    return { list: LIST, build, touch, env, mat, paint: tint };
  };
})(typeof module === 'object' ? module.exports : window);
