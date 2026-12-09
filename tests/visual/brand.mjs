import assert from 'node:assert/strict';
import path from 'node:path';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium} from '@playwright/test';

const [baseURL,output]=process.argv.slice(2);
if(!output) throw Error('brand.mjs <preview URL> <evidence directory>');
await mkdir(output,{recursive:true});
const browser=await chromium.launch({channel:process.env.PW_CHANNEL || 'chrome'});
const items=[];
const shot=async (target,file,title)=>{
  await target.screenshot({path:path.join(output,file)});
  items.push('<li><a href="'+file+'">'+title+'</a></li>');
};
try{
  for(const [width,height] of [[1440,900],[390,844],[844,390],[568,320]]){
    const page=await browser.newPage({baseURL,viewport:{width,height},colorScheme:'light'});
    await page.goto('/');
    await page.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].map(i=>i.decode()));});
    const cover=await page.locator('.cover-surface').boundingBox();
    assert.equal(cover.height,height);
    assert.equal(await page.locator('#preface, a[href="#preface"]').count(),0);
    assert.equal(await page.evaluate(()=>document.scrollingElement.scrollHeight),height);
    assert.equal(await page.locator('.cover-note').innerText(),'记录沿途所见，写下心中所想。\n收藏散落在时间里的片刻，\n以及那些尚未写完的故事。');
    const copy=await page.locator('.cover-line').boundingBox();
    const mast=await page.locator('.mast').boundingBox();
    const foot=await page.locator('.cover-foot').boundingBox();
    assert.ok(copy.y>=mast.y+mast.height && copy.y+copy.height<=foot.y,JSON.stringify({width,height,copy,mast,foot}));
    assert.equal(await page.locator('h1').innerText(),'时间自顾向前，\n我拾起沿途的片刻。');
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
    await shot(page,'home-'+width+'.png',width+' × '+height+' · 首页封面');
    if(width>height && width<1000){await page.close();continue;}
    await page.goto('/about/');
    assert.equal(await page.locator('.letter-signature p').innerText(),'翻过这一页，故事还在继续。');
    assert.equal(await page.locator('.letter-signature small').innerText(),'THE STORY CONTINUES.');
    await shot(page.locator('#the-beginning'),'closing-'+width+'.png',width+' · 关于页结语');
    if(width===1440){
      for(const route of ['blog','photography','footprints','projects','friends','about']){
        await page.goto('/'+route+'/');
        assert.equal(await page.locator('.mast .lockup img:visible').getAttribute('alt'),'第零页 · 所见，所想，和未完的故事。');
        assert.ok(!(await page.locator('body').innerText()).includes('一切的开始'));
        if(route==='friends'){
          const text=await page.locator('#copy-site').getAttribute('data-text');
          assert.ok(text.includes('简介：所见，所想，和未完的故事。'));
          assert.ok(text.includes('头像：'+new URL('/brand/logo-mark.svg',baseURL).href));
        }
        assert.equal(await page.locator('.mast .lockup img:visible').getAttribute('src'),'/brand/logo-horizontal.svg');
        assert.equal(await page.locator('link[rel=icon]').getAttribute('href'),'/favicon.svg');
        assert.equal(await page.locator('meta[property="og:site_name"]').getAttribute('content'),'第零页 / PAGE ZERO');
        assert.ok((await page.locator('.desktop-nav li+li').first().evaluate(n=>getComputedStyle(n,'::before').backgroundImage)).includes('linear-gradient'));
      }
      await shot(page.locator('.mast'),'nav-light.png','浅色导航');
      await page.locator('.theme-toggle').click();
      assert.equal(await page.locator('.mast .lockup img:visible').getAttribute('src'),'/brand/logo-horizontal-light.svg');
      await shot(page.locator('.mast'),'nav-dark.png','深色导航');
      await shot(page.locator('#the-beginning'),'closing-dark.png','深色结语');
    }
    await page.close();
  }
  const page=await browser.newPage({baseURL,viewport:{width:800,height:540},colorScheme:'light'});
  await page.goto('/');
  await page.setContent('<style>body{margin:0;font:16px system-ui;color:#292521}section{display:flex;align-items:center;justify-content:space-between;padding:14px 26px;height:88px}section img{width:270px}aside{padding:24px;display:flex;gap:36px;align-items:end}figure{margin:0;text-align:center}figcaption{margin-top:6px}</style><main>'+[
    ['透明画布','repeating-conic-gradient(#ddd 0 25%,white 0 50%) 0 0 / 16px 16px','logo-horizontal'],
    ['纸色','#f5f3ee','logo-horizontal'],['深色','#262622','logo-horizontal-light']
  ].map(([title,bg,logo])=>'<section style="background:'+bg+';color:'+(title==='深色'?'white':'#292521')+'"><span>'+title+'</span><img src="/brand/'+logo+'.svg"></section>').join('')+'<aside>'+[16,32,64].map(n=>'<figure><img src="/favicon.svg" width="'+n+'" height="'+n+'"><figcaption>'+n+'px</figcaption></figure>').join('')+'<figure><img width="90" height="90" src="/apple-touch-icon.png"><figcaption>手机主屏</figcaption></figure></aside></main>');
  await page.evaluate(()=>Promise.all([...document.images].map(i=>i.decode())));
  await shot(page.locator('main'),'brand-assets.png','Logo 透明、浅色、深色及图标尺寸');
  const rss=await page.request.get('/rss.xml');
  assert.ok((await rss.text()).includes('<description>所见，所想，和未完的故事。</description>'));
  await writeFile(path.join(output,'index.html'),'<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>品牌视觉验收</title><h1>品牌视觉验收</h1><ul>'+items.join('')+'</ul></html>');
}finally{await browser.close();}
