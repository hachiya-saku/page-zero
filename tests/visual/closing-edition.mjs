import assert from 'node:assert/strict';
import path from 'node:path';
import {mkdir, writeFile} from 'node:fs/promises';
import {chromium} from '@playwright/test';

const [baseURL,output]=process.argv.slice(2);
if(!baseURL || !output) throw Error('closing-edition.mjs <preview URL> <evidence directory>');
await mkdir(output,{recursive:true});
const browser=await chromium.launch({channel:process.env.PW_CHANNEL || 'chrome'});
const items=[];
try {
  for(const [width,height,theme] of [[1440,900,'light'],[1920,1080,'light'],[390,844,'light'],[1440,900,'dark'],[390,844,'dark']]){
    const page=await browser.newPage({baseURL,viewport:{width,height},colorScheme:theme,reducedMotion:'reduce'});
    for(const [route,name] of [['projects','作品'],['friends','友链'],['about','关于'],['','首页']]){
      await page.goto('/'+(route?route+'/':''));
      await page.evaluate(async()=>{
        for(const img of document.images) img.loading='eager';
        await Promise.all([...document.images].map(img=>img.decode()));
        await document.fonts.ready;
      });
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
      if(route==='projects'){
        const exhibits=page.locator('.exhibit');
        assert.equal(await exhibits.count(),3);
        assert.equal(await exhibits.last().locator('figure').count(),0);
        if(width>=1000) for(const i of [0,1]){
          const heading=await exhibits.nth(i).locator('h2').boundingBox();
          const plate=await exhibits.nth(i).locator('figure').boundingBox();
          assert.equal(heading.x<plate.x,i===0);
        }
      }else if(route==='friends'){
        const counts=await page.locator('.address-book').evaluateAll(groups=>groups.map(g=>g.querySelectorAll('li').length));
        assert.ok(Math.min(...counts)===1 && Math.max(...counts)>=9);
        assert.equal(await page.locator('.site-url').count(),15);
        assert.ok(await page.locator('.friend-avatar img').count()>0);
      }else if(route==='about'){
        assert.equal(await page.locator('.colophon img:visible').count(),1);
        assert.equal(await page.locator('.letter-index').getAttribute('open'),null);
      }else{
        assert.equal(await page.locator('.mast img').getAttribute('src'),'/brand/logo-horizontal-light.svg');
      }
      const file=[route||'home',width,theme].join('-')+'.jpg';
      await page.screenshot({path:path.join(output,file),quality:90,fullPage:true});
      items.push('<li><a href="'+file+'">'+name+' · '+width+' × '+height+' 视口 · '+(theme==='light'?'浅色':'深色')+' · 整页原图</a></li>');
    }
    await page.close();
  }
  await writeFile(path.join(output,'index.html'),'<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>第二轮整页原图</title><h1>第二轮整页原图</h1><ul>'+items.join('')+'</ul></html>');
}finally{await browser.close();}
