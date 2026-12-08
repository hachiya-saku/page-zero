import path from 'node:path';
import {mkdir,mkdtemp,readFile,writeFile,cp,rm} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {build,preview} from 'astro';
import {chromium,expect} from '@playwright/test';
import {ingest} from '../../scripts/archive/snapshot.mjs';
import {readPublic} from '../../src/lib/content/public-reader.mjs';
const dir=await mkdtemp(path.resolve('.phase06-')),root=path.join(dir,'archive'),out=path.join(dir,'dist'),evidence=path.resolve('docs/evidence/phase06');
process.env.PAGE_ZERO_ARCHIVE=root;
process.env.PAGE_ZERO_SITE_URL??='http://127.0.0.1:4426';
const cli=(...args)=>execFileSync(process.execPath,['scripts/archive/cli.mjs',...args],{encoding:'utf8'}).trim();
let browser,server;
try{
  await mkdir(evidence,{recursive:true});
  const status='published',place={id:'place_demo',name:'河口样本',status,countryCode:null,city:null,coordinates:{latitude:35,longitude:138},locationVisibility:'exact',publicCoordinates:null};
  const visit={id:'visit_demo',placeId:place.id,visitedOn:'2026-01-01',endedOn:null,note:'样本到访',status};
  const project={id:'project_demo',slug:'lens-demo',title:'镜头记录实验',summary:'虚构关联作品',description:null,stage:'prototype',techStack:[],repositoryUrl:null,demoUrl:null,startedOn:null,coverPhotoId:null,status};
  const {photos}=await ingest(root,{schemaVersion:1,entities:{places:[place],visits:[visit],projects:[project]},files:['camera','rocket'].map((n,i)=>({file:path.resolve('tests/fixtures/covers/'+n+'.webp'),edit:{title:i?'发射架':'观察相机',alt:i?'测试火箭':'测试相机',quote:'日光漫过河岸。',tags:['观测'],location:{locationVisibility:'exact',source:'manual',coordinates:{longitude:138,latitude:35}},status}}))},dir);
  const [a,b]=photos.map(p=>p.id);
  const sourceView=(await readPublic(root)).view;
  const external=process.env.PAGE_ZERO_SITE_URL+'/objects/'+sourceView.photos[0].image.variants.medium.path;
  async function article(slug,title,fields,body){
    const file=path.join(dir,slug+'.md');
    await writeFile(file,'---\n'+JSON.stringify({id:'post_'+slug,slug,title,status,publishedAt:'2026-12-01T08:00:00Z',...fields})+'\n---\n'+body);
    cli('article',file);
  }
  await article('optics','用一束光校准镜头',{pinned:true,summary:'虚构技术文 · 从光程差到一段可复算的代码。',category:'技术',tags:['成像'],relatedProjectIds:[project.id]},
    ['## 光程差','','将波长记作 $\\lambda$，相位差为 $2\\pi d/\\lambda$。','','## 计算记录','','~~~js','const phase = 2 * Math.PI;','~~~','','<PhotoGallery ids="'+a+' '+b+'" showQuote={true} width="85%" />'].join('\n'));
  await article('estuary','河口观察手记',{summary:'虚构游记 · 一次沿河观察的记录。',category:'游记',tags:['海岸'],coverPhotoId:a,relatedPlaceIds:[place.id],relatedVisitIds:[visit.id]},
    ['## 到达河口','','午后在沙洲停留，水位标尺露出一格。','','<Photo id="'+b+'" align="right" width="70%" />','','## 回程','','<ExternalImage src="'+external+'" alt="河岸外部示意图" width="60%" align="left" />'].join('\n'));
  await article('draft-marker','私稿不可见',{status:'draft'},'私稿正文标记');
  const extra=Array.from({length:7},(_,i)=>({id:'note_'+i,slug:'note-'+i,title:'样本短记 '+(i+1),status,publishedAt:'2025-01-01T00:00:00Z',summary:null,tags:[],category:'短记',coverPhotoId:null,pinned:false,photoIds:[],relatedPlaceIds:[],relatedVisitIds:[],relatedProjectIds:[]}));
  await ingest(root,{schemaVersion:1,entities:{articles:extra}},dir);
  await assert.rejects(ingest(root,{schemaVersion:1,edits:[{id:a,edit:{status:'hidden'}}]},dir),/nonpublic/);
  await assert.rejects(ingest(root,{schemaVersion:1,remove:[b]},dir),/referenced/);
  const buildAt=async base=>build({outDir:out,cacheDir:path.join(dir,'cache'),logLevel:'silent',vite:{define:{'import.meta.env.PUBLIC_IMAGE_BASE_URL':JSON.stringify(base)}}});
  await buildAt('https://assets.example');
  assert.ok((await readFile(path.join(out,'blog/optics/index.html'),'utf8')).includes('https://assets.example/photos/'));
  await buildAt('/objects');
  await cp(path.join((await readPublic(root)).site,'photos'),path.join(out,'objects/photos'),{recursive:true});
  await cp(cli('pick'),path.join(out,'picker.html'));
  for(const f of ['blog/index.html','rss.xml']){
    const html=await readFile(path.join(out,f),'utf8');assert.ok(!html.includes('私稿')&&!html.includes('draft-marker'));
  }
  const rss=await readFile(path.join(out,'rss.xml'),'utf8');assert.ok(rss.includes(process.env.PAGE_ZERO_SITE_URL+'/blog/optics/'));
  server=await preview({outDir:out,server:{host:'127.0.0.1',port:0},logLevel:'silent'});
  browser=await chromium.launch({channel:process.env.PW_CHANNEL||'chrome'});
  for(const [device,width,height] of [['desktop',1440,900],['mobile',390,844]]){
    const page=await browser.newPage({baseURL:'http://127.0.0.1:'+server.port,viewport:{width,height},hasTouch:device==='mobile',permissions:['clipboard-read','clipboard-write']});
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.route(external,r=>r.fulfill({path:'tests/fixtures/covers/rocket.webp',contentType:'image/webp'}));
    await page.goto('/blog/');await expect(page.locator('.post-row:visible')).toHaveCount(8);
    await page.getByRole('button',{name:'下一页'}).click();await expect(page.locator('.post-row:visible')).toHaveCount(1);
    await page.goBack();await expect(page.locator('.post-row:visible')).toHaveCount(8);
    if(device==='mobile')await page.getByText('检索与归档',{exact:true}).click();
    await page.getByRole('searchbox').fill('水位标尺');await page.getByRole('button',{name:'#海岸',exact:true}).click();await expect(page.locator('.post-row:visible')).toHaveCount(1);
    await expect(page.getByRole('button',{name:'#海岸'})).toHaveAttribute('aria-pressed','true');
    await page.locator('.month-index summary').click();await page.locator('[data-facet="month"][value="2026-12"]').click();
    await page.locator('[data-facet="category"][value="游记"]').click();
    await page.reload();await expect(page.locator('.post-row:visible')).toHaveCount(1);
    if(device==='mobile')await page.getByText('检索与归档',{exact:true}).click();
    await expect(page.locator('[data-facet="category"][value="游记"]')).toHaveAttribute('aria-pressed','true');
    await page.getByRole('searchbox').fill('不存在');await expect(page.getByText('没有符合条件的文章。')).toBeVisible();
    await page.getByRole('button',{name:'清除条件'}).click();await expect(page.locator('.post-row:visible')).toHaveCount(8);
    await page.evaluate(()=>scrollTo(0,0));await page.screenshot({path:path.join(evidence,device+'-list.jpg'),quality:85});
    await page.getByRole('link',{name:'用一束光校准镜头',exact:true}).click();
    await expect(page.locator('.katex').first()).toBeVisible();
    if(device==='mobile')await page.getByText('文章目录',{exact:true}).click();
    await page.locator('.reading-toc a').last().click();await expect(page.locator('.reading-toc a').last()).toHaveAttribute('aria-current','location');
    await page.getByRole('button',{name:'复制代码'}).click();await expect(page.getByRole('button',{name:'已复制'})).toBeVisible();assert.match(await page.evaluate(()=>navigator.clipboard.readText()),/Math.PI/);
    await page.locator('.article-photos a').first().click();await expect(page.getByRole('dialog')).toBeVisible();await page.keyboard.press('Escape');
    await page.locator('.reading header').scrollIntoViewIfNeeded();await page.screenshot({path:path.join(evidence,device+'-article.jpg'),quality:85});
    await page.goto('/blog/estuary/');await expect(page.locator('.reading-cover')).toHaveCount(1);
    await expect(page.locator('[href*="visit=visit_demo"]')).toHaveCount(1);
    await page.getByRole('button',{name:'预览 河岸外部示意图'}).click();await expect(page.getByRole('dialog')).toBeVisible();await page.keyboard.press('Escape');
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
    await page.goto('/picker.html');await page.getByRole('searchbox').fill('观测');await page.getByRole('checkbox').first().check();
    await expect(page.locator('textarea')).toHaveValue(/<Photo id=/);await page.getByRole('checkbox').last().check();await expect(page.locator('textarea')).toHaveValue(/<PhotoGallery ids=/);
    assert.deepEqual(errors,[]);await page.close();
  }
  if(process.env.PAGE_ZERO_REVIEW_OUT)await cp(out,process.env.PAGE_ZERO_REVIEW_OUT,{recursive:true,errorOnExist:true,force:false});
  console.log('PASS: 9 public articles, 1 draft, desktop and mobile, picker, RSS, protected references and two image origins.');
}finally{await browser?.close();await server?.stop();await rm(dir,{recursive:true,force:true});}
