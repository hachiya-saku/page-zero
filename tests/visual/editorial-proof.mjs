import assert from 'node:assert/strict';
import path from 'node:path';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium} from '@playwright/test';

const [baseURL,folder]=process.argv.slice(2);
await mkdir(folder,{recursive:true});
const browser=await chromium.launch({channel:'chrome'});
const links=[];
try {
  for (const [width,height] of [[1440,900],[1920,1080],[390,844]]) {
    for (const colorScheme of ['light','dark']) {
      const page=await browser.newPage({baseURL,viewport:{width,height},colorScheme,reducedMotion:'reduce'});
      for (const route of ['friends','about']) {
        assert.equal((await page.goto('/'+route+'/')).status(),200);
        await page.evaluate(async()=>{
          for(const img of document.querySelectorAll('main img')) img.loading='eager';
          await Promise.all([...document.querySelectorAll('main img')].map(img=>img.decode()));
          await document.fonts.ready;
        });
        const dimensions=await page.locator('.green-band').evaluate(el=>{
          const r=el.getBoundingClientRect();
          return [r.left,r.right,document.documentElement.clientWidth,document.documentElement.scrollWidth,getComputedStyle(el).backgroundColor];
        });
        assert.deepEqual(dimensions,[0,width,width,width,'rgb(52, 72, 60)']);
        if(route==='friends') {
          const groups=page.locator('.friend-group');
          const index=page.locator('.book-lead nav a');
          assert.deepEqual(await groups.locator('h2').allTextContents(),['旧识','来信']);
          assert.equal(await page.locator('.friend-group li').count(),15);
          assert.equal(await index.count(),await groups.count());
          for (let i=0;i<await groups.count();i++) {
            const group=groups.nth(i);
            assert.equal(Number(await index.nth(i).locator('span').innerText()),await group.locator('li').count());
            assert.equal(await group.locator('.entry-number').first().innerText(),'01');
            await index.nth(i).click();
            assert.equal(new URL(page.url()).hash,'#'+await group.getAttribute('id'));
          }
          assert.equal(await page.locator('.letter-disclosures details[open]').count(),0);
          assert.equal(await page.locator('.apply-link').count(),0);
          for(const selector of ['#copy-site','.exchange-template button']) {
            if(selector.includes('template')) {
              await page.locator('.exchange-template summary').focus();
              await page.keyboard.press('Enter');
              assert.match(await page.locator('.exchange-template pre').innerText(),/站点简介/);
            }
            await page.locator(selector).click();
            assert.match(await page.locator('.letter-actions output').innerText(),/已复制|手动复制/);
          }
          await page.goto('/friends/');
        } else {
          assert.equal(await page.locator('main img').count(),2);
          assert.equal(await page.locator('.interest-strip img').count(),0);
          assert.equal(await page.locator('.interest-strip svg').count(),3);
          assert.equal(await page.locator('.final-signature img').getAttribute('src'),'/brand/logo-mark.svg');
          assert.equal(await page.locator('.author-contacts a[href="/rss.xml"]').count(),1);
          if(width===1440) assert.ok((await page.locator('.author-spread figure').boundingBox()).x < (await page.locator('.author-words').boundingBox()).x);
        }
        await page.evaluate(async()=>{
          for(const img of document.querySelectorAll('main img')) {img.loading='eager';await img.decode();}
          await document.fonts.ready;
          scrollTo(0,0);
        });
        const file=[route,width,height,colorScheme].join('-')+'.png';
        await page.screenshot({path:path.join(folder,file),fullPage:true});
        links.push('<li><a href="'+file+'">'+(route==='about'?'关于':'友链')+' · '+width+' × '+height+' · '+(colorScheme==='light'?'浅色':'深色')+'</a></li>');
      }
      await page.close();
    }
  }
  await writeFile(path.join(folder,'index.html'),'<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>最终布局验收</title><h1>最终布局验收</h1><ul>'+links.join('')+'</ul></html>');
  console.log(links.length+' full-page screenshots verified');
} finally {await browser.close();}
