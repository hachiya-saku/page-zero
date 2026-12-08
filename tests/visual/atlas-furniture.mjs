import assert from 'node:assert/strict';
import path from 'node:path';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium,expect as baseExpect} from '@playwright/test';
const expect=baseExpect.configure({timeout:90000});
const [baseURL,output]=process.argv.slice(2);
await mkdir(output,{recursive:true});
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
const shots=[],metrics=[];
try{
  for(const [width,height] of [[1440,900],[1920,1080],[390,844]]){
    const mobile=width===390;
    const page=await browser.newPage({baseURL,viewport:{width,height},hasTouch:mobile,reducedMotion:'reduce'});
    const map=page.locator('.atlas-map');
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.goto('/footprints/');
    await expect(map).toHaveAttribute('data-rendered-style','清透纸感');
    await expect(map).toHaveAttribute('data-photos','24');
    await expect(page.getByLabel('候选地图')).toHaveCount(0);
    await page.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.querySelectorAll('.atlas-pin img,.atlas-recent img')].filter(i=>i.complete).map(i=>i.decode()));});
    async function shot(name,title,el=page){
      const file=width+'-'+name+'.jpg';await el.screenshot({path:path.join(output,file),quality:87});shots.push({width,file,title});
    }
    await shot('light','完整浅色足迹页');
    if(width===1440){
      await shot('legend','凡例',page.locator('.atlas-legend'));
      await shot('ruler','比例尺与指北针',page.locator('.atlas-marginalia'));
      await shot('recent','最近新增',page.locator('.atlas-side'));
      const heading=page.locator('.atlas-side-heading'),top=(await heading.boundingBox()).y;
      const list=page.locator('.record-scroll');await list.focus();await page.keyboard.press('PageDown');
      await expect.poll(()=>list.evaluate(el=>el.scrollTop)).toBeGreaterThan(0);
      assert.equal((await heading.boundingBox()).y,top);await list.evaluate(el=>el.scrollTo(0,0));
      const box=page.getByLabel('照片气泡');await box.focus();await page.keyboard.press('Space');await expect(map.locator('.atlas-pin')).toHaveCount(0);
      await page.keyboard.press('Space');await expect.poll(()=>map.locator('.atlas-pin').count()).toBeGreaterThan(0);
      await page.locator('.atlas-legend summary').focus();await page.keyboard.press('Enter');await expect(box).toBeHidden();await page.keyboard.press('Enter');
      const prev=await page.locator('.atlas-ruler').innerText();
      await page.locator('.maplibregl-ctrl-zoom-in').click();await expect.poll(()=>page.locator('.atlas-ruler').innerText()).not.toBe(prev);
      await map.locator('canvas').focus();await page.keyboard.press('Shift+ArrowRight');
      await expect.poll(async()=>Math.abs(Number(await map.getAttribute('data-bearing')))).toBeGreaterThan(1);
      const angle=Number(await map.getAttribute('data-bearing'));
      await expect(page.locator('.atlas-north svg')).toHaveAttribute('style',new RegExp('rotate\\('+-angle+'deg'));
      await page.getByLabel('恢复正北').click();await expect(map).toHaveAttribute('data-bearing','0');
      metrics.push({width,originalScale:prev,bearing:angle,headerFixed:true});
    }
    await page.getByRole('searchbox').fill('箱根');await page.locator('.place-results button').first().click();
    await expect(page.locator('.atlas-timeline li')).toHaveCount(2);await expect(map).toHaveAttribute('data-zoom','9');
    if(mobile)await page.getByLabel('展开抽屉').click();
    await shot('timeline','选中地点与到访时间轴');
    await page.locator('.atlas-thumbs button').first().click();
    await page.getByRole('dialog').locator('.photo-plate img').evaluate(img=>img.decode());await shot('photo','选中照片');
    await page.getByRole('dialog').getByRole('button',{name:'关闭'}).click();
    await page.getByRole('button',{name:'最近新增',exact:true}).click();await page.getByLabel('查看全部足迹').click();
    await page.getByRole('button',{name:'深色主题'}).click();await expect(map).toHaveAttribute('data-theme','dark');
    await expect.poll(()=>map.locator('.atlas-pin').count()).toBeGreaterThan(0);await shot('dark','深色足迹页');
    if(width===1440){
      await page.getByLabel('日期范围').selectOption('range');await page.getByLabel('开始日期').fill('2099-01-01');
      await expect(map).toHaveAttribute('data-photos','0');await page.getByLabel('查看全部足迹').click();
      await expect(map).toHaveAttribute('data-center','0,15');
      const [[west],[east]]=JSON.parse(await map.getAttribute('data-bounds'));
      assert.ok(east-west>350,'Expected world overview');
    }
    assert.deepEqual(errors,[]);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);await page.close();
    console.log('PASS',width);
  }
}finally{await browser.close();}
await writeFile(path.join(output,'checks.json'),JSON.stringify(metrics,null,2));
const items=shots.map(s=>'<figure><figcaption>'+s.title+' · '+s.width+'px</figcaption><a href="'+s.file+'"><img loading="lazy" src="'+s.file+'" alt="'+s.title+'"></a></figure>');
await writeFile(path.join(output,'index.html'),'<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>C1 足迹页验收</title><style>body{margin:3vw;background:#f7f5ef;color:#354139;font:16px/1.6 system-ui}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,32rem),1fr));gap:20px}figure{margin:0}img{max-width:100%;max-height:640px}</style><h1>C1 足迹页验收</h1><p><a href="/footprints/">打开互动地图</a> · <a href="/credits.html">预览照片来源</a></p><main>'+items.join('')+'</main></html>');
