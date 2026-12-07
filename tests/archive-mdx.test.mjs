import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { once } from 'node:events';
import { spawn } from 'node:child_process';
import sharp from 'sharp';
import { build } from 'astro';
import { ingest } from '../scripts/archive/snapshot.mjs';
import { hash, inventory } from '../scripts/archive/files.mjs';

test('real MDX reference survives a base change; local host serves only current assets', async t => {
  const dir = await mkdtemp(path.resolve('.phase01-mdx-'));
  t.after(() => rm(dir, {recursive:true,force:true}));
  const root = path.join(dir,'archive');
  const input = await sharp({create:{width:80,height:100,channels:3,background:'blue'}}).jpeg().toBuffer();
  await writeFile(path.join(dir,'source.jpg'),input);
  const result = await ingest(root,{schemaVersion:1,files:[{file:'source.jpg',edit:{status:'published',alt:'Public sample',
    location:{coordinates:{longitude:47.982314,latitude:21.12345},name:'private-location-label'}}}]},dir);
  const id = result.photos[0].id;
  const pages = path.join(dir,'src/pages');
  await mkdir(pages,{recursive:true});
  const source = 'import Photo from "../../../src/components/Photo.astro";\n\n<Photo id="' + id + '" />\n';
  await writeFile(path.join(pages,'article.mdx'), source);
  const server = spawn(process.execPath,['scripts/archive/cli.mjs','serve','0'],{
    env:{...process.env,PAGE_ZERO_ARCHIVE:root},stdio:['ignore','pipe','inherit']});
  const exited = once(server,'exit');
  t.after(async () => { server.kill(); await exited; });
  const [address] = await once(server.stdout,'data');
  const base = address.toString().trim();
  const index = await (await fetch(base + '/index.json')).json();
  const key = index.photos[0].image.variants.medium.path;
  assert.equal((await fetch(base + '/' + key)).status,200);
  assert.equal((await fetch(base + '/current.json')).status,404);
  process.env.PAGE_ZERO_ARCHIVE = root;
  const output = path.join(dir,'dist');
  for (const origin of [base,'https://second.example']) {
    await build({srcDir:path.join(dir,'src'),outDir:output,cacheDir:path.join(dir,'cache'),logLevel:'silent',
      vite:{define:{'import.meta.env.PUBLIC_IMAGE_BASE_URL':JSON.stringify(origin)}}});
    const html = await readFile(path.join(output,'article/index.html'),'utf8');
    assert.ok(html.includes(origin + '/' + key) && html.includes('Public sample'));
    for (const f of await inventory(output)) {
      const content = await readFile(path.join(output,f),'utf8');
      for (const needle of [hash(input),'private-location-label','47.982314']) assert.ok(!content.includes(needle));
    }
  }
  await ingest(root,{schemaVersion:1,edits:[{id,edit:{status:'hidden'}}]},dir);
  assert.equal((await fetch(base + '/' + key)).status,404);
  assert.deepEqual((await (await fetch(base + '/index.json')).json()).photos,[]);
});
