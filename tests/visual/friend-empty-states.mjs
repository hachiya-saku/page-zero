import assert from 'node:assert/strict';
import path from 'node:path';
import {mkdtemp,mkdir,copyFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {execFileSync} from 'node:child_process';
import {chromium} from '@playwright/test';
import {current,loadCatalog} from '../../scripts/archive/files.mjs';
import {ingest} from '../../scripts/archive/snapshot.mjs';

const [preview,url,archive]=process.argv.slice(2);
const {friends}=await loadCatalog(await current(path.resolve(archive)));
const temp=await mkdtemp(path.join(tmpdir(),'page-zero-empty-'));
const browser=await chromium.launch({channel:'chrome'});
try {
  for(const [slug,counts] of [['empty',[0,0]],['only-old-friends',[1,0]],['only-letters',[0,1]]]) {
    const root=path.join(temp,slug), out=path.join(root,'out');
    const selected=['旧识','来信'].flatMap((group,i)=>friends.filter(f=>f.group===group).slice(0,counts[i]));
    await mkdir(root);
    if(selected.length)await ingest(root,{schemaVersion:1,entities:{friends:selected}},root);
    execFileSync(process.execPath,['--input-type=module','-e',"import {build} from 'astro';await build({outDir:process.argv[1],logLevel:'silent'})",out],
      {env:{...process.env,PAGE_ZERO_ARCHIVE:root,PAGE_ZERO_SITE_URL:url,PUBLIC_IMAGE_BASE_URL:'/objects'}});
    const dest=path.join(preview,'friend-states',slug);
    await mkdir(dest,{recursive:true});
    await copyFile(path.join(out,'friends/index.html'),path.join(dest,'index.html'));
    for(const [width,height,colorScheme] of [[1440,900,'light'],[390,844,'dark']]) {
      const page=await browser.newPage({viewport:{width,height},colorScheme});
      await page.goto(url+'/friend-states/'+slug+'/');
      const groups=page.locator('.friend-group');
      assert.deepEqual(await groups.locator('h2').allTextContents(),['旧识','来信']);
      assert.deepEqual(await page.locator('.book-lead nav span').allTextContents(),counts.map(n=>String(n).padStart(2,'0')));
      for(const [i,n] of counts.entries()){
        const group=groups.nth(i);
        assert.equal(await group.locator('li').count(),n);
        assert.equal(await group.locator('.directory-empty').count(),Number(n===0));
        assert.equal(await group.locator('header small').innerText(),n+' 个站点');
      }
      assert.equal(await page.locator('.open-letter #copy-site').isVisible(),true);
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
      await page.screenshot({path:path.join(dest,colorScheme+'.png'),fullPage:true});
      await page.close();
    }
    console.log(slug,counts.join('/'));
  }
} finally {await browser.close();}
