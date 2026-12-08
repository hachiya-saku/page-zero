import assert from 'node:assert/strict';
import path from 'node:path';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium,expect} from '@playwright/test';

const [before,after,empty,output]=process.argv.slice(2);
if (!output) throw Error('Supply before, after and empty preview origins and the evidence directory.');
await mkdir(output,{recursive:true});
const records=[];
const browser=await chromium.launch({channel:process.env.PW_CHANNEL||'chrome',args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
try {
  for(const [width,height,scheme] of [[1440,900,'light'],[1920,1080,'light'],[390,844,'light'],[1440,900,'dark'],[390,844,'dark']]){
    for(const [version,baseURL] of [['D',before],['E',after],['empty',empty]]){
      const page=await browser.newPage({baseURL,viewport:{width,height},colorScheme:scheme,hasTouch:width===390,reducedMotion:'reduce'});
      await page.goto('/footprints/');
      const map=page.locator('.atlas-map');
      await expect(map).toHaveAttribute('data-photos',version==='empty'?'0':'24',{timeout:20000});
      await page.evaluate(()=>document.fonts.ready);
      const cdp=await page.context().newCDPSession(page);
      await cdp.send('DOM.enable');await cdp.send('CSS.enable');
      const root=(await cdp.send('DOM.getDocument')).root.nodeId;
      const {nodeId}=await cdp.send('DOM.querySelector',{nodeId:root,selector:'h1'});
      const {fonts}=await cdp.send('CSS.getPlatformFontsForNode',{nodeId});
      assert.ok(fonts.length);
      for(const state of version==='empty'?['empty']:['recent','timeline','filtered']){
        if(state==='timeline'){
          await page.getByRole('searchbox').fill('北岸');
          await page.locator('.place-results button').first().click();
          await expect(page.locator('.atlas-timeline li')).toHaveCount(2);
          await expect(map).toHaveAttribute('data-zoom','9');
        }
        if(state==='filtered'){
          await page.getByLabel('日期范围').selectOption('range');
          await page.getByLabel('开始日期').fill('2099-01-01');
          await expect(map).toHaveAttribute('data-photos','0');
          await expect(page.locator('.atlas-side')).toContainText('暂无可定位记录');
        }
        await page.evaluate(()=>window.scrollTo(0,0));
        const m=await page.evaluate(()=>{
          const rect=s=>document.querySelector(s).getBoundingClientRect();
          const map=rect('.atlas-map'),atlas=rect('.atlas'),side=rect('.atlas-side');
          return {top:Math.round(map.top),height:Math.round(map.height),fraction:+(map.width/atlas.width).toFixed(3),
            sideTop:Math.round(side.top),sideHeight:Math.round(side.height),overflow:document.documentElement.scrollWidth-innerWidth};
        });
        if(version!=='D'){
          assert.equal(m.overflow,0);
          if(width===390 && state==='recent') {
            assert.ok(m.sideTop+44<height);
            const covered=await map.evaluate(el=>{
              const zoom=el.querySelector('.maplibregl-ctrl-group').getBoundingClientRect();
              return [...el.querySelectorAll('.atlas-pin')].some(pin=>{
                const r=pin.getBoundingClientRect();
                return r.left<zoom.right && r.right>zoom.left && r.top<zoom.bottom && r.bottom>zoom.top;
              });
            });
            assert.equal(covered,false,'Zoom controls overlap an initial photo marker');
          }
          if(width>390 && state==='recent') assert.ok(m.fraction>=.75 && m.fraction<=.8);
          if(state==='empty') {
            assert.equal(await page.locator('.atlas-side').innerText(),'');
            await expect(page.locator('.atlas-stats')).toContainText('暂无公开记录');
            assert.ok(width!==390 || m.sideHeight===0);
          }
        }
        const file=[version,width,scheme,state].join('-')+'.jpg';
        await page.screenshot({path:path.join(output,file),quality:83});
        records.push({version,width,height,scheme,state,file,m,fonts});
        if(state==='empty'){
          const zoom=await map.getAttribute('data-zoom');
          await page.locator('.maplibregl-ctrl-zoom-in').click();
          await expect.poll(async()=>Number(await map.getAttribute('data-zoom'))).toBeGreaterThan(Number(zoom));
        }
      }
      await page.close();
    }
  }
} finally {await browser.close();}
await writeFile(path.join(output,'measurements.json'),JSON.stringify(records,null,2)+'\n');
const names={recent:'最近新增',timeline:'到访时间轴',filtered:'日期筛选无结果',empty:'空库'};
const sections=records.filter(r=>r.version!=='D').map(r=>{
  const pair=records.filter(v=>v.width===r.width && v.scheme===r.scheme && v.state===r.state);
  return '<section><h2>'+names[r.state]+' · '+r.width+' × '+r.height+' · '+(r.scheme==='light'?'浅色':'深色')+'</h2><div>'+pair.map(v=>'<figure><figcaption>'+(v.version==='D'?'调整前':'本次')+'</figcaption><a href="'+v.file+'"><img loading="lazy" alt="'+names[r.state]+'" src="'+v.file+'"></a></figure>').join('')+'</div></section>';
});
await writeFile(path.join(output,'index.html'),'<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>足迹页验收对照</title><style>body{margin:3vw;font:16px/1.6 system-ui;background:#f5f3ee;color:#252522}h1,h2{font-family:serif}section{border-top:1px solid #ccc}section div{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,32rem),1fr));gap:1em}figure{margin:0}img{width:100%;height:auto}</style><h1>足迹页验收对照</h1><p><a href="/footprints/">足迹预览</a> · <a href="/credits.html">预览照片来源</a></p>'+sections.join('')+'</html>');
console.log(records.length+' captures and measurements verified.');
