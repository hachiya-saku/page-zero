import assert from 'node:assert/strict';
import path from 'node:path';
import {mkdir,mkdtemp,cp,readFile,writeFile,rm} from 'node:fs/promises';
import {build,preview} from 'astro';
import {chromium,expect} from '@playwright/test';
import {ingest} from '../../scripts/archive/snapshot.mjs';
import {readPublic} from '../../src/lib/content/public-reader.mjs';

const dir=await mkdtemp(path.resolve('.phase07-')),out=path.join(dir,'dist'),root=path.join(dir,'archive');
const evidence=path.resolve('docs/evidence/phase07');
const site=process.env.PAGE_ZERO_SITE_URL??'http://127.0.0.1:4437';
process.env.PAGE_ZERO_SITE_URL=site;process.env.PAGE_ZERO_ARCHIVE=root;
let browser,server;
try{
  await mkdir(evidence,{recursive:true});
  const result=await ingest(root,{schemaVersion:1,files:[{file:path.resolve('tests/fixtures/covers/camera.webp'),edit:{title:'相机样本',alt:'黑白相机',status:'published'}}]},dir);
  const photo=result.photos[0].id;
  const project={id:'project_notes',slug:'notes',title:'影像手札',summary:'虚构作品 · 把每次拍摄的观察留成一本手记。',description:'从纸上的一行注释开始，把照片、地点与写作连在一起。',stage:'原型',techStack:['TypeScript','Astro'],coverPhotoId:photo,repositoryUrl:null,demoUrl:null,startedOn:'2026-05-01',status:'published'};
  const post={id:'article_notes',slug:'making-notes',title:'手札的第一版',status:'published',summary:null,publishedAt:'2026-06-01T00:00:00Z',tags:[],category:'开发日志',pinned:false,coverPhotoId:null,relatedPlaceIds:[],relatedVisitIds:[],relatedProjectIds:[project.id],photoIds:[],body:'## 记录\n\n一篇虚构的开发日志。'};
  const friend=(id,name,order,group,extra={})=>({id,status:'published',name,description:'虚构友链样本',url:'https://example.org/'+id,avatar:null,group,order,enabled:true,...extra});
  const friends=[friend('note_b','山间信箱',20,'文字'),friend('note_a','沿海书房',10,'文字',{avatar:site+'/samples/unavailable.webp'}),friend('note_c','小幅影集',30,'影像'),friend('note_off','禁用样本站点',2,'文字',{enabled:false}),friend('note_hidden','隐藏样本站点',1,'影像',{status:'hidden'})];
  const entities={projects:[project,{...project,id:'project_plain',slug:'plain',title:'纸上索引',summary:'虚构作品 · 筹备中的索引。',stage:'未发布',coverPhotoId:null,startedOn:null}],articles:[post],friends};
  await ingest(root,{schemaVersion:1,entities},dir);
  await assert.rejects(ingest(root,{schemaVersion:1,entities:{friends:[friend('bad','无效',1,null,{url:'javascript:void(0)'})]}},dir),/url/);
  await writeFile(path.join(root,'public-profile.json'),JSON.stringify({intro:'这是一篇虚构后记，用来预览照片和文字的排版。',interests:'阅读、影像与沿途的观察。',origin:'从一本随身手札开始，慢慢写成这里的章节。',closing:'下一页，留给下一次出发。',photoId:photo,contacts:[{name:'样本主页',url:'https://example.org/'}]}));
  const issuesUrl='https://github.com/fixture-org/separate-inbox/issues/new';
  await writeFile(path.join(root,'link-exchange.json'),JSON.stringify({issuesUrl,email:'editor@example.org'}));
  await build({outDir:out,cacheDir:path.join(dir,'cache'),logLevel:'silent',vite:{define:{'import.meta.env.PUBLIC_IMAGE_BASE_URL':'"/objects"'}}});
  const snapshot=await readPublic(root);
  await cp(path.join(snapshot.site,'photos'),path.join(out,'objects/photos'),{recursive:true});
  const html=await readFile(path.join(out,'friends/index.html'),'utf8');
  for(const value of ['note_off','禁用样本站点','note_hidden','隐藏样本站点'])assert.ok(!html.includes(value));
  const locations=[...(await readFile(path.join(out,'sitemap.xml'),'utf8')).matchAll(/<loc>(.*?)<\/loc>/g)].map(m=>new URL(m[1]).pathname);
  assert.deepEqual(locations,['/','/blog/','/photography/','/footprints/','/projects/','/friends/','/about/']);
  server=await preview({outDir:out,server:{host:'127.0.0.1',port:0},logLevel:'silent'});
  browser=await chromium.launch({channel:process.env.PW_CHANNEL||'chrome'});
  for(const [device,width,height] of [['desktop',1440,900],['mobile',390,844]]){
    const page=await browser.newPage({baseURL:'http://127.0.0.1:'+server.port,viewport:{width,height},hasTouch:device==='mobile',permissions:['clipboard-read','clipboard-write']});
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/samples/unavailable.webp',r=>r.abort());
    await page.goto('/footprints/');
    const map=page.locator('.atlas-map');
    await expect(map).toHaveAttribute('data-photos','0',{timeout:15000});
    await expect(page.locator('.atlas-side')).toBeEmpty();
    await expect(map.locator('.atlas-pin,.atlas-dot')).toHaveCount(0);
    const zoom=Number(await map.getAttribute('data-zoom'));
    await page.locator('.maplibregl-ctrl-zoom-in').click();
    await expect.poll(async()=>Number(await map.getAttribute('data-zoom'))).toBeGreaterThan(zoom);
    await page.goto('/projects/');await expect(page.locator('.project-cover')).toHaveJSProperty('naturalWidth',snapshot.view.photos[0].image.variants.medium.width);
    await expect(page.locator('#project-project_plain')).toContainText('未发布');
    await expect(page.locator('.project-links a')).toHaveCount(0);
    await page.locator('.project-logs summary').first().click();
    await page.getByRole('link',{name:post.title}).click();
    await page.getByRole('link',{name:project.title,exact:true}).click();await expect(page).toHaveURL(/projects\/#project-project_notes$/);
    for(const section of ['projects','friends','about']){
      await page.goto('/'+section+'/');
      await expect(page.locator('.paper-footer nav')).toHaveCount(0);
      await expect(page.locator('.paper-footer a[href="/rss.xml"]')).toHaveCount(1);
      assert.deepEqual(await page.locator('.desktop-nav a').evaluateAll(links=>links.map(a=>a.pathname)),locations);
      if(section==='friends'){
        assert.deepEqual(await page.locator('.friend-group strong').allTextContents(),['沿海书房','山间信箱','小幅影集']);
        await expect(page.locator('.friend-avatar img')).toBeHidden();
        await expect(page.locator('.friend-avatar').first()).toHaveText('沿');
        await expect(page.locator('.friend-group a').first()).toHaveAttribute('rel','noopener noreferrer');
        await page.getByRole('button',{name:'复制友链信息'}).click();
        await expect(page.locator('output')).toHaveText('已复制');assert.equal((await page.evaluate(()=>navigator.clipboard.readText())).replaceAll('\r\n','\n'),'名称：第零页\n简介：所见，所想，和未完的故事。\n网址：'+site+'\n头像：'+new URL('/brand/page-zero-mark.webp',site).href);
        await expect(page.getByRole('link',{name:/GitHub Issues/})).toHaveAttribute('href',issuesUrl);
        await expect(page.getByRole('link',{name:/邮件申请/})).toHaveAttribute('href',/^mailto:editor@example\.org\?/);
        await page.locator('.exchange-template summary').click();
        await page.getByRole('button',{name:'复制申请模板'}).click();
        assert.equal((await page.evaluate(()=>navigator.clipboard.readText())).replaceAll('\r\n','\n'),'站点名称：\n站点地址：\n站点头像：\n站点简介：');
        const layout=await page.locator('.exchange-columns > section').evaluateAll(nodes=>nodes.map(n=>({x:n.offsetLeft,y:n.offsetTop})));
        assert.equal(layout[0].x===layout[1].x,device==='mobile');
        const exchangeEvidence=path.resolve('docs/evidence/phase075g-exchange');
        await mkdir(exchangeEvidence,{recursive:true});
        await page.locator('.exchange').screenshot({path:path.join(exchangeEvidence,device+'.jpg'),quality:85});
      }
      if(section==='about'){
        await expect(page.locator('.epilogue-intro img')).toBeVisible();await expect(page.getByRole('link',{name:'样本主页'})).toHaveCount(1);
        assert.deepEqual(await page.locator('.chapter-index a').evaluateAll(links=>links.map(a=>a.pathname)),locations);
      }
      await page.evaluate(()=>scrollTo(0,0));await page.screenshot({path:path.join(evidence,device+'-'+section+'.jpg'),quality:85});
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
    }
    assert.deepEqual(errors,[]);await page.close();
  }
  if(process.env.PAGE_ZERO_REVIEW_OUT)await cp(out,process.env.PAGE_ZERO_REVIEW_OUT,{recursive:true,errorOnExist:true,force:false});
  console.log('PASS: two projects, linked journal, three visible friends, disabled and hidden records, copy, avatar fallback, epilogue, sitemap and seven-page navigation; desktop + mobile.');
}finally{await browser?.close();await server?.stop();await rm(dir,{recursive:true,force:true});}
