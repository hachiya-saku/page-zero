import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {chromium} from '@playwright/test';

const [before,after,output]=process.argv.slice(2);
if (!output) throw Error('Usage: closing-proof.mjs <previous URL> <new URL> <output directory>');
await mkdir(output,{recursive:true});
const browser=await chromium.launch({channel:process.env.PW_CHANNEL || 'chrome'});
const sections=[];
try {
  for (const [width,height,theme] of [[1440,900,'light'],[1920,1080,'light'],[390,844,'light'],[1440,900,'dark'],[390,844,'dark']]) {
    const page=await browser.newPage({viewport:{width,height},colorScheme:theme,reducedMotion:'reduce'});
    for (const [route,title] of [['projects','作品'],['friends','友链'],['about','作者后记']]) {
      const figures=[];
      for (const [version,url] of [['before',before],['after',after]]) {
        await page.goto(new URL('/'+route+'/',url).href);
        await page.evaluate(async()=>{
          await document.fonts.ready;
          await Promise.all([...document.images].filter(img=>img.getBoundingClientRect().top<innerHeight && !img.hidden).map(img=>img.decode()));
        });
        assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
        const filename=[route,width,theme,version].join('-')+'.jpg';
        await page.screenshot({path:path.join(output,filename),quality:84});
        figures.push('<figure><figcaption>'+(version==='after'?'本次':'此前')+'</figcaption><a href="'+filename+'"><img loading="lazy" alt="'+title+'" src="'+filename+'"></a></figure>');
      }
      sections.push('<section><h2>'+title+' · '+width+' × '+height+' · '+(theme==='dark'?'深色':'浅色')+'</h2><div>'+figures.join('')+'</div></section>');
    }
    await page.close();
  }
  await writeFile(path.join(output,'index.html'),'<!doctype html><html lang="zh-CN"><title>末三章视觉对照</title><meta charset="utf-8"><meta name="viewport" content="width=device-width"><style>body{margin:3vw;font:16px/1.6 system-ui;background:#f5f3ee;color:#252522}section div{display:grid;grid-template-columns:1fr 1fr;gap:1rem}figure{margin:0}img{max-width:100%;max-height:80vh}@media(max-width:700px){section div{grid-template-columns:1fr}}</style><h1>作品、友链与作者后记</h1>'+sections.join('')+'</html>');
} finally {await browser.close();}
