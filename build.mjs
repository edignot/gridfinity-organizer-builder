/* Puts src/, src/data/ and vendor/ together into index.html: one page that works offline and needs no server.
   node build.mjs        no packages to install, Node 18 or newer */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url)), read = f => fs.readFileSync(path.join(HERE, f), 'utf8'), json = f => JSON.parse(read(f));

/* Everything the code needs besides itself: options, sizes, times, and the print settings of every printer (settings: as they are, or packed for the page) */
export function data(packed = false) {
  const D = { ...json('src/data/options.json'), geom: json('src/data/geometry.json'), times: json('src/data/times.json') }, dir = 'src/data/print-settings', sets = { base: json(`${dir}/base.json`), sets: {} };
  for (const at of Object.keys(D.times)) sets.sets[at] = json(`${dir}/${at.replace(' ', '-')}.json`);
  const raw = JSON.stringify(sets); D.sets = packed ? { b64: zlib.deflateRawSync(raw, { level: 9 }).toString('base64') } : sets; return D;
}

export function page() {
  const D = data(true), lib = read('vendor/manifold.mjs'); if (lib.split('export default Module;').length !== 2) throw Error('vendor/manifold.mjs: another version?');
  D.wasm = fs.readFileSync(path.join(HERE, 'vendor/manifold.wasm')).toString('base64'); let html = read('src/page.html');
  for (const [mark, text] of [['THREE', read('vendor/three.min.js')], ['SHAPES', read('src/shapes.js')], ['DESIGN', read('src/design.js')], ['PROJECT', read('src/project.js')], ['SCENES', read('src/scenes.js')], ['DATA', `window.DATA=${JSON.stringify(D)};`], ['MANIFOLD', lib.replace('export default Module;', '')]]) {
    const at = html.split(`/*${mark}*/`); if (at.length !== 2) throw Error(`src/page.html: ${mark} has to be there once`); html = at.join(text.replaceAll('</script', '<\\/script'));
  }
  /* index.html is handed on by itself, so the notices and licences go with it */
  const texts = ['THIRD_PARTY_NOTICES.md', 'vendor/three-LICENSE.txt', 'vendor/manifold-LICENSE.txt', 'src/data/print-settings/LICENSE-AGPL-3.0.txt'].map(f => `===== ${f} =====\n\n${read(f).trim()}\n`).join('\n\n');
  const end = html.lastIndexOf('</body>'); if (end < 0) throw Error('src/page.html: </body> is missing'); return `${html.slice(0, end)}<script type="text/plain" id="licenses">\n${texts}</script>\n${html.slice(end)}`;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) { const html = page(); fs.writeFileSync(path.join(HERE, 'index.html'), html); console.log(`index.html, ${(html.length / 1e6).toFixed(1)} MB`); }
