import sharp from 'sharp';
import exifr from 'exifr';

export async function inspectPhoto(bytes) {
  const tags = await exifr.parse(bytes, { reviveValues: false }) ?? {};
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
