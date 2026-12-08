import { readFile } from 'node:fs/promises';
import Ajv from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';
import { idsInBody } from '../blog/markdown.mjs';
import { imageUrl } from '../image-url.mjs';

export const entities = { photos: 'photo', places: 'place', visits: 'visit', articles: 'article', projects: 'project', friends: 'friend' };
export const emptyCatalog = () => Object.fromEntries(Object.keys(entities).map(key => [key, []]));
const ajv = new Ajv({ allErrors: true, strictRequired: false });
addFormats(ajv);
const checks = new Map();
for (const [kind, name] of Object.entries(entities)) {
  const file = new URL('../../../schemas/' + name + '.schema.json', import.meta.url);
  checks.set(kind, ajv.compile(JSON.parse(await readFile(file, 'utf8'))));
}
const refFields = {
  photos: { placeId: 'places', visitId: 'visits' },
  visits: { placeId: 'places' },
  projects: { coverPhotoId: 'photos' },
  articles: { coverPhotoId: 'photos', photoIds: 'photos', relatedProjectIds: 'projects', relatedPlaceIds: 'places', relatedVisitIds: 'visits' },
};
export function references(catalog, targetId) {
  const found = [];
  for (const [kind, fields] of Object.entries(refFields)) {
    for (const row of catalog[kind]) for (const field of Object.keys(fields)) {
      if ([row[field]].flat().includes(targetId)) found.push({ kind, id: row.id, field });
    }
  }
  return found;
}

export function validate(catalog) {
  const ids = new Map(), hashes = new Set(), slugs = new Set();
  const edges = [];
  for (const [kind, validateRow] of checks) {
    if (!Array.isArray(catalog[kind])) throw Error('Missing array: ' + kind);
    for (const row of catalog[kind]) {
      const fail = reason => { throw Error(kind + '/' + row?.id + ': ' + reason); };
      if (!validateRow(row)) fail(ajv.errorsText(validateRow.errors));
      // IDs also become object keys on a case-insensitive local filesystem.
      const canonical = row.id.toLowerCase();
      if (ids.has(canonical) || /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i.test(row.id)) fail('duplicate or reserved ID');
      ids.set(canonical, { kind, row });
      if (Date.parse(row.updatedAt) < Date.parse(row.createdAt)) fail('updatedAt before createdAt');
      if (row.endedOn && row.endedOn < row.visitedOn) fail('endedOn before visitedOn');
      if (row.slug) {
        const key = kind + '/' + row.slug;
        if (slugs.has(key)) fail('duplicate slug');
        slugs.add(key);
      }
      if (kind === 'articles' && row.status === 'published' && !row.publishedAt) fail('missing publishedAt');
      if(kind==='articles' && row.body!==undefined){
        for(const id of idsInBody(row.body))if(!row.photoIds.includes(id))fail('untracked body photo: '+id);
      }
      if (kind === 'photos') {
        if (hashes.has(row.checksum)) fail('duplicate checksum');
        hashes.add(row.checksum);
        if (row.takenAtLocal && !ajv.formats.date.validate(row.takenAtLocal.slice(0, 10))) fail('invalid local date');
        if (row.takenAtLocal && !/^\d{4}-\d\d-\d\dT(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d+)?$/.test(row.takenAtLocal)) fail('invalid local time');
        for (const variant of Object.values(row.image.variants)) imageUrl('/objects', variant.path);
        if (row.image.original) imageUrl('/private', row.image.original.path);
      }
      for (const [field, target] of Object.entries(refFields[kind] ?? {})) {
        for (const id of [row[field]].flat().filter(Boolean)) edges.push({ row, field, target, id });
      }
    }
  }
  for (const { row, field, target, id } of edges) {
    const linked = ids.get(id.toLowerCase());
    if (linked?.kind !== target || linked.row.id !== id) throw Error(row.id + '.' + field + ': missing ' + id);
    if (row.status === 'published' && linked.row.status !== 'published') throw Error(row.id + '.' + field + ': nonpublic ' + id);
    if (field === 'visitId' && row.placeId !== linked.row.placeId) throw Error(row.id + ': inconsistent visit/place');
  }
  return catalog;
}
