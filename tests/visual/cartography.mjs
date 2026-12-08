import assert from 'node:assert/strict';
import path from 'node:path';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium,expect} from '@playwright/test';

const [baseURL,output]=process.argv.slice(2);
if(!output)throw Error('Supply audit preview origin and evidence directory');
await mkdir(output,{recursive:true});
const browser=await chromium.launch({channel:process.env.PW_CHANNEL||'chrome',args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
const measurements=[],shots=[];
try {
  for(const width of [1440,1920]){
    for(const edition of ['A','B','C']){
      const height=width===1440?900:1080;
      const page=await browser.newPage({baseURL,viewport:{width,height},reducedMotion:'reduce'});
      const map=page.locator('.atlas-map');
      const errors=[];
      const tally={vector:0,font:0,dem:0,metadata:0,bytes:0};
      const cdp=await page.context().newCDPSession(page);
      await cdp.send('Network.enable');
      const external=new Set();
      cdp.on('Network.responseReceived',({requestId,response})=>{
        if(/tiles.openfreemap.org|elevation-tiles-prod/.test(response.url))external.add(requestId);
      });
      cdp.on('Network.loadingFinished',({requestId,encodedDataLength})=>{
        if(external.delete(requestId))tally.bytes+=encodedDataLength;
      });
      page.on('pageerror',e=>errors.push(e.message));
      page.on('requestfailed',r=>{if(r.failure()?.errorText!=='net::ERR_ABORTED')console.log('request failed',r.failure()?.errorText,r.url().slice(0,125));});
      page.on('response',r=>{
        const url=r.url();if(!/tiles.openfreemap.org|elevation-tiles-prod/.test(url))return;
        if(r.status()>=400)console.log('HTTP',r.status(),url.slice(0,140));
        const kind=url.includes('terrarium')?'dem':url.includes('/fonts/')?'font':url.endsWith('.pbf')?'vector':'metadata';
        tally[kind]++;
      });
      async function settled(zoom){
        await expect(map).toHaveAttribute('data-photos','24',{timeout:90000});
        await expect.poll(async()=>Math.abs(Number(await map.getAttribute('data-zoom'))-zoom),{timeout:90000}).toBeLessThan(.01);
        const warning=await page.locator('.atlas-editions [role=status]').allTextContents();assert.deepEqual(warning,[]);
        await page.evaluate(()=>document.fonts.ready);
      }
      async function capture(state){
        const file=[edition,width,state].join('-')+'.jpg';
        await page.screenshot({path:path.join(output,file),quality:85});
        shots.push({edition,width,state,file});
      }
      const start=performance.now();
      await page.goto('/footprints/?atlas='+edition+'&view=region');
      await settled(8.1);
      const regionalMs=Math.round(performance.now()-start);
      await capture('region');
      measurements.push({edition,width,height,regionalMs,regionalRequests:{...tally}});
      for(const [scene,zoom] of [['japan',4.1],['city',12.4],['street',16]]){
        await page.getByLabel('地图视角').selectOption(scene);await settled(zoom);await capture(scene);
      }
      const cluster=map.locator('.atlas-pin span').first();await expect(cluster).toBeVisible();
      await cluster.click();await expect(page.locator('.atlas-stack')).toBeVisible();await capture('cluster');
      await page.getByLabel('收起照片列表').click();
      await page.getByRole('searchbox').fill('箱根');await page.locator('.place-results button').first().click();
      await expect(page.locator('.atlas-timeline li')).toHaveCount(2);await settled(16);await capture('timeline');
      await page.locator('.atlas-side .atlas-thumbs button').first().click();
      await page.getByRole('dialog').locator('.photo-plate img').evaluate(i=>i.decode());await capture('dialog');
      await page.getByRole('dialog').getByLabel('关闭').click();
      const initialCenter=await map.getAttribute('data-center');
      await page.getByLabel('候选地图').selectOption(edition==='A'?'B':'A');
      await page.getByRole('button',{name:'深色主题'}).click();
      await expect(map).toHaveAttribute('data-theme','dark');
      await expect(page.locator('.atlas-side h2')).toContainText('箱根');
      await expect(map).toHaveAttribute('data-center',initialCenter);
      await expect.poll(()=>map.locator('.atlas-pin').count()).toBeGreaterThan(0);
      assert.ok(tally.font>0 && tally.vector>0);if(edition==='C')assert.ok(tally.dem>0);
      assert.deepEqual(errors,[]);await page.close();
      console.log(edition,width,regionalMs,JSON.stringify(tally));
      await writeFile(path.join(output,'metrics.json'),JSON.stringify(measurements,null,2));
    }
  }
}finally{await browser.close();}
const states={region:'富士山、静冈与关东',japan:'日本全境',city:'箱根地区',street:'箱根汤本街区',cluster:'同址照片聚合',timeline:'到访时间轴',dialog:'照片详情'};
const sections=[1440,1920].flatMap(w=>Object.entries(states).map(([key,title])=>'<section><h2>'+title+' · '+w+'</h2><div>'+shots.filter(s=>s.width===w&&s.state===key).map(s=>'<figure><figcaption>'+s.edition+'</figcaption><a href="'+s.file+'"><img loading="lazy" src="'+s.file+'" alt="'+title+' '+s.edition+'"></a></figure>').join('')+'</div></section>'));
await writeFile(path.join(output,'index.html'),'<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>寻迹地图选样</title><style>body{margin:3%;background:#f4f2eb;color:#353932;font:16px/1.6 system-ui}section{border-top:1px solid #ccc}div{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,22rem),1fr));gap:12px}figure{margin:0}img{width:100%}</style><h1>寻迹地图选样</h1><p>交互地图：<a href="/footprints/?atlas=A">A Paper Atlas</a> · <a href="/footprints/?atlas=B">B Detailed Cartography</a> · <a href="/footprints/?atlas=C">C Shaded Relief Atlas</a></p><p>OpenFreeMap · © OpenMapTiles · <a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a> · <a href="https://github.com/tilezen/joerd/blob/master/docs/attribution.md">Mapzen terrain sources</a> · <a href="/credits.html">测试照片来源</a></p>'+sections.join('')+'</html>');
