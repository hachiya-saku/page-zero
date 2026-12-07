import sharp from 'sharp';
import exifr from 'exifr';

export async function readPhotoTags(bytes, metadata) {
  const meta = metadata ?? await sharp(bytes).metadata();
  const input = meta.format === 'webp' ? meta.exif : bytes;
  if (!input) return {};
  const tiff = input.subarray(0, 6).toString('latin1') === 'Exif\0\0' ? input.subarray(6) : input;
  return await exifr.parse(tiff, { reviveValues: false }) ?? {};
}
export async function inspectPhoto(bytes, parsed) {
  const tags = parsed ?? await readPhotoTags(bytes);
  const local = tags.DateTimeOriginal?.replace(/^(\d{4}):(\d\d):(\d\d) /, '$1-$2-$3T') ?? null;
  return {
    local, takenAt: local && tags.OffsetTimeOriginal ? local + tags.OffsetTimeOriginal : null,
    latitude: tags.latitude ?? null, longitude: tags.longitude ?? null,
    exposureSeconds: tags.ExposureTime ?? null,
  };
}

export async function derivatives(bytes) {
  const sizes = [320, 1280, 2560];
  return Promise.all(sizes.map(edge => sharp(bytes).autoOrient()
    .resize(edge, edge, { fit: 'inside', withoutEnlargement: true }).webp().toBuffer({ resolveWithObject: true })));
}
