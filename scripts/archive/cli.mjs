import path from 'node:path';
import { createServer } from 'node:http';
import { readFile, writeFile } from 'node:fs/promises';
import { archiveRoot, readPublic } from '../../src/lib/content/public-reader.mjs';
import { findPhotos } from '../../src/lib/content/projection.mjs';
import { references } from '../../src/lib/content/catalog.mjs';
import { json, current, loadCatalog, objectFile } from './files.mjs';
import { articleFromFile } from './article.mjs';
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
    const place=view.places.find(v=>v.id===p.placeId)?.name??'';
    const words=escape([p.title,p.locationName,place,...p.tags].filter(Boolean).join(' '));
    rows.push('<li data-words="'+words+'"><label><input type="checkbox" value="'+escape(p.id)+'"> <img width="100" alt="'+escape(p.alt)+'" src="data:image/webp;base64,'+data.toString('base64')+'"> '+escape(p.title)+'</label></li>');
  }
  const out=path.join(root,'picker.html');
  await writeFile(out,'<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>本地选图 · 第零页</title><style>body{max-width:46rem;margin:2rem auto;padding:0 1rem}li{list-style:none;border-bottom:1px solid #aaa;padding:.6rem}img{vertical-align:middle}ul{padding:0}textarea{width:100%}</style><h1>选图</h1><label>标题、地点或标签 <input type="search"></label><ul>'+rows.join('')+'</ul><output></output><p><label>正文引用<textarea readonly rows="3"></textarea></label></p><script>('+pickerInteractions.toString()+')()</script></html>');
  return out;
}
function pickerInteractions(){
  const search=document.querySelector('[type=search]'),result=document.querySelector('textarea');
  function update(){
    let visible=0;
    document.querySelectorAll('li').forEach(row=>{row.hidden=!row.dataset.words.toLowerCase().includes(search.value.trim().toLowerCase());if(!row.hidden)visible++;});
    const ids=[...document.querySelectorAll(':checked')].map(el=>el.value);
    result.value=ids.length===0?'':ids.length===1?'<Photo id="'+ids[0]+'" />':'<PhotoGallery ids="'+ids.join(' ')+'" />';
    document.querySelector('output').textContent=visible+' 张匹配，已选 '+ids.length+' 张';
  }
  document.addEventListener('input',update);result.onclick=()=>result.select();update();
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
    case 'article': {
      const article=await articleFromFile(await readFile(required(arg),'utf8'));
      return ingest(root,{schemaVersion:1,entities:{articles:[article]}},path.dirname(path.resolve(arg)));
    }
    case 'ingest': return ingest(root, await json(required(arg)), path.dirname(path.resolve(arg)));
    case 'check': return checkArchive(root);
    case 'list': return loadCatalog(await current(root));
    case 'refs': return references(await loadCatalog(await current(root)), required(arg));
    case 'backup': await backup(root,path.resolve(required(arg))); return 'Backup verified and written';
    case 'restore': return restore(root,path.resolve(required(arg)));
    case 'pick': return picker(arg ?? '');
    case 'serve': return serve();
    default: throw Error('Commands: prepare | article | ingest | list | check | refs | backup | restore | pick | serve');
  }
}
try {
  const result = await main();
  if (result !== undefined) console.log(typeof result === 'string' ? result : JSON.stringify(result, null, 2));
} catch (err) { console.error(err.message); process.exitCode = 1; }
