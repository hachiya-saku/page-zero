import { test, expect } from '@playwright/test';

test('lab index and MDX photo work with JavaScript disabled', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, baseURL });
  const page = await context.newPage();
  await page.goto('/lab/');
  await page.getByRole('link', { name: 'MDX 照片引用' }).click();
  await expect(page.getByRole('heading', { name: 'MDX 照片引用' })).toBeVisible();
  await expect(page.locator('img')).toHaveJSProperty('naturalWidth', 160);
  await context.close();
});

test('article loads no JavaScript or map runtime', async ({ page }) => {
  const scripts: string[] = [];
  page.on('request', r => { if (r.resourceType() === 'script') scripts.push(r.url()); });
  await page.goto('/lab/article/', { waitUntil: 'networkidle' });
  expect(scripts).toEqual([]);
  await expect(page.locator('astro-island, script[src]')).toHaveCount(0);
});

test('independent hit targets, cluster expansion, all leaves and disposal', async ({ page, hasTouch }, info) => {
  const errors: string[] = [];
  page.on('pageerror', err => errors.push(err.message));
  const press = async (label: string) => {
    const target = page.getByRole('button', { name: label, exact: true });
    if (hasTouch) await target.tap(); else await target.click();
  };
  const counts = () => page.locator('.photo-pin').evaluateAll(pins => pins.map(pin => Number((pin as HTMLElement).dataset.count)).sort((a,b) => a-b));
  await page.goto('/lab/map/');
  await expect.poll(counts).toEqual([1, 3, 12]);
  await press('地点 A');
  const status = page.locator('p[role=status]');
  await expect(status).toHaveText('地点 A 点击 1 次 · 已选照片 无');
  await press('照片 P01');
  await expect(status).toHaveText('地点 A 点击 1 次 · 已选照片 P01');
  await page.screenshot({ path: 'docs/evidence/' + info.project.name + '.png' });
  await press('聚合 3 张');
  await expect.poll(counts).toEqual([1, 2]);
  await press('聚合 2 张');
  await expect.poll(counts).toEqual([1, 1, 1]);
  for (const id of ['P02','P03','P04']) await expect(page.getByRole('button', { name: '照片 ' + id })).toBeVisible();
  await press('全览');
  await expect.poll(counts).toEqual([1, 3, 12]);
  await press('聚合 12 张');
  await expect(page.locator('output')).toHaveText('16.0');
  await press('聚合 12 张');
  const list = page.getByRole('list', { name: '同坐标照片' });
  await expect(list.getByRole('button')).toHaveCount(12);
  for (let i = 5; i <= 16; i++) {
    const id = 'P' + String(i).padStart(2, '0');
    await press(id);
    await expect(status).toHaveText('地点 A 点击 1 次 · 已选照片 ' + id);
  }
  const canvas = await page.locator('canvas').elementHandle();
  await press('卸载地图');
  await expect(page.locator('.maplibregl-canvas,.maplibregl-marker')).toHaveCount(0);
  await expect.poll(() => canvas!.evaluate(c => c.getContext('webgl2')?.isContextLost())).toBe(true);
  await press('载入地图');
  await expect.poll(counts).toEqual([1, 3, 12]);
  await expect(status).toHaveText('地点 A 点击 0 次 · 已选照片 无');
  expect(errors).toEqual([]);
});
