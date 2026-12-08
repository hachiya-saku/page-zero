import assert from 'node:assert/strict';
import path from 'node:path';
import { mkdtemp, readFile, mkdir, rm } from 'node:fs/promises';
import { build } from 'astro';
import { chromium, expect } from '@playwright/test';
import { ingest } from '../../scripts/archive/snapshot.mjs';
import { readPublic } from '../../src/lib/content/public-reader.mjs';

const temp = await mkdtemp(path.resolve('.phase02-cover-'));
const root = path.join(temp,'archive');
const fixtures = path.resolve('tests/fixtures/covers');
const evidence = path.resolve('docs/evidence/phase02');
const dist = path.join(temp,'dist');
const names = ['rocket','coffee','camera','astronaut'];
const titles = ['夜幕中的发射台','桌上的咖啡','持相机的人','宇航员肖像'];
process.env.PAGE_ZERO_ARCHIVE = root;
const browser = await chromium.launch({channel:process.env.PW_CHANNEL || 'chrome'});
try {
  await mkdir(evidence,{recursive:true});
  const batch = await ingest(root,{schemaVersion:1,files:names.map((name,i) => ({file:name + '.webp',edit:{
    title:titles[i],status:i === 3 ? 'hidden' : 'published',showOnHomepage:i !== 1,
    location:{name:'地点 ' + (i+1),locationVisibility:'exact',coordinates:{latitude:0,longitude:0}},
    focus:{x:i === 3 ? .7 : .5,y:.42},
  }}))},fixtures);
  const ids = batch.photos.map(p => p.id);
  async function rebuild() {
    await build({outDir:dist,cacheDir:path.join(temp,'cache'),logLevel:'silent',vite:{define:{
      'import.meta.env.PUBLIC_IMAGE_BASE_URL':JSON.stringify('/objects'),
    }}});
  }
  // Only one eligible row; published but disabled, hidden and draft rows stay off the page.
  await ingest(root,{schemaVersion:1,edits:[{id:ids[2],edit:{status:'draft'}}]},fixtures);
  await rebuild();
  const html = await readFile(path.join(dist,'index.html'),'utf8');
  for (const id of ids.slice(1)) assert.ok(!html.includes(id));
  assert.ok(html.includes(ids[0]));
  async function check(i, device, options = {}) {
    const { js = true, broken = false, save = false, poolSize = 4 } = options;
    const viewport = device === 'desktop' ? {width:1440,height:900} : {width:390,height:844};
    const ctx = await browser.newContext({viewport,javaScriptEnabled:js,reducedMotion:'reduce'});
    try {
      const page = await ctx.newPage();
      await page.addInitScript(n => { Math.random = () => n; }, (i+.25)/poolSize);
      const { site, view } = await readPublic(root);
      const key = view.photos.find(p => p.id === ids[i]).image.variants.large.path;
      const images = [];
      await page.route('http://phase02.test/**', async route => {
        const url = new URL(route.request().url()).pathname;
        if (route.request().resourceType()==='image') images.push(url);
        if (broken && url === '/objects/'+key) return route.fulfill({status:404,body:''});
        const file = url.startsWith('/objects/') ? path.join(site,url.slice(9)) : path.join(dist,url === '/' ? 'index.html' : url.slice(1));
        await route.fulfill({path:file});
      });
      await page.goto('http://phase02.test/');
      const img = page.locator('.cover-media img');
      await expect(img).toHaveAttribute('src',broken ? '/covers/maple.webp' : '/objects/'+key);
      await expect.poll(() => img.evaluate(el => el.naturalWidth)).toBeGreaterThan(0);
      const credit = page.locator('.credit-text:visible');
      if (broken) await expect(credit).toHaveCount(0);
      else {
        await expect(credit).toContainText(titles[i]);
        await expect(credit).toContainText('地点 ' + (i+1));
        assert.equal(await img.evaluate(el => el.style.objectPosition), i===3 ? '70% 42%' : '50% 42%');
      }
      assert.deepEqual(images.filter(url => url.startsWith('/objects/')),['/objects/'+key]);
      await expect(page.getByRole('link',{name:'进入博客'})).toBeInViewport();
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth),viewport.width);
      if (save) await page.screenshot({path:path.join(evidence,device+'-'+names[i]+'.jpg'),quality:86});
    } finally { await ctx.close(); }
  }
  await check(0,'desktop',{poolSize:1});
  await ingest(root,{schemaVersion:1,edits:ids.map(id => ({id,edit:{status:'published',showOnHomepage:true}}))},fixtures);
  await rebuild();
  for (const device of ['desktop','touch']) {
    for (let i=0;i<4;i++) await check(i,device,{save:true});
  }
  await check(0,'touch',{js:false});
  await check(1,'desktop',{broken:true});
  await ingest(root,{schemaVersion:1,edits:[
    {id:ids[0],edit:{location:{name:null}}},
    {id:ids[1],edit:{title:' '}},
    {id:ids[2],edit:{title:' ',location:{name:null}}}
  ]},fixtures);
  await rebuild();
  for(const [i,hasTitle,hasPlace] of [[0,true,false],[1,false,true],[2,false,false]]){
    const ctx=await browser.newContext();
    try{
      const page=await ctx.newPage();
      await page.addInitScript(n=>{Math.random=()=>n;},(i+.25)/4);
      const {site}=await readPublic(root);
      await page.route('http://phase02.test/**',r=>{
        const pathname=new URL(r.request().url()).pathname;
        return r.fulfill({path:pathname.startsWith('/objects/')?path.join(site,pathname.slice(9)):path.join(dist,pathname==='/'?'index.html':pathname.slice(1))});
      });
      await page.goto('http://phase02.test/');
      await page.locator('.cover-media img').evaluate(el=>el.decode());
      await expect(page.locator('.credit .frame:visible')).toHaveCount(Number(hasTitle||hasPlace));
      await expect(page.locator('.credit-text p:visible')).toHaveCount(Number(hasTitle));
      await expect(page.locator('.credit-text small:visible')).toHaveCount(Number(hasPlace));
    }finally{await ctx.close();}
  }
  console.log('PASS: eligibility, single, four choices × two viewports, no JS, missing image, captions, focus and network.');
} finally {
  await browser.close();
  await rm(temp,{recursive:true,force:true});
}
