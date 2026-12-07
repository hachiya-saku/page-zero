import assert from 'node:assert/strict';
import test from 'node:test';
import { mkdtemp, rm, writeFile, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import sharp from 'sharp';
import { ingest, checkArchive, backup, restore, localStore } from '../scripts/archive/snapshot.mjs';
import { loadCatalog, current, inventory } from '../scripts/archive/files.mjs';
import { validate, references, emptyCatalog } from '../src/lib/content/catalog.mjs';
import { findPhotos, geoPhotos, photoAsset, project } from '../src/lib/content/projection.mjs';
import { readPublic } from '../src/lib/content/public-reader.mjs';

const example = async kind => JSON.parse(await readFile(new URL('../examples/' + kind + '.json', import.meta.url)));
const meta = { schemaVersion: 1, createdAt:'2026-12-07T11:00:00Z', updatedAt:'2026-12-07T11:00:00Z', status:'published' };
const article = { ...meta, id:'article_A',slug:'a',title:'合成记录',summary:null,publishedAt:meta.createdAt,
  category:null,tags:[],pinned:false,coverPhotoId:null,photoIds:[],relatedPlaceIds:[],relatedVisitIds:[],relatedProjectIds:[] };
const projectRow = { ...meta,id:'project_A',slug:'a',title:'实验',summary:null,description:null,stage:null,techStack:[],
  coverPhotoId:null,repositoryUrl:null,demoUrl:null,startedOn:null };
const friend = { ...meta,id:'friend_A',name:'示例',description:null,url:'https://example.org/',avatar:null,group:null,order:0,enabled:false };

test('six contracts, V1 fixtures, IDs, references, dates and privacy', async () => {
  const c = emptyCatalog();
  for (const kind of ['photos','places','visits']) c[kind] = await example(kind);
  c.articles = [{ ...article, photoIds:[c.photos[1].id],relatedPlaceIds:[c.places[0].id],relatedVisitIds:[c.visits[0].id] }];
  c.projects = [projectRow]; c.friends = [friend];
  validate(c);
  const view = project(c);
  assert.equal(view.friends.length,0);
  assert.deepEqual(view.articles[0].relatedPlaceIds,[]);
  assert.deepEqual(view.articles[0].relatedVisitIds,[]);
  assert.deepEqual(geoPhotos(view).features[0].geometry.coordinates,[138,35]);
  assert.equal(findPhotos(view,'秋季','2026-12-04').length,1);
  for (const change of [
    d => d.places.push(d.places[0]), d => d.photos[0].placeId = null, d => d.places[0].status = 'hidden',
    d => d.visits[0].endedOn = '2020-01-01', d => d.photos[0].location.coordinates.latitude = 91,
    d => d.photos[0].takenAtLocal = '2026-02-31T00:00:00', d => d.photos[0].image.variants.medium.path = '../secret',
    d => d.articles[0].photoIds = ['unknown'], d => d.friends[0].url = 'data:text/html,secret',
  ]) { const bad = structuredClone(c); change(bad); assert.throws(() => validate(bad)); }
});

test('private ingest, atomic publication, duplicate, restore and hide', async t => {
  const dir = await mkdtemp(path.join(tmpdir(),'page-zero-'));
  t.after(() => rm(dir,{recursive:true,force:true}));
  const root = path.join(dir,'vault-root');
  const run = batch => ingest(root,{schemaVersion:1,...batch},dir);
  const input = ['horizontal','portrait','square','hidden'];
  for (const [i, name] of input.entries()) {
    const [width,height] = [[960,480],[300,600],[256,256],[85,63]][i];
    let img = sharp({create:{width,height,channels:3,background:'green'}});
    if (!i) img = img.withExif({IFD0:{Model:'Synthetic Camera'},IFD2:{DateTimeOriginal:'2026:02:03 01:02:03'}});
    await img.jpeg().toFile(path.join(dir,name + '.jpg'));
  }
  const place = (await example('places'))[0];
  const visit = (await example('visits'))[0];
  await run({entities:{places:[place,{...place,id:'place_B'}],visits:[visit,{...visit,id:'visit_B',placeId:'place_B'}]},
    files:input.map(name => ({file:name + '.jpg'}))});
  const privateRows = (await loadCatalog(await current(root))).photos;
  const [a,b,c,d] = privateRows.map(p => p.id);
  assert.equal(privateRows[0].takenAt,null);
  assert.equal(privateRows[0].takenAtLocal,'2026-02-03T01:02:03');
  assert.equal(privateRows[0].exif.camera,'Synthetic Camera');
  assert.ok(privateRows.every(p => p.status === 'draft' && !p.showOnHomepage && p.location.locationVisibility === 'hidden'));
  assert.equal((await readPublic(root)).view.photos.length,0);
  assert.deepEqual((await run({files:[{file:'horizontal.jpg'}]})).photos,[{id:a,duplicate:true}]);
  const secret = {latitude:23.456789,longitude:45.678912};
  const update = {edits:[
    {id:a,edit:{title:'公开甲',status:'published',placeId:place.id,visitId:visit.id,tags:['夜景'],location:{source:'manual',locationVisibility:'exact',coordinates:place.coordinates}}},
    {id:b,edit:{title:'可见乙',status:'published',placeId:place.id,visitId:visit.id,location:{coordinates:secret,name:'private-label'}}},
    {id:c,edit:{status:'published',location:{locationVisibility:'approximate',coordinates:secret,publicCoordinates:{latitude:20,longitude:40}}}},
    {id:d,edit:{status:'hidden',title:'secret-hidden-title'}}],
    entities:{articles:[{...article,photoIds:[b],relatedPlaceIds:[place.id]}]} };
  const old = await current(root);
  await assert.rejects(() => ingest(root,{schemaVersion:1,...update},dir,{...localStore,read:async () => Buffer.from('fault')}),/verification/);
  assert.equal(await current(root),old);
  await run(update);
  const {site,view} = await readPublic(root);
  const serialized = JSON.stringify(view);
  for (const secretValue of ['23.456789','45.678912',privateRows[0].checksum,'private-label','secret-hidden-title',d,'archive/']) assert.ok(!serialized.includes(secretValue));
  assert.equal(view.photos.find(p => p.id === b).placeId,null);
  assert.deepEqual(view.articles[0].relatedPlaceIds,[]);
  assert.equal(view.visits.length,2);
  assert.equal(view.places.length,2);
  assert.equal(findPhotos(view,'夜景').length,1);
  assert.deepEqual(geoPhotos(view).features.map(f => f.geometry.coordinates),[[138,35],[40,20]]);
  assert.equal((await inventory(site)).length,10);
  assert.equal((await checkArchive(root)).objects,16);
  assert.ok(references(await loadCatalog(await current(root)),b).length);
  await assert.rejects(() => run({remove:[b]}),/referenced/);
  await assert.rejects(() => run({edits:[{id:b,edit:{status:'hidden'}}]}),/nonpublic/);
  const one = photoAsset(view,a,'https://one.example/');
  const two = photoAsset(view,a,'https://two.example/');
  assert.equal(new URL(one.src).pathname,new URL(two.src).pathname);
  const target = path.join(dir,'export');
  await backup(root,target);
  const recovered = path.join(dir,'recovered');
  await restore(recovered,target);
  assert.deepEqual((await readPublic(recovered)).view,view);
  assert.equal((await checkArchive(recovered)).orphans.length,0);
  const cli = (...args) => execFileSync(process.execPath,['scripts/archive/cli.mjs',...args],{env:{...process.env,PAGE_ZERO_ARCHIVE:root},encoding:'utf8'}).trim();
  const picker = await readFile(cli('pick','夜景'),'utf8');
  assert.ok(picker.includes('data:image/webp;base64,') && picker.includes(a) && !picker.includes(b));
  await run({entities:{articles:[{...article,photoIds:[]}]},edits:[{id:b,edit:{status:'hidden'}}]});
  const next = await readPublic(root);
  assert.ok(!(await inventory(next.site)).some(key => key.includes(b)));
  await run({remove:[d]});
  assert.equal((await checkArchive(root)).orphans.length,4);
  await writeFile(path.join(target,'records/photos.json'),'[]');
  await assert.rejects(() => restore(path.join(dir,'broken'),target),/hash mismatch/);
  assert.equal(await current(path.join(dir,'broken')),null);
});
