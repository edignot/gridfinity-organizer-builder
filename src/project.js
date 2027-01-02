/* Puts a Bambu Studio project (.3mf = zip of XML) together from calculated pieces: used by the page and by the checks (node).
   list = pieces {key, name, fil, mesh}; plates = [{name, items: [[key, x, y, 1 = turned by 90 degrees], ...]}], x and y from the centre of the plate; P = the printer (design.js -> who). For a printer of another brand: models(), one file per plate that every slicer opens. */
(function (root) {
  const T = new Uint32Array(256).map((_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
  const crc32 = b => { let c = ~0; for (const x of b) c = T[(c ^ x) & 255] ^ (c >>> 8); return ~c >>> 0; };
  const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

  function zip(files) {
    const parts = [], dir = []; let at = 0;
    const put = b => { parts.push(b); at += b.length; };
    for (const [name, f] of files) {
      const n = new TextEncoder().encode(name), e = f instanceof Uint8Array ? { data: f, size: f.length, crc: crc32(f), how: 0 } : { ...f, how: 8 };
      const head = [20, 0, e.how, 0, 0x5D9C, e.crc & 65535, e.crc >>> 16, e.data.length & 65535, e.data.length >>> 16, e.size & 65535, e.size >>> 16, n.length, 0];
      dir.push([n, [0x4B50, 0x0201, 20, ...head, 0, 0, 0, 0, 0, at & 65535, at >>> 16]]);
      put(new Uint8Array(new Uint16Array([0x4B50, 0x0403, ...head]).buffer)); put(n); put(e.data);
    }
    const from = at;
    for (const [n, h] of dir) { put(new Uint8Array(new Uint16Array(h).buffer)); put(n); }
    const len = at - from;
    put(new Uint8Array(new Uint16Array([0x4B50, 0x0605, 0, 0, dir.length, dir.length, len & 65535, len >>> 16, from & 65535, from >>> 16, 0]).buffer));
    const out = new Uint8Array(at); let p = 0;
    for (const b of parts) { out.set(b, p); p += b.length; }
    return out;
  }

  const text = s => new TextEncoder().encode(s), num = v => String(+v.toFixed(4)).replace(/^-0$/, '0');
  async function pressed(b) {                                        // smaller by about ten times; made by the browser itself; without the 2 + 4 bytes around it, which a zip doesn't have
    const s = new Blob([b]).stream().pipeThrough(new CompressionStream('deflate'));
    return { data: new Uint8Array(await new Response(s).arrayBuffer()).subarray(2, -4), size: b.length, crc: crc32(b) };
  }
  /* One mesh as Bambu Studio keeps it: centred, in a file of its own */
  function meshFile({ v, f }, id) {
    const a = [], b = [];
    for (let i = 0; i < v.length; i += 3) a.push(`<vertex x="${num(v[i])}" y="${num(v[i + 1])}" z="${num(v[i + 2])}"/>`);
    for (let i = 0; i < f.length; i += 3) b.push(`<triangle v1="${f[i]}" v2="${f[i + 1]}" v3="${f[i + 2]}"/>`);
    return `<?xml version="1.0" encoding="UTF-8"?>\n<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02" xmlns:BambuStudio="http://schemas.bambulab.com/package/2021" xmlns:p="http://schemas.microsoft.com/3dmanufacturing/production/2015/06" requiredextensions="p">\n <metadata name="BambuStudio:3mfVersion">1</metadata>\n <resources>\n`
      + `  <object id="${id}" type="model">\n   <mesh>\n    <vertices>\n${a.join('\n')}\n    </vertices>\n    <triangles>\n${b.join('\n')}\n    </triangles>\n   </mesh>\n  </object>\n </resources>\n</model>\n`;
  }


  /* PETG of any brand, or an own filament made from it: the only one whose melt limit "fastest" raises. The others keep what their maker or Bambu says */
  const plain = (D, f) => (f.k === 'own' ? D.kinds[f.kind][1] : f.k) === 'petg';

  /* The project settings: a printer with its nozzle, and two or three filaments, each with its own column in every filament setting. The same as Bambu Studio writes them. */
  function settings(D, d, P) {
    const { base, sets } = D.sets, s = sets[P.at], cfg = { ...base, ...s.cfg }, one = (v, k) => v.map(() => String(k)); for (const k of s.without) delete cfg[k];
    const all = d.fil.filter((_, i) => P.slot.indexOf(P.slot[i]) === i), n = all.length, cols = all.map(f => {
      const q = s.fil[f.k === 'own' ? D.kinds[f.kind][1] : f.k], c = { ...q.cols }, diff = new Set(q.diff.split(';').filter(Boolean));
      if (f.k === 'own') { const set = (k, v) => { if (!c[k] || String(c[k][0]) === String(v)) return; c[k] = one(c[k], v); diff.add(k); }; for (const e of ['', '_initial_layer']) { set(`nozzle_temperature${e}`, f.nozzle); for (const b of ['textured', 'hot', 'eng']) set(`${b}_plate_temp${e}`, f.bed); }
        set('nozzle_temperature_range_low', Math.min(f.nozzle, c.nozzle_temperature_range_low[0])); set('nozzle_temperature_range_high', Math.max(f.nozzle, c.nozzle_temperature_range_high[0])); }
      const melt = s.melt[d.speed], most = 'filament_max_volumetric_speed'; if (melt && plain(D, f) && c[most].some(v => +v < melt)) { c[most] = c[most].map(v => String(Math.max(+v, melt))); diff.add(most); }          // "fastest": plain PETG is melted faster than Bambu's preset allows
      return { c, diff: [...diff].sort().join(';'), group: q.group };
    });
    for (const k of Object.keys(cols[0].c)) cfg[k] = cols.flatMap(q => q.c[k]);
    const quick = s.speed[d.speed] ?? {}, changed = [...new Set([...s.diff[0].split(';').filter(Boolean), ...Object.keys(quick)])].sort().join(';'); for (const [k, v] of Object.entries(quick)) cfg[k] = one(cfg[k], v);
    const colours = all.map(f => f.c.toUpperCase()), heads = cfg.nozzle_diameter.length;
    if (heads > 1 || cfg.extruder_max_nozzle_count?.[0] > 1) Object.assign(cfg, { extruder_nozzle_stats: Array(heads).fill('Standard#1'), flush_multiplier: Array(heads).fill('1'), flush_multiplier_fast: Array(heads).fill(cfg.flush_multiplier_fast?.[0] ?? '1') });          // more than one nozzle: which ones are in the printer; Bambu Studio doesn't slice without
    return Object.assign(cfg, { filament_self_index: cols.flatMap((q, i) => one(q.c.filament_self_index, i + 1)), filament_colour: colours, filament_map: Array(n).fill('1'), flush_volumes_matrix: Array(heads).fill(P.flush.flat().map(String)).flat(), flush_volumes_vector: Array(2 * n).fill('140'),
      different_settings_to_system: [changed, ...cols.map(q => q.diff), s.diff[1]], inherits_group: [s.group[0], ...cols.map(q => q.group), s.group[1]] });
  }

  /* The place of a piece in 3mf: turned by 90 degrees around its middle or not, then moved */
  const TURN = r => r ? '0 1 0 -1 0 0 0 0 1' : '1 0 0 0 1 0 0 0 1';
  /* What a box needs of its own in the slicer: another infill or number of bottom layers than usual */
  const special = (D, q) => { const h = q.kind === 'box' && q.args?.[3], g = D.geom.box; return { ...(h && h.infill !== g.infill && { sparse_infill_density: `${h.infill}%` }), ...(h && (h.layers ?? g.layers_closed) !== g.layers_closed && { bottom_shell_layers: h.layers }) }; };
  /* The heights [from, to] in which a box gets no infill: where its inner walls cross there is room for a dot only, and the nozzle would jump to each of them on every layer; dots = {nozzle: {wall: only for walls up to, from, below: up to so far below the top, lip: the same with a stacking rim}} */
  /* Is a wall between two spaces stepped: do both of its sides run on past the other space, along the outside of the box? Such a wall is thicker than its lines can fill (shapes.js -> outwards), infill ties its two skins together */
  const stepped = (cells, rooms) => {
    const on = (l, x, y) => l.some(c => c[0] === x && c[1] === y), past = (room, [x, y], [dx, dy]) => [1, -1].some(s => { for (let n = 0; ; n += s) { const a = x + n * Math.abs(dy), b = y + n * Math.abs(dx); if (!on(room, a, b) || on(room, a + dx, b + dy)) return false; if (!on(cells, a + dx, b + dy)) return true; } });
    return rooms.some(r => r.some(c => [[1, 0], [0, 1]].some(d => { const b = [c[0] + d[0], c[1] + d[1]], o = rooms.find(q => q !== r && on(q, ...b)); return o && past(r, c, d) && past(o, b, [-d[0], -d[1]]); })));
  };
  const dots = (D, q, nozzle) => { const s = D.dots[nozzle], [cells, units, rooms, how] = q.args ?? []; if (q.kind !== 'box' || !s || rooms.length < 2 || (how?.wall ?? D.geom.box.wall) > s.wall || stepped(cells, rooms)) return null; const to = units * D.geom.gridfinity.unit - (how?.lip ? s.lip : s.below); return to - s.from >= 2 ? [s.from, to] : null; };

  const MOST = 36;                                                   // plates in one project, more Bambu Studio doesn't take
  /* One project, or a folder (zip) with several when there are more plates than one takes. name = the file's, for the names inside the folder */
  async function project(D, d, printer, plates, list, name = 'organizer.zip') {
    if (plates.length <= MOST) return one(D, d, printer, plates, list); const n = Math.ceil(plates.length / MOST), files = [];
    for (let i = 0; i < n; i++) files.push([`${name.replace(/\.zip$/, '')}_${i + 1}-of-${n}.3mf`, await one(D, d, printer, plates.slice(i * MOST, (i + 1) * MOST), list)]);
    return zip(files.map(([k, data]) => [k, data]));
  }
  async function one(D, d, printer, plates, list) {
    const used = [...new Set(plates.flatMap(p => p.items.map(i => i[0])))], P = {}, [wide, deep] = printer.bed;
    for (const [i, k] of used.entries()) { const q = list.find(x => x.key === k), id = 2 * i + 1; P[k] = { id, name: q.name, fil: q.fil, own: { ...(D.own[q.kind] || D.own[q.fil]), ...special(D, q) }, faces: q.mesh.f.length / 3, z: num(q.mesh.size[2] / 2), ...await pressed(text(meshFile(q.mesh, id))) }; }
    const cols = Math.ceil(Math.sqrt(plates.length)), count = {}, at = (p, i, size) => p.tower ? (size / 2 + p.tower.from[i]).toFixed(3) : '15';
    let items = '', sheets = '', mark = 100;
    plates.forEach((p, k) => {
      let own = '';
      for (const [key, x, y, r] of p.items) {
        const q = P[key], n = count[key] = (count[key] ?? -1) + 1;
        items += `  <item objectid="${q.id + 1}" transform="${TURN(r)} ${(wide / 2 + x + (k % cols) * wide * 1.2).toFixed(4)} ${(deep / 2 + y - Math.floor(k / cols) * deep * 1.2).toFixed(4)} ${q.z}" printable="1"/>\n`;
        own += `    <model_instance>\n      <metadata key="object_id" value="${q.id + 1}"/>\n      <metadata key="instance_id" value="${n}"/>\n      <metadata key="identify_id" value="${mark++}"/>\n    </model_instance>\n`;
      }
      sheets += `  <plate>\n    <metadata key="plater_id" value="${k + 1}"/>\n    <metadata key="plater_name" value="${esc(p.name)}"/>\n    <metadata key="locked" value="false"/>\n${own}  </plate>\n`;
    });
    const objects = used.map(k => { const q = P[k]; return `  <object id="${q.id + 1}" type="model">\n   <components>\n    <component p:path="/3D/Objects/object_${q.id}.model" objectid="${q.id}" transform="1 0 0 0 1 0 0 0 1 0 0 0"/>\n   </components>\n  </object>\n`; }).join('');
    const about = used.map(k => { const q = P[k]; return `  <object id="${q.id + 1}">\n    <metadata key="name" value="${esc(q.name)}"/>\n    <metadata key="extruder" value="${printer.slot[q.fil - 1]}"/>\n`
      + Object.entries(q.own).map(([a, b]) => `    <metadata key="${a}" value="${b}"/>\n`).join('')
      + `    <part id="${q.id}" subtype="normal_part">\n      <metadata key="name" value="${esc(q.name)}"/>\n      <metadata key="matrix" value="1 0 0 0 0 1 0 0 0 0 1 0 0 0 0 1"/>\n      <mesh_stat face_count="${q.faces}" edges_fixed="0" degenerate_facets="0" facets_removed="0" facets_reversed="0" backwards_edges="0"/>\n    </part>\n  </object>\n`; }).join('');
    const ranges = used.map((k, i) => { const r = dots(D, list.find(x => x.key === k), printer.nozzle); return r ? ` <object id="${i + 1}">\n  <range min_z="${r[0].toFixed(2)}" max_z="${r[1].toFixed(2)}">\n   <option opt_key="extruder">0</option>\n   <option opt_key="layer_height">0.2</option>\n   <option opt_key="sparse_infill_density">0%</option>\n  </range>\n </object>\n` : ''; }).join('');
    const xml = '<?xml version="1.0" encoding="UTF-8"?>\n', rel = 'http://schemas.openxmlformats.org/package/2006/relationships', model = 'http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel';
    return zip([
      ['[Content_Types].xml', text(xml + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">\n <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>\n <Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/>\n</Types>')],
      ['_rels/.rels', text(xml + `<Relationships xmlns="${rel}">\n <Relationship Target="/3D/3dmodel.model" Id="rel-1" Type="${model}"/>\n</Relationships>`)],
      ['3D/3dmodel.model', text(xml + `<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02" xmlns:BambuStudio="http://schemas.bambulab.com/package/2021" xmlns:p="http://schemas.microsoft.com/3dmanufacturing/production/2015/06" requiredextensions="p">\n <metadata name="Application">${printer.app}</metadata>\n <metadata name="BambuStudio:3mfVersion">1</metadata>\n <resources>\n${objects} </resources>\n <build>\n${items} </build>\n</model>`)],
      ['3D/_rels/3dmodel.model.rels', text(xml + `<Relationships xmlns="${rel}">\n${used.map((k, i) => ` <Relationship Target="/3D/Objects/object_${P[k].id}.model" Id="rel-${i + 1}" Type="${model}"/>\n`).join('')}</Relationships>`)],
      ...used.map(k => [`3D/Objects/object_${P[k].id}.model`, P[k]]),
      ['Metadata/project_settings.config', await pressed(text(JSON.stringify({ ...settings(D, d, printer), ...(plates.some(p => p.tower) && { wipe_tower_x: plates.map(p => at(p, 0, wide)), wipe_tower_y: plates.map(p => at(p, 1, deep)) }) }, null, 4)))],
      ['Metadata/model_settings.config', text(xml + `<config>\n${about}${sheets}</config>`)],
      ...(ranges ? [['Metadata/layer_config_ranges.xml', text(`<?xml version="1.0" encoding="utf-8"?>\n<objects>\n${ranges}</objects>\n`)]] : []),
    ]);
  }

  /* For a printer of another brand: a folder (zip) with one plain 3mf per plate, the pieces in place, and the settings to type in */
  async function models(D, d, P, plates, list) {
    const xml = '<?xml version="1.0" encoding="UTF-8"?>\n', rel = 'http://schemas.openxmlformats.org/package/2006/relationships', core = 'http://schemas.microsoft.com/3dmanufacturing/core/2015/02', files = [], [wide, deep] = P.bed, line = D.lines[P.nozzle];
    for (const [n, p] of plates.entries()) {
      const used = [...new Set(p.items.map(i => i[0]))], objects = used.map((k, i) => { const q = list.find(x => x.key === k); return meshFile(q.mesh, i + 1).match(/<object[\s\S]*<\/object>/)[0].replace('type="model"', `type="model" name="${esc(q.name)}"`); }).join('\n'), high = k => list.find(x => x.key === k).mesh.size[2] / 2;
      const items = p.items.map(([k, x, y, r]) => `<item objectid="${used.indexOf(k) + 1}" transform="${TURN(r)} ${num(wide / 2 + x)} ${num(deep / 2 + y)} ${num(high(k))}"/>`).join('\n');
      files.push([`plate-${n + 1}_${p.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.3mf`, zip([
        ['[Content_Types].xml', text(xml + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>')],
        ['_rels/.rels', text(xml + `<Relationships xmlns="${rel}"><Relationship Target="/3D/3dmodel.model" Id="rel-1" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>`)],
        ['3D/3dmodel.model', await pressed(text(`${xml}<model unit="millimeter" xml:lang="en-US" xmlns="${core}">\n<resources>\n${objects}\n</resources>\n<build>\n${items}\n</build>\n</model>`))]])]);
    }
    const s = D.sets.sets[P.at], quick = s.speed[d.speed], walls = quick ? [quick.outer_wall_speed, quick.inner_wall_speed] : ['outer_wall_speed', 'inner_wall_speed'].map(k => +(s.cfg[k] ?? D.sets.base[k])[0]), melt = s.melt[d.speed] && d.fil.some(f => plain(D, f)) ? `\nPlain PETG: at most ${s.melt[d.speed]} mm3/s (maximum volumetric speed); less if your printer or the spool label says so` : '';
    const temp = f => f.k === 'own' ? `, nozzle ${f.nozzle} °C, bed ${f.bed} °C` : ', temperatures from the spool label', [a, b, c] = P.fil.map((f, i) => f.name + temp(d.fil[i])), g = D.geom.box;
    const own = list.map(q => [q.name, Object.entries(special(D, q)).map(([k, v]) => ({ sparse_infill_density: `infill ${v}`, bottom_shell_layers: `bottom layers ${v}` })[k])]).filter(([, l]) => l.length).map(([n, l]) => `\n${n}: ${l.join(', ')}`).join('');
    files.push(['settings.txt', text(`Print settings for ${P.name}, ${P.nozzle} mm nozzle\n\n${d.fil[2].same ? `Boxes and base: ${a}` : `Boxes: ${a}\nBase: ${c}`}\nInserts: ${b}\n\nLayer height 0.20 mm, also the first layer: floors and clicks are made for it\nLine width of the walls ${line} mm\nWalls 2, infill ${g.infill} % grid\nSeam of the boxes at the back\nTop layers 5, bottom layers ${g.layers_closed}; inserts: bottom layers ${D.own[2].bottom_shell_layers}\nConnection pins: walls 4${own}\nWalls ${walls[0]} mm/s outside, ${walls[1]} mm/s inside${melt}\nNo supports, no brim. Keep the pieces as they lie on the plate.\n${list.some(q => q.size) ? `\nPieces\n${list.map(q => `${q.n} x ${q.name}: ${q.size.replace(/×/g, 'x')}`).join('\n')}\n` : ''}`)]);
    return zip(files);
  }

  /* <D.name>-4x4-x1c-0.4_base-2box-5ins_12-28-1143.3mf */
  const fileName = (D, d, list, when, plates = 1) => { const own = typeof d.printer === 'object', who = own ? d.printer.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 16) || 'printer' : d.printer, n = k => list.filter(q => q.kind === k).reduce((s, q) => s + q.n, 0), say = [n('base') && 'base', n('key') && `${n('key')}pin`, n('box') && `${n('box')}box`, n('insert') && `${n('insert')}ins`].filter(Boolean).join('-'); return `${D.name}-${d.base.join('x')}-${who}-${d.nozzle}${d.speed && d.speed !== 'standard' ? `-${d.speed}` : ''}_${say}_${when}.${own || plates > MOST ? 'zip' : '3mf'}`; };

  Object.assign(root, { organizer: { MOST, esc, project, models, settings, fileName, crc32 } });
})(typeof module === 'object' ? module.exports : window);
