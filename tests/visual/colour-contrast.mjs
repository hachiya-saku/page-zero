import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';

const browser = await chromium.launch({channel:'chrome'});
try {
  for (const scheme of ['light','dark']) {
    for (const toolbar of ['paper','forest']) {
      const page=await browser.newPage({colorScheme:scheme,reducedMotion:'reduce'});
      await page.goto(process.argv[2]+'/photography/?toolbar='+toolbar);
      const summary=page.locator('.gallery-filters summary').first();
      const ratios=[];
      for (const state of ['default','open','selected']) {
        if (state==='open') await summary.click();
        if (state==='selected') {
          await page.locator('.gallery-filters input').first().check();
          await page.keyboard.press('Escape');
          assert.equal(await summary.getAttribute('data-active'),'true');
        }
        const ratio=await summary.evaluate(el=>{
          const ctx=document.createElement('canvas').getContext('2d',{willReadFrequently:true});
          function luminance(css) {
            ctx.fillStyle=css; ctx.fillRect(0,0,1,1);
            const [r,g,b]=[...ctx.getImageData(0,0,1,1).data].slice(0,3).map(n=>{
              const v=n/255; return v<=0.04045?v/12.92:((v+.055)/1.055)**2.4;
            });
            return .2126*r+.7152*g+.0722*b;
          }
          let node=el;
          while (getComputedStyle(node).backgroundColor==='rgba(0, 0, 0, 0)') node=node.parentElement;
          const bg=luminance(getComputedStyle(node).backgroundColor), fg=luminance(getComputedStyle(el).color);
          return (Math.max(bg,fg)+.05)/(Math.min(bg,fg)+.05);
        });
        assert.ok(ratio>=4.5,scheme+' '+toolbar+' '+state+' '+ratio);
        ratios.push(ratio.toFixed(2));
      }
      console.log(scheme,toolbar,ratios.join(' / '));
      await page.close();
    }
  }
} finally {await browser.close();}
