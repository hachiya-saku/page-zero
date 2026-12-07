import path from 'node:path';
import { createServer } from 'node:http';
import { readFile, writeFile } from 'node:fs/promises';
import { archiveRoot, readPublic } from '../../src/lib/content/public-reader.mjs';
import { findPhotos } from '../../src/lib/content/projection.mjs';
import { references } from '../../src/lib/content/catalog.mjs';
import { json, current, loadCatalog, objectFile } from './files.mjs';
import { ingest, checkArchive, backup, restore } from './snapshot.mjs';

const root = archiveRoot();
const [action, arg, ...rest] = process.argv.slice(2);
function required(value) { if (!value) throw Error('Missing argument for ' + action); return value; }
const escape = value => String(value).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[c]);
async function picker(term) {
  const { site, view } = await readPublic(root);
  const rows = [];
  for (const p of findPhotos(view, term)) {
    const data = await readFile(objectFile(site,p.image.variants.thumbnail.path));
    rows.push('<li><img width="100" alt="" src="data:image/webp;base64,' + data.toString('base64') + '"> ' +
      escape(p.title) + ' <input readonly aria-label="MDX 引用" value="' + escape('<Photo id="' + p.id + '" />') + '"></li>');
  }
  const out = path.join(root,'picker.html');
  await writeFile(out, '<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>本地选图</title><h1>选图</h1><ul>' +
    rows.join('') + '</ul><p>' + rows.length + ' 张</p><script>document.querySelectorAll("input").forEach(el=>el.onclick=()=>el.select())</script></html>');
  return out;
}
async function serve() {
  const server = createServer(async (req, res) => {
    try {
      const { site, view } = await readPublic(root);
      const key = new URL(req.url, 'http://localhost').pathname.slice(1);
      const index = key === 'index.json';
      const allowed = index || view.photos.some(p => Object.values(p.image.variants).some(v => v.path === key));
      if (!allowed) { res.writeHead(404).end(); return; }
      const bytes = await readFile(objectFile(site, key));
      res.writeHead(200, { 'Content-Type': index ? 'application/json' : 'image/webp', 'Cache-Control': 'no-store' }).end(bytes);
    } catch { res.writeHead(404).end(); }
  });
  const port = Number(arg ?? 4400);
  server.listen(port, '127.0.0.1', () => console.log('http://127.0.0.1:' + server.address().port));
}
async function main() {
  switch (action) {
    case 'prepare': {
      if (!rest.length) throw Error('prepare <new manifest.json> <image> ...');
      const dest = path.resolve(required(arg));
      const files = rest.map(file => ({ file: path.relative(path.dirname(dest), path.resolve(file)), edit: {} }));
      await writeFile(dest, JSON.stringify({ schemaVersion: 1, defaults: { status: 'draft' }, files }, null, 2), { flag: 'wx' });
      return dest;
    }
    case 'ingest': return ingest(root, await json(required(arg)), path.dirname(path.resolve(arg)));
    case 'check': return checkArchive(root);
    case 'list': return loadCatalog(await current(root));
    case 'refs': return references(await loadCatalog(await current(root)), required(arg));
    case 'backup': await backup(root,path.resolve(required(arg))); return 'Backup verified and written';
    case 'restore': return restore(root,path.resolve(required(arg)));
    case 'pick': return picker(arg ?? '');
    case 'serve': return serve();
    default: throw Error('Commands: prepare | ingest | list | check | refs | backup | restore | pick | serve');
  }
}
try {
  const result = await main();
  if (result !== undefined) console.log(typeof result === 'string' ? result : JSON.stringify(result, null, 2));
} catch (err) { console.error(err.message); process.exitCode = 1; }
