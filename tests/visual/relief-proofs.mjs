import assert from 'node:assert/strict';
import path from 'node:path';
import {mkdir,writeFile,copyFile} from 'node:fs/promises';
import {chromium,expect} from '@playwright/test';
import {editions} from '../../src/lib/footprints/cartography/styles.mjs';
import {proofScenes} from '../../src/lib/footprints/cartography/refinements.mjs';

const [baseURL,output]=process.argv.slice(2);
if(!output)throw Error('Supply a populated preview origin and evidence directory');
await mkdir(output,{recursive:true});
const records=[];
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
try{
  for(const [width,height] of [[1440,900],[1920,1080]]){
    const page=await browser.newPage({baseURL,viewport:{width,height},deviceScaleFactor:1,colorScheme:'light',reducedMotion:'reduce'});
    await page.goto('/footprints/?atlas=C&view=fuji');
    const map=page.locator('.atlas-map');
    await expect(map).toHaveAttribute('data-photos','24',{timeout:120000});
    await page.evaluate(()=>document.fonts.ready);
    // Keep map artwork, scale and attribution. Hide floating UI in both prints.
    const chrome='.atlas-legend,.atlas-editions,.maplibregl-ctrl-top-right{visibility:hidden!important}';
    for(const [scene,camera] of Object.entries(proofScenes)){
      await page.getByLabel('地图视角').selectOption(scene);
      let baseline,diameters;
      for(const edition of ['C','C1','C2','C3']){
        await page.getByLabel('候选地图').selectOption(edition);
        await expect(map).toHaveAttribute('data-rendered-style',editions[edition],{timeout:120000});
        await expect.poll(async()=>Math.abs(Number(await map.getAttribute('data-zoom'))-camera.zoom),{timeout:120000}).toBeLessThan(1e-7);
        assert.deepEqual(await page.locator('.atlas-editions [role=status]').allTextContents(),[]);
        const state=await map.evaluate(async el=>{
          await Promise.all([...el.querySelectorAll('.atlas-pin img')].map(i=>i.decode()));
          const rect=el.getBoundingClientRect();
          const pins=[...el.querySelectorAll('.atlas-pin,.atlas-dot')].map(p=>{
            const r=p.getBoundingClientRect();return {name:p.ariaLabel,src:p.querySelector('img')?.getAttribute('src'),count:p.dataset.count,
              x:+(r.left+r.width/2-rect.left).toFixed(2),bottom:+(r.bottom-rect.top).toFixed(2),diameter:r.width};
          }).sort((a,b)=>a.name.localeCompare(b.name));
          return {width:innerWidth,height:innerHeight,container:[rect.x,rect.y,rect.width,rect.height],center:el.dataset.center.split(',').map(Number),
            zoom:Number(el.dataset.zoom),bearing:Number(el.dataset.bearing),pitch:Number(el.dataset.pitch),bounds:JSON.parse(el.dataset.bounds),pins};
        });
        assert.equal(state.width,width);assert.equal(state.height,height);assert.equal(state.bearing,0);assert.equal(state.pitch,0);
        assert.ok(state.center.every((v,i)=>Math.abs(camera.center[i]-v)<1e-7));
        assert.ok(state.pins.some(p=>p.src),'Expected visible review photos');
        const framing={...state,pins:state.pins.map(({diameter,...pin})=>pin)};
        if(baseline)assert.deepEqual(framing,baseline);else baseline=framing;
        if(edition!=='C'){
          const sizes=state.pins.filter(p=>p.src).map(p=>p.diameter);assert.ok(sizes.every(n=>n>=48 && n<=64));
          if(diameters)assert.deepEqual(sizes,diameters);else diameters=sizes;
        }
        const stem=[scene,width,edition].join('-');
        await map.screenshot({path:path.join(output,stem+'-photos.jpg'),quality:91,style:chrome});
        await map.screenshot({path:path.join(output,stem+'-base.jpg'),quality:91,style:chrome+'.atlas-pin,.atlas-dot,.atlas-highlight{visibility:hidden!important}'});
        records.push({edition,scene,...state});
      }
      console.log(width,scene,'verified');
    }
    await page.close();
  }
}finally{await browser.close();}
await writeFile(path.join(output,'camera.json'),JSON.stringify(records,null,2)+'\n');
await copyFile('tests/visual/relief-review.html',path.join(output,'index.html'));
