import assert from 'node:assert/strict';
import path from 'node:path';
import {mkdir, writeFile} from 'node:fs/promises';
import {chromium} from '@playwright/test';

const [before, after, output] = process.argv.slice(2);
if (!before || !after || !output) throw Error('Usage: journal-proof.mjs <old URL> <new URL> <output>');
await mkdir(output, {recursive:true});
const browser = await chromium.launch({channel:process.env.PW_CHANNEL || 'chrome'});
const pairs = [], readings = [];
try {
  for (const [width,height,theme] of [[1440,900,'light'],[1920,1080,'light'],[390,844,'light'],[1440,900,'dark'],[390,844,'dark']]) {
    for (const [route,name] of [['/blog/','目录'],['/blog/sample-0/','文章']]) {
      const figures = [];
      for (const [version,baseURL] of [['before',before],['after',after]]) {
        const page = await browser.newPage({baseURL, viewport:{width,height}, colorScheme:theme, reducedMotion:'reduce'});
        await page.goto(route);
        await page.evaluate(async () => {
          await document.fonts.ready;
          await Promise.all([...document.images].filter(i => i.getBoundingClientRect().top < innerHeight && i.getBoundingClientRect().height).map(i => i.decode()));
        });
        const file = [width, theme, route === '/blog/' ? 'index' : 'reader', version].join('-') + '.jpg';
        await page.screenshot({path:path.join(output,file),quality:85});
        figures.push('<figure><figcaption>'+(version==='after'?'改版后':'改版前')+'</figcaption><a href="'+file+'"><img loading="lazy" src="'+file+'" alt="'+name+'"></a></figure>');
        if (version === 'after') {
          assert.equal(await page.locator('h1').count(),1);
          const sizes = await page.evaluate(() => ({
            overflow:document.documentElement.scrollWidth - innerWidth,
            column:document.querySelector('.reading, #posts').clientWidth
          }));
          assert.equal(sizes.overflow,0);
          const cdp = await page.context().newCDPSession(page);
          await cdp.send('DOM.enable');
          await cdp.send('CSS.enable');
          const {root} = await cdp.send('DOM.getDocument');
          const {nodeId} = await cdp.send('DOM.querySelector',{nodeId:root.nodeId,selector:route === '/blog/' ? '.featured h3 a' : '.reading h1'});
          const {fonts} = await cdp.send('CSS.getPlatformFontsForNode',{nodeId});
          readings.push({route,width,height,theme,...sizes,fonts:fonts.map(f=>f.familyName)});
        }
        await page.close();
      }
      pairs.push('<section><h2>'+name+' · '+width+' × '+height+' · '+(theme==='light'?'浅色':'深色')+'</h2><div>'+figures.join('')+'</div></section>');
    }
  }
  const page = await browser.newPage({baseURL:after, javaScriptEnabled:false});
  await page.goto('/blog/');
  assert.equal(await page.locator('.post-row h3 a:visible').count(),9);
  await page.locator('.post-row h3 a').first().click();
  assert.ok(await page.locator('.prose h2').count());
  await writeFile(path.join(output,'readings.json'),JSON.stringify(readings,null,2)+'\n');
  await writeFile(path.join(output,'index.html'),'<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>博客改版对照</title><style>body{margin:3vw;font:16px/1.6 system-ui;background:#f5f3ee;color:#252522}section{margin-block:2rem}section div{display:grid;grid-template-columns:1fr 1fr;gap:1rem}figure{margin:0}img{max-width:100%;max-height:80vh}@media(max-width:700px){section div{grid-template-columns:1fr}}</style><h1>博客改版对照</h1>'+pairs.join('')+'</html>');
} finally {
  await browser.close();
}
