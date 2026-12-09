import { test, expect } from '@playwright/test';

test('cover layout, navigation, paper theme and keyboard', async ({ page, hasTouch }, info) => {
  await page.goto('/');
  const enter = page.getByRole('link', { name: '进入博客' });
  await expect(enter).toBeInViewport();
  await expect(page.locator('.cover-media img')).toHaveJSProperty('complete', true);
  await page.screenshot({path:'docs/evidence/phase02/' + info.project.name + '-home.jpg',quality:86});
  await expect(page.locator('body')).toHaveJSProperty('scrollWidth',await page.evaluate(() => innerWidth));
  if (hasTouch) {
    await page.locator('summary').focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('link',{name:'友链',exact:true})).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('summary')).toBeFocused();
    await expect(page.locator('details')).not.toHaveAttribute('open','');
  }
  await enter.click();
  await expect(page.getByRole('heading',{name:'博客'})).toBeVisible();
  await page.emulateMedia({colorScheme:'light',reducedMotion:'reduce'});
  await page.screenshot({path:'docs/evidence/phase02/' + info.project.name + '-paper-light.jpg',quality:86});
  await page.getByRole('button',{name:'深色主题'}).click();
  for (const name of ['摄影','足迹','作品','友链','关于']) {
    if (hasTouch) await page.locator('.mast summary').click();
    await page.locator('header').getByRole('link',{name,exact:true}).click();
    await expect(page.getByRole('heading',{name:name==='关于'?/^你好，\s*陌生人。$/:name,exact:true})).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('data-theme','dark');
  }
  await page.screenshot({path:'docs/evidence/phase02/' + info.project.name + '-paper-dark.jpg',quality:86});
  await page.getByRole('button',{name:'深色主题'}).click();
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme','light');
});

test('cover and navigation remain usable without JavaScript', async ({ browser,baseURL,viewport,hasTouch }) => {
  const ctx = await browser.newContext({javaScriptEnabled:false,baseURL,viewport,hasTouch});
  const page = await ctx.newPage();
  await page.goto('/');
  await expect(page.locator('.cover-media img')).toBeVisible();
  if (hasTouch) await page.locator('summary').click();
  await page.getByRole('link',{name:'友链',exact:true}).click();
  await expect(page.getByRole('heading',{name:'友链',exact:true})).toBeVisible();
  await ctx.close();
});
