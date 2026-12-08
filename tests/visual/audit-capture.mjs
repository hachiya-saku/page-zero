import assert from 'node:assert/strict';
import path from 'node:path';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium} from '@playwright/test';
const [baseURL,output]=process.argv.slice(2);
if(!baseURL||!output)throw Error('node tests/visual/audit-capture.mjs <preview-url> <output>');
await mkdir(output,{recursive:true});
const browser=await chromium.launch({channel:process.env.PW_CHANNEL||'chrome',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const routes={home:'/',journal:'/blog/',article:'/blog/sample-0/',gallery:'/photography/',atlas:'/footprints/',projects:'/projects/',friends:'/friends/',about:'/about/'};
const rows=[],fonts=[],errors=[];
try{
 for(const [width,height,scheme] of [[1440,900,'light'],[1920,1080,'light'],[390,844,'light'],[1440,900,'dark'],[390,844,'dark']]){
  const page=await browser.newPage({baseURL,viewport:{width,height},hasTouch:width===390,colorScheme:scheme,reducedMotion:'reduce'});
  const cdp=await page.context().newCDPSession(page);
  await cdp.send('DOM.enable');await cdp.send('CSS.enable');
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{if(location.pathname==='/'){const random=Math.random;let picked=false;Math.random=()=>{if(picked)return random();picked=true;return Number(location.hash.slice(1)||0)/5+.01;};}});
  const shot=name=>page.screenshot({path:path.join(output,width+'-'+scheme+'-'+name+'.jpg'),quality:82});
  async function ready(){
    await page.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].filter(i=>i.getBoundingClientRect().top<innerHeight).map(i=>i.decode().catch(()=>{})));});
  }
  for(const [name,url] of Object.entries(routes)){
   await page.goto(url);
   if(name==='atlas')await page.locator('.atlas-map[data-photos="24"]').waitFor();
   if(name==='gallery')await page.locator('.masonry a[style*="absolute"]').first().waitFor();
   if(name==='home')await page.locator('.cover-media > img').waitFor();
   await ready();await shot(name);
   const geometry=await page.evaluate(()=>{
    const rect=s=>{const el=document.querySelector(s);if(!el)return null;const r=el.getBoundingClientRect();return {x:Math.round(r.x),y:Math.round(r.y),width:Math.round(r.width),height:Math.round(r.height),size:getComputedStyle(el).fontSize};};
    const visible=e=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0&&r.bottom>0&&r.top<innerHeight;};
    const truncated=[...document.querySelectorAll('p,h1,h2,h3,small,label,summary,button,a')].filter(e=>visible(e)&&e.clientWidth>0&&e.scrollWidth>e.clientWidth+2).map(e=>e.textContent.trim().slice(0,36));
    const smallControls=[...document.querySelectorAll('a,button,input,select,summary')].filter(e=>visible(e)&&!e.closest('p')&&(e.getBoundingClientRect().height<24||e.getBoundingClientRect().width<24)).map(e=>(e.ariaLabel||e.textContent||e.type).trim().slice(0,25));
    const images=[...document.images].filter(visible);
    const distorted=images.filter(i=>i.naturalWidth && getComputedStyle(i).objectFit==='fill' && Math.abs(i.getBoundingClientRect().width/i.getBoundingClientRect().height/(i.naturalWidth/i.naturalHeight)-1)>.04).map(i=>i.alt);
    return {overflow:document.documentElement.scrollWidth-innerWidth,header:rect('.mast'),title:rect('h1'),chapter:rect('.section-top'),map:rect('.atlas-map'),side:rect('.atlas-side'),article:rect('.reading'),truncated,smallControls,distorted,broken:images.filter(i=>!i.naturalWidth).map(i=>i.alt)};
   });
   rows.push({width,height,scheme,name,...geometry});
   if(scheme==='light'){
    const root=(await cdp.send('DOM.getDocument')).root.nodeId;
    for(const selector of ['.brand strong','h1','.section-heading p','.desktop-nav a','.post-row p','.reading .prose p','.atlas-stats dt','.gallery-filters summary','.project-lead','.friend-group strong','.epilogue-intro p']){
     const {nodeId}=await cdp.send('DOM.querySelector',{nodeId:root,selector});
     if(nodeId){const used=await cdp.send('CSS.getPlatformFontsForNode',{nodeId});if(used.fonts.length)fonts.push({width,name,selector,fonts:used.fonts});}
    }
   }
   if(name==='gallery'){
    for(const [key,title] of [['portrait','宇航员肖像'],['landscape','洞窟天光']]){
     await page.getByRole('link',{name:'查看 '+title,exact:true}).click();
     await page.getByRole('dialog').waitFor();await ready();await shot(key);
     await page.keyboard.press('Escape');
    }
   }
   if(name==='atlas' && scheme==='light'){
    await page.getByRole('searchbox').fill('北岸');await page.locator('.place-results button').first().click();
    await page.locator('.atlas-timeline li').first().waitFor();await page.locator('.atlas').scrollIntoViewIfNeeded();await shot('timeline');
   }
  }
  if(scheme==='light' && width===1440){
   for(let i=0;i<5;i++){await page.goto('/#'+i);await page.reload();await page.locator('.cover-media > img').waitFor();await ready();await shot('cover-'+(i+1));}
  }
  await page.close();
 }
 assert.deepEqual(errors,[]);
 await writeFile(path.join(output,'measurements.json'),JSON.stringify({browser:browser.version(),rows,fonts},null,2));
}finally{await browser.close();}
