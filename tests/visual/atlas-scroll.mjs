import assert from 'node:assert/strict';
import {firefox,webkit} from '@playwright/test';
const [baseURL]=process.argv.slice(2);
for(const engine of [firefox,webkit]){
  const browser=await engine.launch();
  try{
    const page=await browser.newPage({baseURL,viewport:{width:1440,height:900}});
    await page.goto('/footprints/',{waitUntil:'domcontentloaded'});
    const list=page.getByRole('region',{name:'最近新增记录'}),header=page.locator('.atlas-side-heading');
    await list.waitFor();const top=(await header.boundingBox()).y;
    await list.focus();await page.keyboard.press('PageDown');
    await page.waitForFunction(()=>document.querySelector('.record-scroll').scrollTop>0);
    assert.equal((await header.boundingBox()).y,top);
    const toggle=page.getByLabel('照片气泡');await toggle.focus();await page.keyboard.press('Space');
    assert.equal(await toggle.isChecked(),false);
    console.log('PASS',engine.name(),browser.version(),'record scrolling, pinned header, keyboard toggle');
  }finally{await browser.close();}
}
