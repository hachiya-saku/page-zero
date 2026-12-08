import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {writeFile} from 'node:fs/promises';
import {chromium,expect} from '@playwright/test';
import Pbf from 'pbf';
import {paperStyle} from '../../src/lib/footprints/cartography/styles.mjs';

const [baseURL,output,editionUnderTest]=process.argv.slice(2);
const require=createRequire(import.meta.url);
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
const evidence={labels:[],glyphs:[],fallbacks:[]};
try{
  const page=await browser.newPage({baseURL,viewport:{width:1100,height:700}});
  await page.goto('/credits.html');
  await page.addScriptTag({path:require.resolve('maplibre-gl/dist/maplibre-gl.js')});
  for(const [city,center,regex] of [['箱根',[139.045,35.24],'[ぁ-ヿ]'],['台北',[121.53,25.04],'[一-鿿]'],['London',[-.12,51.51],'[a-zA-Z]']]){
    const labels=await page.evaluate(async({style,center})=>{
      const host=document.createElement('div');document.body.replaceChildren(host);host.style.cssText='width:100vw;height:100vh';
      const map=new window.maplibregl.Map({container:host,style,center,zoom:13,localIdeographFontFamily:false});
      try {
        await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('Glyph map timed out')),60000);map.once('idle',()=>{clearTimeout(timer);resolve();});});
        return [...new Set(map.queryRenderedFeatures().filter(f=>f.layer.type==='symbol').map(f=>f.properties.name).filter(Boolean))];
      }finally{map.remove();}
    },{style:paperStyle(editionUnderTest??'B',false),center});
    assert.ok(labels.some(s=>new RegExp(regex).test(s)),city+' rendered names');
    evidence.labels.push({city,labels:labels.filter(s=>new RegExp(regex).test(s)).slice(0,15)});
  }
  // An HTTP success alone cannot establish that the font range contains the glyph.
  for(const ch of '富士山はねカナ東京臺北London'){
    const id=ch.codePointAt(0),start=id&~255;
    const b=await page.request.get('https://tiles.openfreemap.org/fonts/Noto%20Sans%20Regular/'+start+'-'+(start+255)+'.pbf');
    assert.ok(b.ok());
    const ids=[];
    new Pbf(await b.body()).readFields((tag,_,p)=>{
      if(tag===1)p.readMessage((t,__,stack)=>{
        if(t===3)stack.readMessage((field,___,g)=>{if(field===1)ids.push(g.readVarint());},{});
      },{});
    },{});
    assert.ok(ids.includes(id),'Missing glyph '+ch);evidence.glyphs.push(ch);
  }
  await page.close();
  for(const [edition,pattern,text] of [[editionUnderTest??'C','**/terrarium/**','高程暂不可用'],[editionUnderTest??'B','**/planet','在线底图暂不可用']]){
    const page=await browser.newPage({baseURL});
    await page.route(pattern,route=>route.abort());
    await page.goto('/footprints/?atlas='+edition);
    await expect(page.locator('.atlas-editions [role=status]')).toContainText(text,{timeout:60000});
    await expect(page.locator('.atlas-map')).toHaveAttribute('data-photos','24',{timeout:60000});
    await expect.poll(()=>page.locator('.atlas-pin').count()).toBeGreaterThan(0);
    await page.getByRole('searchbox').fill('箱根');await page.locator('.place-results button').first().click();
    await expect(page.locator('.atlas-timeline li')).toHaveCount(2);
    evidence.fallbacks.push(text);await page.close();
  }
  await writeFile(output,JSON.stringify(evidence,null,2)+'\n');
  console.log('PASS: three language regions, actual glyph IDs, DEM and vector failures with timeline and markers.');
}finally{await browser.close();}
