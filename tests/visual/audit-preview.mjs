import path from 'node:path';
import os from 'node:os';
import {mkdtemp,mkdir,readFile,writeFile,cp,rm} from 'node:fs/promises';
import {build} from 'astro';
import {auditLibrary} from './audit-library.mjs';
const [cache,target]=process.argv.slice(2);
if(!cache||!target)throw Error('node tests/visual/audit-preview.mjs <photo-cache> <new-preview-directory>');
const folder=path.resolve(target);
await mkdir(folder);
const root=await mkdtemp(path.join(os.tmpdir(),'page-zero-audit-'));
process.env.PAGE_ZERO_ARCHIVE=root;
try{
  const edition=process.argv[4]==='closing-edition';
  const {view,site}=await auditLibrary(root,path.resolve(cache),process.argv[4]==='atlas'||edition,edition);
  await build({outDir:folder,cacheDir:path.join(root,'cache'),logLevel:'silent',vite:{define:{'import.meta.env.PUBLIC_IMAGE_BASE_URL':'"/objects"'}}});
  await cp(path.join(site,'photos'),path.join(folder,'objects/photos'),{recursive:true});
  const manifest=JSON.parse(await readFile('tests/fixtures/visual-audit/photos.json','utf8'));
  const escape=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
  const rows=manifest.map(s=>'<li><a href="'+escape(s.source)+'">'+escape(s.title)+'</a> · '+escape(s.author)+' · <a href="'+escape(s.licenseUrl)+'">'+escape(s.license)+'</a></li>');
  await writeFile(path.join(folder,'credits.html'),'<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>预览样片来源</title><h1>视觉审计 · 样片来源</h1><p>以下照片使用 Commons 缩略图并转换为 WebP。保留原作许可；坐标、到访、文章、作品及友链均为排版样本。</p><ol>'+rows.join('')+'</ol><p>其他四图来自 scikit-image 0.24：Lav Varshney（Camera，CC0）、NASA（Eileen Collins，公有领域）、Rachel Michetti（Coffee，CC0）、SpaceX（DSCOVR，公有领域）。</p><a href="/">进入预览</a></html>');
  console.log({photos:view.photos.length,posts:view.articles.length,places:view.places.length,visits:view.visits.length,projects:view.projects.length,friends:view.friends.length});
}finally{await rm(root,{recursive:true,force:true});}
