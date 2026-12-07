import test from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import { inspectPhoto, derivatives } from '../src/lib/photo-probe.mjs';

function synthetic(width, height) {
  return sharp({ create: { width, height, channels: 3, background: '#617677' } });
}

test('WebP with and without embedded EXIF', async () => {
  const bare = await synthetic(40, 20).webp().toBuffer();
  assert.equal((await inspectPhoto(bare)).local, null);
  const tagged = await synthetic(20, 40).withExif({ IFD2: { DateTimeOriginal: '2026:02:03 04:05:06' } }).webp().toBuffer();
  assert.equal((await inspectPhoto(tagged)).local, '2026-02-03T04:05:06');
});

test('Orientation 6, signed GPS, local time and metadata-free WebP', async () => {
  const input = await synthetic(3000, 1500).withMetadata({ orientation: 6 }).withExif({
    IFD2: { DateTimeOriginal: '2026:01:01 00:05:00', ExposureTime: '1/250' },
    IFD3: { GPSLatitudeRef: 'S', GPSLatitude: '12/1 30/1 0/1', GPSLongitudeRef: 'W', GPSLongitude: '20/1 15/1 0/1' },
  }).jpeg().toBuffer();
  assert.deepEqual(await inspectPhoto(input), { local: '2026-01-01T00:05:00', takenAt: null,
    latitude: -12.5, longitude: -20.25, exposureSeconds: 0.004 });
  const results = await derivatives(input);
  for (const [i, { data, info }] of results.entries()) {
    const meta = await sharp(data).metadata();
    assert.deepEqual([meta.width, meta.height], [[160, 320], [640, 1280], [1280, 2560]][i]);
    assert.deepEqual([info.format, info.width, info.height], ['webp', meta.width, meta.height]);
    for (const tag of ['exif', 'xmp', 'iptc', 'orientation']) assert.equal(meta[tag], undefined);
  }
});

test('no EXIF or GPS; portrait and landscape retain ratio without upscaling', async () => {
  for (const [width, height] of [[240, 120], [120, 240]]) {
    const input = await synthetic(width, height).jpeg().toBuffer();
    assert.deepEqual(await inspectPhoto(input), { local: null, takenAt: null, latitude: null, longitude: null, exposureSeconds: null });
    for (const { info } of await derivatives(input)) assert.deepEqual([info.width, info.height], [width, height]);
  }
});

test('metadata without GPS; explicit offset survives', async () => {
  const input = await synthetic(120, 240).withExif({ IFD2: { DateTimeOriginal: '2026:01:01 00:05:00', OffsetTimeOriginal: '+09:00' } }).jpeg().toBuffer();
  const info = await inspectPhoto(input);
  assert.equal(info.takenAt, '2026-01-01T00:05:00+09:00');
  assert.equal(info.latitude, null);
  assert.equal(info.longitude, null);
});

test('north/east coordinates and zero longitude', async () => {
  for (const degrees of [0, 42]) {
    const input = await synthetic(20, 30).withExif({ IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '3/1 0/1 0/1',
      GPSLongitudeRef: 'E', GPSLongitude: degrees + '/1 0/1 0/1' } }).jpeg().toBuffer();
    const info = await inspectPhoto(input);
    assert.deepEqual([info.longitude, info.latitude], [degrees, 3]);
  }
});
