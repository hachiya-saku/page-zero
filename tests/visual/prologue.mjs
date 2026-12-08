import assert from 'node:assert/strict';
import path from 'node:path';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium,expect} from '@playwright/test';
const [before,after,emptyURL]=process.argv.slice(2);
if(!before||!after||!emptyURL)throw Error('Pass baseline, updated and empty-archive preview URLs');
const dest=path.resolve('docs/evidence/phase075c');
await mkdir(dest,{recursive:true});
const browser=await chromium.launch({channel:process.env.PW_CHANNEL||'chrome'}),results=[];
try{
  for(const [width,height] of [[1440,900],[1920,1080],[390,844]]){
    for(const [version,url] of [['B',before],['C',after]]){
      const ctx=await browser.newContext({viewport:{width,height},reducedMotion:'reduce'});
      await ctx.addInitScript(()=>{Math.random=()=>Number(location.hash.slice(1)||0)/5+.01;});
      const page=await ctx.newPage(),images=new Set();
      for(let i=0;i<5;i++){
        await page.goto(new URL('/?capture='+i+'#'+i,url).href);
        const img=page.locator('.cover-media img');
        await expect(page.locator('.credit-text:visible')).toHaveCount(1);
        await img.evaluate(e=>e.decode());await page.evaluate(()=>document.fonts.ready);
        const photo=await img.getAttribute('src');images.add(photo);
        const focus=await img.evaluate(e=>e.style.objectPosition);
        const rect=await page.locator('.cover h1').boundingBox(),size=await page.locator('.cover h1').evaluate(e=>getComputedStyle(e).fontSize);
        await expect(page.getByRole('link',{name:'进入博客'})).toBeInViewport();
        assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
        assert.equal(await page.evaluate(()=>document.documentElement.scrollHeight),height);
        if(version==='C'){const previous=results.find(r=>r.width===width&&r.i===i&&r.version==='B');assert.equal(previous.photo,photo);assert.equal(previous.focus,focus);}
        await page.screenshot({path:path.join(dest,version+'-'+width+'-'+i+'.jpg'),quality:85});
        results.push({width,height,version,i,photo,focus,rect,size,title:await page.locator('.credit-text:visible p').innerText()});
      }
      assert.equal(images.size,5);
      if(version==='C'){
        await page.goto(emptyURL);
        await expect(page.locator('.cover-media img')).toHaveAttribute('src','/covers/maple.webp');
        await expect(page.locator('.frame:visible')).toHaveCount(0);
        await page.locator('.cover-media img').evaluate(e=>e.decode());
        await page.screenshot({path:path.join(dest,'maple-'+width+'.jpg'),quality:85});
      }
      await ctx.close();
    }
  }
  await writeFile(path.join(dest,'measurements.json'),JSON.stringify(results,null,2));
  console.log('PASS: five matching photos and focal points × three viewports × two versions; empty archive verified.');
}finally{await browser.close();}
