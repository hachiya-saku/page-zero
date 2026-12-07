import { createServer } from 'node:http';
import { once } from 'node:events';
import assert from 'node:assert/strict';
import test from 'node:test';
import sharp from 'sharp';
import { imageUrl } from '../src/lib/image-url.mjs';

test('two local image origins serve the same object key and bytes', async t => {
  const key = 'photos/study.webp';
  const bytes = await sharp({ create: { width: 16, height: 8, channels: 3, background: 'red' } }).webp().toBuffer();
  for (let i = 0; i < 2; i++) {
    const server = createServer((req, res) => {
      if (req.url !== '/bucket/' + key) { res.writeHead(404).end(); return; }
      res.writeHead(200, { 'Content-Type': 'image/webp' }).end(bytes);
    }).listen(0, '127.0.0.1');
    await once(server, 'listening');
    t.after(() => new Promise(resolve => server.close(resolve)));
    const url = imageUrl('http://127.0.0.1:' + server.address().port + '/bucket', key);
    const result = await fetch(url);
    assert.equal(result.status, 200);
    assert.equal(result.headers.get('content-type'), 'image/webp');
    assert.deepEqual(Buffer.from(await result.arrayBuffer()), bytes);
  }
});

test('object keys stay inside the configured mount', () => {
  for (const key of ['/photo', '//host/x', 'https://other/x', 'a/../b', 'a/%2e%2e/b', 'a%252fb',
    'javascript:alert', 'data:image', 'a\\b', 'a//b', 'a?b', 'a#b']) {
    assert.throws(() => imageUrl('/lab-assets', key));
  }
  for (const base of ['file:///tmp', '//outside', 'https://user@host/', 'javascript:abc']) {
    assert.throws(() => imageUrl(base, 'photo.webp'));
  }
  assert.equal(imageUrl('/lab-assets/', 'photos/test.webp'), '/lab-assets/photos/test.webp');
});
