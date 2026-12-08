import assert from 'node:assert/strict';
import path from 'node:path';
import {mkdir,mkdtemp,readFile,rm,cp} from 'node:fs/promises';
import sharp from 'sharp';
import {build,preview} from 'astro';
import {chromium,expect as browserExpect} from '@playwright/test';
const expect=browserExpect.configure({timeout:60000});
import {ingest} from '../../scripts/archive/snapshot.mjs';
import {readPublic} from '../../src/lib/content/public-reader.mjs';

const dir=await mkdtemp(path.resolve('.phase04-review-')),root=path.join(dir,'archive'),outDir=path.join(dir,'dist');
const evidence=path.resolve('docs/evidence/phase04');
process.env.PAGE_ZERO_ARCHIVE=root;
let browser,server;
try {
  await mkdir(evidence,{recursive:true});
  const meta={schemaVersion:1,status:'published',createdAt:'2026-01-01T00:00:00Z',updatedAt:'2026-12-01T00:00:00Z'};
  const place=(id,name,lng,lat)=>({...meta,id,name,countryCode:null,city:null,coordinates:{longitude:lng,latitude:lat},locationVisibility:'exact',publicCoordinates:null});
  const places=[place('place_a','海岸观察点',138,35),place('place_b','山间停留点',141.3,35.7)];
  const visits=[1,2,3,4].map(i=>({...meta,id:'visit_'+i,placeId:i===4?'place_b':'place_a',visitedOn:i===1?'2026-02-01':'2026-09-01',endedOn:null,note:null}));
  const files=[],pictures=['rocket','coffee','camera','astronaut'];
  for(let i=0;i<18;i++) {
    const file=i+'.webp';
    await sharp('tests/fixtures/covers/'+pictures[i%4]+'.webp').resize({width:200+i}).webp().toFile(path.join(dir,file));
    const lng=i===0?138:i<=3?139+(i-2)*.035:140;
    files.push({file,edit:{title:i===0?'海岸单图':i<=3?'邻近 '+i:i<=15?'同址 '+(i-3):'隐私样本 '+i,
      status:i===17?'hidden':'published',takenAtLocal:'2026-02-01T00:00:00',
      placeId:i===2?null:'place_a',visitId:i===2?null:i===0?'visit_1':'visit_3',
      location:{locationVisibility:i===16?'hidden':'exact',source:'manual',coordinates:{longitude:i>=16?149.998733:lng,latitude:35}}}});
  }
  const result=await ingest(root,{schemaVersion:1,entities:{places,visits},files},dir);
  await build({outDir,cacheDir:path.join(dir,'cache'),logLevel:'silent',vite:{define:{'import.meta.env.PUBLIC_IMAGE_BASE_URL':'"/objects"'}}});
  await cp(path.join((await readPublic(root)).site,'photos'),path.join(outDir,'objects/photos'),{recursive:true});
  const html=await readFile(path.join(outDir,'footprints/index.html'),'utf8');
  for(const i of [16,17]) assert.ok(!html.includes(result.photos[i].id));
  assert.ok(!html.includes('149.998733'));
  server=await preview({outDir,server:{host:'127.0.0.1',port:0},logLevel:'silent'});
  const base='http://127.0.0.1:'+server.port;
  browser=await chromium.launch({channel:process.env.PW_CHANNEL||'chrome',args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
  for(const [device,viewport] of Object.entries({desktop:{width:1440,height:900},touch:{width:390,height:844}})) {
    const page=await browser.newPage({baseURL:base,viewport,hasTouch:device==='touch',reducedMotion:'reduce'});
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    const click=async loc=>device==='touch'?loc.tap():loc.click();
    const btn=name=>page.getByRole('button',{name,exact:true});
    const dialog=page.getByRole('dialog');
    await page.goto('/footprints/');
    const sum=()=>page.locator('.atlas-pin').evaluateAll(els=>els.reduce((s,e)=>s+Number(e.dataset.count),0));
    await expect.poll(sum).toBe(16);
    await expect(page.locator('.atlas-recent li')).toHaveCount(20);
    await page.screenshot({path:path.join(evidence,device+'-recent.jpg'),quality:87});
    if(device==='desktop'){
      await click(btn('聚合 3 张'));
      await expect.poll(async()=>await page.locator('.atlas-pin').evaluateAll(els=>els.map(e=>Number(e.dataset.count)).sort().join(','))).toMatch(/^(1,1,1|1,2)$/);
      await expect.poll(sum).toBe(3);
      await page.reload();
      await expect.poll(sum).toBe(16);
    }
    await click(btn('地点 海岸观察点'));
    await expect(page.locator('.atlas-count')).toHaveText('3 次到访 · 15 张照片');
    await expect(page.locator('.atlas-timeline li')).toHaveCount(3);
    await expect(page.locator('.atlas-timeline')).toContainText('此次没有照片');
    await expect(dialog).toHaveCount(0);
    await expect(btn('照片 海岸单图')).toBeVisible();
    await click(btn('照片 海岸单图'));
    await expect(dialog.getByRole('heading')).toHaveText('海岸单图');
    await click(dialog.getByRole('button',{name:'查看到访记录'}));
    await expect(dialog).toHaveCount(0);
    await click(btn('打开 海岸单图'));
    await page.keyboard.press('Escape');await expect(dialog).toHaveCount(0);
    const beforePan=await page.locator('.atlas-map').getAttribute('data-center');
    await page.locator('.maplibregl-canvas').focus();await page.keyboard.press('ArrowRight');
    await expect(page.locator('.atlas-map')).not.toHaveAttribute('data-center',beforePan);
    await expect(page.locator('.atlas-side h2')).toHaveText('海岸观察点');
    await page.screenshot({path:path.join(evidence,device+'-timeline.jpg'),quality:87});
    const camera=await page.locator('.atlas-map').getAttribute('data-center');
    const zoom=await page.locator('.atlas-map').getAttribute('data-zoom');
    await click(btn('最近新增'));await expect(page.locator('.atlas-side h2')).toHaveText('最近新增');
    await expect(page.locator('.atlas-map')).toHaveAttribute('data-center',camera);
    await expect(page.locator('.atlas-map')).toHaveAttribute('data-zoom',zoom);
    await page.goto('/footprints/?place=place_b');
    await expect(page.locator('.atlas-count')).toHaveText('1 次到访 · 0 张照片');
    await page.goto('/footprints/#photo-'+result.photos[2].id);
    await expect(page.locator('.public-location:target')).toContainText('邻近 2');
    await expect(page.locator('.atlas-side h2')).toHaveText('最近新增');
    await page.goto('/footprints/?photo='+result.photos[17].id);
    await expect(page.getByRole('status')).toContainText('没有可公开浏览');
    // Navigate through the real recent list to the co-located cluster even on the narrow viewport.
    await click(page.locator('.atlas-recent button').filter({hasText:'同址 12'}));
    await expect(btn('聚合 12 张')).toBeVisible();
    await click(btn('聚合 12 张'));
    await expect(page.locator('.atlas-map')).toHaveAttribute('data-zoom','16');
    await click(btn('聚合 12 张'));
    const stack=page.getByRole('region',{name:'聚合照片'});
    await expect(stack.getByRole('button',{name:/打开/})).toHaveCount(12);
    await click(stack.getByRole('button',{name:'打开 同址 12',exact:true}));
    await expect(dialog.getByRole('heading')).toHaveText('同址 12');
    await click(dialog.getByRole('button',{name:'关闭'}));
    await page.screenshot({path:path.join(evidence,device+'-cluster.jpg'),quality:87});
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),viewport.width);
    assert.deepEqual(errors,[]);await page.close();
  }
  if(process.env.PAGE_ZERO_REVIEW_OUT)await cp(outDir,process.env.PAGE_ZERO_REVIEW_OUT,{recursive:true,force:false,errorOnExist:true});
  console.log('PASS: 16 located photos, 2 places, 4 visits; desktop + touch timeline, disjoint targets, cluster leaves, deep links, privacy.');
} finally {await browser?.close();await server?.stop();await rm(dir,{recursive:true,force:true});}
