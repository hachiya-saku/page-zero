import path from 'node:path';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import exifr from 'exifr';
import sharp from 'sharp';
import { inspectPhoto, derivatives } from '../../src/lib/photo-probe.mjs';
import { hash, writeObject } from './files.mjs';

const editable = new Set(['title','quote','alt','tags','takenAt','takenAtLocal','placeId','visitId','status','showOnHomepage','location','exif','focus']);
export function editPhoto(record, patch) {
  for (const [key, value] of Object.entries(patch)) {
    if (!editable.has(key)) throw Error('Unknown editable photo field: ' + key);
    if (key === 'focus') record.image.focus = { ...record.image.focus, ...value };
    else if (key === 'exif' || key === 'location') record[key] = { ...record[key], ...value };
    else record[key] = value;
  }
  record.updatedAt = new Date().toISOString();
}
export async function ingestOne(catalog, vault, file, patch) {
  const bytes = await readFile(file);
  const checksum = hash(bytes);
  const existing = catalog.photos.find(p => p.checksum === checksum);
  if (existing) return { id: existing.id, duplicate: true };
  const meta = await sharp(bytes).metadata();
  if (!['jpeg','png','webp','tiff'].includes(meta.format)) throw Error('Unsupported original format: ' + meta.format);
  const extracted = await inspectPhoto(bytes);
  const tags = await exifr.parse(bytes, { reviveValues: false }) ?? {};
  // Reserve a random public ID independently of the private original checksum.
  const reservations = path.join(path.dirname(vault), 'reserved-ids');
  await mkdir(reservations, { recursive: true });
  const reservation = path.join(reservations, checksum);
  let id;
  try { id = (await readFile(reservation, 'utf8')).trim(); }
  catch (e) {
    if (e.code !== 'ENOENT') throw e;
    id = 'photo_' + randomUUID();
    await writeFile(reservation, id, { flag: 'wx' });
  }
  if (!/^photo_[a-f0-9-]{36}$/.test(id)) throw Error('Invalid reserved photo ID');
  const stamp = new Date().toISOString();
  const original = { path: 'archive/' + checksum + '.' + meta.format, width: meta.width, height: meta.height, format: meta.format };
  await writeObject(vault, original.path, bytes);
  const variants = {};
  const sizes = ['thumbnail','medium','large'];
  for (const [i, result] of (await derivatives(bytes)).entries()) {
    const key = 'photos/' + id + '/' + sizes[i] + '-' + hash(result.data).slice(0, 20) + '.webp';
    await writeObject(vault, key, result.data);
    variants[sizes[i]] = { path: key, width: result.info.width, height: result.info.height, format: 'webp' };
  }
  const hasGPS = Number.isFinite(extracted.latitude) && Number.isFinite(extracted.longitude);
  const record = { id, schemaVersion: 1, createdAt: stamp, updatedAt: stamp, title: path.parse(file).name,
    quote: null, alt: '', tags: [], status: 'draft', showOnHomepage: false, checksum,
    takenAt: extracted.takenAt, takenAtLocal: extracted.local, placeId: null, visitId: null,
    image: { ...meta.autoOrient, focus: { x: 0.5, y: 0.5 }, original, variants },
    location: { name: null, city: null, countryCode: null, source: hasGPS ? 'exif' : 'unknown',
      coordinates: hasGPS ? { latitude: extracted.latitude, longitude: extracted.longitude } : null,
      locationVisibility: 'hidden', publicCoordinates: null },
    exif: { manufacturer: tags.Make ?? null, camera: tags.Model ?? null, lens: tags.LensModel ?? null,
      aperture: tags.FNumber ?? null, exposureSeconds: extracted.exposureSeconds, iso: tags.ISO ?? null,
      focalLengthMm: tags.FocalLength ?? null, exposureCompensationEv: tags.ExposureCompensation ?? null } };
  editPhoto(record, patch);
  catalog.photos.push(record);
  return { id, duplicate: false };
}
