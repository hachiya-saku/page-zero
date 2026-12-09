import {mkdir,writeFile} from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import {chromium} from '@playwright/test';

const [before, after, folder] = process.argv.slice(2);
await mkdir(folder,{recursive:true});
const routes = [
  ['home','首页','/'], ['blog','博客列表','/blog/'], ['article','文章详情','/blog/sample-0/'],
  ['gallery','摄影','/photography/'], ['dialog','照片详情','/photography/'],
  ['projects','作品','/projects/'], ['friends','友链','/friends/'], ['about','关于','/about/'],
  ['forest','墨绿摄影栏','/photography/?toolbar=forest'], ['atlas','足迹','/footprints/']
];
const browser = await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
const shots = [];
const modes = [[1440,900,'light'],[1440,900,'dark'],[390,844,'light'],[390,844,'dark']];
try {
  for (const [width,height,scheme] of modes) {
    for (const [key,title,route] of routes) {
      const state = [];
      for (const [version,baseURL] of [['before',before],['after',after]]) {
        if (key==='forest' && version==='before') continue;
        const page = await browser.newPage({baseURL,viewport:{width,height},colorScheme:scheme,reducedMotion:'reduce',hasTouch:width===390});
        try {
          await page.addInitScript(()=>{if(location.pathname==='/') Math.random=()=>0.5;});
          assert.equal((await page.goto(route,{waitUntil:'domcontentloaded'})).status(),200);
          if (key==='home') await page.locator('.cover-media > img').waitFor();
          if (['dialog','gallery','forest'].includes(key)) await page.locator('.masonry a[style*="absolute"]').first().waitFor();
          if (key==='dialog') {
            await page.getByRole('link',{name:'查看 宇航员肖像',exact:true}).click();
            await page.getByRole('dialog').waitFor();
          }
          if (key==='atlas') await page.locator('.atlas-map[data-photos]').waitFor({timeout:90000});
          await page.evaluate(async()=>{
            for (const img of document.images) img.loading='eager';
            await Promise.all([...document.images].map(img=>img.decode().catch(()=>{})));
            await document.fonts.ready;
            if (!document.querySelector('dialog[open]')) scrollTo(0,0);
          });
          const metrics=await page.evaluate(()=>{
            const atlas=document.querySelector('.atlas-map')?.dataset;
            return {overflow:document.documentElement.scrollWidth-innerWidth,
              photo:document.querySelector('.cover-media > img,.photo-dialog .photo-plate img')?.getAttribute('src'),
              map:atlas ? [atlas.center,atlas.zoom,atlas.renderedStyle || 'fallback',atlas.photos] : null,
              tiles:[...document.querySelectorAll('.masonry a')].map(a=>a.getAttribute('href'))};
          });
          assert.ok(metrics.overflow<=1, [key,width,metrics.overflow].join(' '));
          state.push(metrics);
          const file=[key,width,scheme,version].join('-')+'.jpg';
          await page.screenshot({path:path.join(folder,file),fullPage:key!=='dialog',quality:90,animations:'disabled',timeout:60000});
          shots.push({key,title,width,height,scheme,version,file,map:metrics.map});
        } finally { await page.close(); }
      }
      if (state.length===2) assert.deepEqual(state[0],state[1],key+' comparison');
      console.log(width,scheme,key);
    }
  }
  const sections=modes.map(([width,height,scheme])=>{
    const rows=routes.map(([key,title])=>{
      const files=shots.filter(s=>s.width===width && s.scheme===scheme && s.key===key);
      const link=v=>files.filter(s=>s.version===v).map(s=>'<a href="'+s.file+'">查看原图</a>').join('');
      return '<tr><th scope="row">'+title+'</th><td>'+link('before')+'</td><td>'+link('after')+'</td></tr>';
    }).join('');
    return '<section><h2>'+width+' × '+height+' · '+(scheme==='light'?'浅色':'深色')+'</h2><table><tr><th>页面</th><th>改色前</th><th>候选版</th></tr>'+rows+'</table></section>';
  });
  await writeFile(path.join(folder,'index.html'),'<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>全站色彩校样</title><style>body{max-width:68rem;margin:auto;padding:2rem;font:1rem/1.6 system-ui}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(22rem,100%),1fr));gap:2rem}table{width:100%;text-align:left}td,th{padding:.35rem}</style><h1>全站色彩校样</h1><p>页面为整页原图；弹窗按可见视口拍摄。</p><main>'+sections.join('')+'</main></html>');
  await writeFile(path.join(folder,'manifest.json'),JSON.stringify(shots,null,2));
} finally {await browser.close();}
