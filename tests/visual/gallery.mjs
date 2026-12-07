import assert from 'node:assert/strict';
import path from 'node:path';
import { mkdir,mkdtemp,rm,cp,writeFile,readFile } from 'node:fs/promises';
import { build,preview } from 'astro';
import { chromium,expect } from '@playwright/test';
import sharp from 'sharp';
import { ingest } from '../../scripts/archive/snapshot.mjs';
import { readPublic } from '../../src/lib/content/public-reader.mjs';

const dir=await mkdtemp(path.resolve('.phase03-review-'));
const outDir=path.join(dir,'dist'), root=path.join(dir,'archive');
const evidence=path.resolve('docs/evidence/phase03');
process.env.PAGE_ZERO_ARCHIVE=root;
let browser,server;
try {
  await mkdir(evidence,{recursive:true});
  await cp('tests/fixtures/covers',dir,{recursive:true});
  await sharp(path.join(dir,'coffee.webp')).resize(336,336).webp().toFile(path.join(dir,'square.webp'));
  await sharp(path.join(dir,'camera.webp')).resize(64,64).webp().toFile(path.join(dir,'hidden.webp'));
  const names=['rocket','coffee','astronaut','square','camera','hidden'];
  const titles=['发射前','咖啡桌','宇航员肖像','杯中光影','持相机的人','隐藏样图'];
  const {photos}=await ingest(root,{schemaVersion:1,files:names.map((name,i)=>({file:name+'.webp',edit:{
    title:titles[i],alt:titles[i],status:i===5?'hidden':'published',tags:i<2?['夜景']:['日常'],
    quote:i===0?'发射场的灯还亮着。':null,takenAtLocal:i<4?'2026-02-0'+(5-i)+'T12:00:00':null,
    exif:{camera:i<3?'测试相机 A':'新增机型',lens:i<2?'35 mm':null,exposureSeconds:i===0?.004:null},
    ...(i===0?{location:{locationVisibility:'exact',coordinates:{latitude:0,longitude:0},name:'公开测试点'}}:{}),
  }}))},dir);
  const srcDir=path.join(dir,'src');
  await cp('src',srcDir,{recursive:true});
  await writeFile(path.join(srcDir,'pages/test-article.mdx'),'---\nlayout: ../layouts/Lab.astro\ntitle: 摄影引用验收\n---\nimport Photo from "../components/Photo.astro";\n\n<Photo id="'+photos[0].id+'" />\n');
  await build({srcDir,outDir,logLevel:'silent',cacheDir:path.join(dir,'cache'),vite:{define:{'import.meta.env.PUBLIC_IMAGE_BASE_URL':'"/objects"'}}});
  await cp(path.join((await readPublic(root)).site,'photos'),path.join(outDir,'objects/photos'),{recursive:true});
  assert.ok(!(await readFile(path.join(outDir,'photography/index.html'),'utf8')).includes(photos[5].id));
  server=await preview({outDir,logLevel:'silent',server:{host:'127.0.0.1',port:0}});
  const base='http://127.0.0.1:'+server.server.address().port;
  browser=await chromium.launch({channel:process.env.PW_CHANNEL||'chrome'});
  for(const [device,viewport] of Object.entries({desktop:{width:1440,height:900},touch:{width:390,height:844}})) {
    const page=await browser.newPage({viewport,baseURL:base,hasTouch:device==='touch'});
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.goto('/photography/');
    await expect(page.locator('.masonry a')).toHaveCount(5);
    await expect(page.locator('astro-island[ssr]')).toHaveCount(0);
    await page.locator('.masonry img').first().evaluate(img=>img.decode());
    await page.screenshot({path:path.join(evidence,device+'-gallery.jpg'),quality:87});
    const tags=page.locator('details').filter({has:page.locator('summary',{hasText:'标签'})});
    await tags.locator('summary').click(); await tags.getByRole('checkbox',{name:/夜景/}).check();
    await tags.locator('summary').click();
    await expect(page.locator('.masonry a')).toHaveCount(2);
    const trigger=page.locator('.masonry a').first();
    await trigger.scrollIntoViewIfNeeded(); const y=await page.evaluate(()=>scrollY);
    await trigger.click();
    const dialog=page.getByRole('dialog');
    await expect(dialog.getByRole('heading')).toHaveText(titles[0]);
    await expect(dialog).toContainText('1/250 s');
    await page.keyboard.press('ArrowRight');await expect(dialog.getByRole('heading')).toHaveText(titles[1]);
    await expect(dialog.getByRole('button',{name:'下一张'})).toBeDisabled();
    await page.keyboard.press('Escape');await expect(dialog).toHaveCount(0);
    await expect(trigger).toBeFocused();assert.equal(await page.evaluate(()=>scrollY),y);
    await expect(page.locator('.masonry a')).toHaveCount(2);
    await page.getByRole('button',{name:'重置筛选'}).click();
    for(const [i,shape] of [[0,'wide'],[2,'tall'],[3,'square']]) {
      await page.getByRole('link',{name:'查看 '+titles[i],exact:true}).click();
      await expect(dialog).toHaveClass(new RegExp(shape));
      await expect(dialog.locator('.photo-plate img')).toHaveCSS('object-fit','contain');
      await dialog.locator('.photo-plate img').evaluate(img=>img.decode());
      assert.equal(await dialog.getByRole('link',{name:'查看足迹'}).count(),i===0?1:0);
      await page.screenshot({path:path.join(evidence,device+'-'+shape+'.jpg'),quality:87});
      if(i===0) {
        await dialog.getByRole('button',{name:'全屏欣赏'}).click();
        await expect(dialog).toHaveClass(/immersive/);
        await dialog.getByRole('button',{name:'退出全屏'}).click();
      }
      await dialog.getByRole('button',{name:'关闭'}).click();
    }
    const articleResponse=await page.goto('/test-article/');
    assert.ok(await page.locator('.inline-photo').count(), 'Article HTTP '+articleResponse.status()+': '+(await page.locator('body').innerText()).slice(0,350));
    await expect(page.locator('.inline-photo')).toHaveAccessibleName('查看 '+titles[0]);
    await page.getByRole('link',{name:'查看 '+titles[0]}).click();
    await expect(dialog.getByRole('heading')).toHaveText(titles[0]);
    await expect(dialog.getByRole('button',{name:'下一张'})).toBeDisabled();
    await dialog.getByRole('link',{name:'分享链接'}).click();
    await expect(page).toHaveTitle(titles[0]+' · 第零页');
    await page.getByRole('link',{name:'查看足迹'}).click();
    await expect(page.locator('.public-location:target')).toContainText('0, 0');
    for(const id of [photos[5].id,'does-not-exist']) {
      const response=await page.goto('/photography/'+id+'/');
      assert.equal(response.status(),404);
      await expect(page.getByRole('heading',{name:'页面不可用'})).toBeVisible();
    }
    assert.deepEqual(errors,[]);await page.close();
  }
  if(process.env.PAGE_ZERO_REVIEW_OUT) await cp(outDir,process.env.PAGE_ZERO_REVIEW_OUT,{recursive:true,force:false,errorOnExist:true});
  console.log('PASS: 5 public + 1 hidden, both viewports, gallery/MDX/share, focus, scroll, fullscreen, location, 404.');
} finally {
  await browser?.close(); await server?.stop(); await rm(dir,{recursive:true,force:true});
}
