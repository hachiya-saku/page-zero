import assert from 'node:assert/strict';
import path from 'node:path';
import {mkdir, writeFile} from 'node:fs/promises';
import {chromium, expect} from '@playwright/test';

const [before, after, output]=process.argv.slice(2);
if (!output) throw Error('Supply the C and D audit preview URLs and an evidence directory.');
await mkdir(output,{recursive:true});
const browser=await chromium.launch({channel:process.env.PW_CHANNEL || 'chrome'});
const records=[], comparisons=[];
const views=[[1440,900,'light'],[1920,1080,'light'],[390,844,'light'],[1440,900,'dark'],[390,844,'dark']];
const samples=[['gallery','摄影'],['filters','设备筛选'],['wide','洞窟天光'],['tall','宇航员肖像']];
try {
  for (const [width,height,scheme] of views) {
    for (const [version,baseURL] of [['C',before],['D',after]]) {
      const page=await browser.newPage({baseURL,viewport:{width,height},colorScheme:scheme,hasTouch:width===390,reducedMotion:'reduce'});
      await page.goto('/photography/');
      await expect(page.locator('.masonry a[style]')).toHaveCount(24);
      await page.evaluate(async()=>{
        await document.fonts.ready;
        await Promise.all([...document.querySelectorAll('.masonry img')].filter(i=>i.getBoundingClientRect().top<innerHeight).map(i=>i.decode()));
      });
      const cdp=await page.context().newCDPSession(page);
      await cdp.send('DOM.enable');
      await cdp.send('CSS.enable');
      for (const [state,title] of samples) {
        const details=page.locator('.gallery-filters details').filter({has:page.locator('summary',{hasText:'设备'})});
        const dialog=page.getByRole('dialog');
        const isPhoto=!['gallery','filters'].includes(state);
        if (state==='filters') await details.locator('summary').click();
        if (isPhoto) {
          await page.getByRole('link',{name:'查看 '+title,exact:true}).click();
          await expect(dialog).toHaveClass(new RegExp(state));
          await dialog.locator('img').evaluate(i=>i.decode());
        }
        const metrics=await page.evaluate(()=>{
          const find=s=>document.querySelector(s);
          const sheet=find('dialog[open]');
          const plate=sheet?.querySelector('.photo-plate');
          const spread=sheet?.querySelector('.photo-spread');
          const bounds=e=>e.getBoundingClientRect();
          const tiles=[...document.querySelectorAll('.masonry a')];
          const widths=[...new Set(tiles.map(e=>Math.round(bounds(e).x)))].sort((a,b)=>a-b);
          const visibleImages=[...document.querySelectorAll('.masonry img')].filter(i=>bounds(i).top<innerHeight && bounds(i).bottom>0);
          const popup=find('.gallery-filters details[open] fieldset');
          return {overflow:document.documentElement.scrollWidth-innerWidth,columns:widths.length,
            gap:Math.round(widths[1]-widths[0]-bounds(tiles[0]).width),
            distorted:visibleImages.filter(i=>Math.abs(bounds(i).width/bounds(i).height/(i.width ? Number(i.getAttribute('width'))/Number(i.getAttribute('height')):1)-1)>.025).length,
            popupFits:!popup || (bounds(popup).left>=0 && bounds(popup).right<=innerWidth+1),
            sheetOverflow:sheet?sheet.scrollWidth-sheet.clientWidth:0, imageFit:plate?getComputedStyle(plate.querySelector('img')).objectFit:null,
            imageInset:plate?parseFloat(getComputedStyle(plate).paddingLeft):null,
            photoFraction:plate?Number((bounds(plate).width/bounds(spread).width).toFixed(2)):null};
        });
        const selector=isPhoto?'.photo-details h2':state==='filters'?'.gallery-filters summary':'h1';
        const root=(await cdp.send('DOM.getDocument')).root.nodeId;
        const {nodeId}=await cdp.send('DOM.querySelector',{nodeId:root,selector});
        const {fonts}=await cdp.send('CSS.getPlatformFontsForNode',{nodeId});
        assert.ok(fonts.length);
        if (version==='D') {
          assert.equal(metrics.overflow,0);assert.equal(metrics.sheetOverflow,0);assert.equal(metrics.distorted,0);
          assert.ok(metrics.popupFits);assert.equal(metrics.columns,width===390?2:4);
          if(isPhoto) {
            assert.equal(metrics.imageFit,'contain');assert.ok(metrics.imageInset>=16);
            assert.equal(metrics.photoFraction,width===390?1:({wide:.7,tall:.5,square:.6})[state]);
          }
        }
        const file=version+'-'+width+'-'+scheme+'-'+state+'.jpg';
        await page.screenshot({path:path.join(output,file),quality:82});
        records.push({version,width,height,scheme,state,metrics,fonts});
        if(version==='D') comparisons.push({width,height,scheme,title,file});
        if (isPhoto) await dialog.getByRole('button',{name:'关闭'}).click();
        if (state==='filters') await page.keyboard.press('Escape');
      }
      await page.close();
    }
  }
} finally { await browser.close(); }
await writeFile(path.join(output,'measurements.json'),JSON.stringify(records,null,2)+'\n');
const sections=comparisons.map(({width,height,scheme,title,file})=>'<section><h2>'+title+' · '+width+' × '+height+' · '+(scheme==='dark'?'深色':'浅色')+'</h2><div>'+['C','D'].map(v=>'<figure><figcaption>'+v+' · '+(v==='D'?'本次':'调整前')+'</figcaption><a href="'+v+file.slice(1)+'"><img loading="lazy" src="'+v+file.slice(1)+'" alt="'+title+' '+v+'"></a></figure>').join('')+'</div></section>');
await writeFile(path.join(output,'index.html'),'<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>07.5D 摄影对照</title><style>body{margin:3vw;background:#f5f3ee;color:#252522;font:16px/1.6 system-ui}h1,h2{font-family:serif}section{border-top:1px solid #c9c5bb;margin-top:2em}section div{display:grid;grid-template-columns:1fr 1fr;gap:1em}figure{margin:0}img{display:block;width:100%;height:auto}@media(max-width:700px){section div{grid-template-columns:1fr}}</style><h1>07.5D 摄影对照</h1><p><a href="/photography/">打开摄影页</a> · <a href="/credits.html">预览照片来源</a></p>'+sections.join('')+'</html>');
console.log('PASS',comparisons.length,'paired views');
