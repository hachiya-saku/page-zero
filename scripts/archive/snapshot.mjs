import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { readFile, mkdir, rename, rm } from 'node:fs/promises';
import sharp from 'sharp';
import { validate, entities, references } from '../../src/lib/content/catalog.mjs';
import { project } from '../../src/lib/content/projection.mjs';
import { hash, json, putJSON, objectFile, current, loadCatalog, locked, inventory, writeObject } from './files.mjs';
import { ingestOne, editPhoto } from './photos.mjs';

async function inspectObjects(vault, catalog) {
  const files = {};
  for (const p of catalog.photos) {
    const original = p.image.original;
    if (!original) throw Error(p.id + ': private backup requires original');
    const bytes = await readFile(objectFile(vault, original.path));
    if (hash(bytes) !== p.checksum) throw Error('Original hash mismatch: ' + p.id);
    files[original.path] = p.checksum;
    for (const variant of Object.values(p.image.variants)) {
      if (!variant.path.startsWith('photos/' + p.id + '/')) throw Error('Unexpected variant folder: ' + p.id);
      const data = await readFile(objectFile(vault, variant.path));
      const digest = hash(data);
      const meta = await sharp(data).metadata();
      if (!variant.path.endsWith('-' + digest.slice(0,20) + '.webp') || meta.format !== 'webp' ||
          meta.width !== variant.width || meta.height !== variant.height || meta.exif || meta.xmp || meta.iptc) {
        throw Error('Invalid derivative: ' + variant.path);
      }
      files[variant.path] = digest;
    }
  }
  return files;
}

export const localStore = {
  async upload(directory, key, data) { await writeObject(directory, key, data); },
  async read(directory, key) { return readFile(objectFile(directory, key)); },
};

async function commitRevision(root, catalog, store) {
  validate(catalog);
  const vault = path.join(root, 'vault');
  const files = await inspectObjects(vault, catalog);
  const revision = randomUUID();
  const dir = path.join(root, 'revisions', revision);
  const site = path.join(dir, 'site');
  const view = project(catalog);
  try {
    for (const p of view.photos) for (const v of Object.values(p.image.variants)) {
      await store.upload(site, v.path, await readFile(objectFile(vault, v.path)));
      if (hash(await store.read(site, v.path)) !== files[v.path]) throw Error('Upload verification failed: ' + v.path);
    }
    await putJSON(path.join(site, 'index.json'), view);
    for (const kind of Object.keys(entities)) await putJSON(path.join(dir, 'records', kind + '.json'), catalog[kind]);
    await putJSON(path.join(dir, 'manifest.json'), { schemaVersion: 1, files });
    const next = path.join(root, revision + '.tmp');
    await putJSON(next, { revision });
    await rename(next, path.join(root, 'current.json'));
  } catch (e) { await rm(dir, { recursive: true, force: true }); throw e; }
  return revision;
}

export async function ingest(root, batch, inputDir, store = localStore) {
  if (batch.schemaVersion !== 1) throw Error('Unsupported import manifest version');
  const keys = ['schemaVersion', 'defaults', 'files', 'edits', 'entities', 'remove'];
  for (const key of Object.keys(batch)) if (!keys.includes(key)) throw Error('Unknown manifest field: ' + key);
  return locked(root, async () => {
    const catalog = await loadCatalog(await current(root));
    const results = [];
    for (const [kind, records] of Object.entries(batch.entities ?? {})) {
      if (!Object.hasOwn(entities, kind) || kind === 'photos') throw Error('Unknown import entity ' + kind);
      for (const raw of records) {
        const stamp = new Date().toISOString();
        const value = { schemaVersion: 1, status: 'draft', createdAt: stamp, updatedAt: stamp,
          ...(kind === 'places' ? { locationVisibility: 'hidden', publicCoordinates: null } : {}), ...raw };
        const index = catalog[kind].findIndex(r => r.id === value.id);
        if (index >= 0) {
          const previous = catalog[kind][index];
          if (raw.createdAt && raw.createdAt !== previous.createdAt) throw Error('Cannot replace createdAt: ' + value.id);
          value.createdAt = previous.createdAt;
        }
        if (index < 0) catalog[kind].push(value); else catalog[kind][index] = value;
      }
    }
    for (const item of batch.files ?? []) {
      results.push(await ingestOne(catalog, path.join(root, 'vault'), path.resolve(inputDir, item.file),
        { ...batch.defaults, ...item.edit }));
    }
    for (const { id, edit } of batch.edits ?? []) {
      const record = catalog.photos.find(p => p.id === id);
      if (!record) throw Error('Unknown photo to edit: ' + id);
      editPhoto(record, edit);
    }
    for (const id of batch.remove ?? []) {
      const refs = references(catalog, id);
      if (refs.length) throw Error('Still referenced: ' + JSON.stringify(refs));
      const kind = Object.keys(entities).find(k => catalog[k].some(r => r.id === id));
      if (!kind) throw Error('Unknown ID to remove: ' + id);
      catalog[kind] = catalog[kind].filter(r => r.id !== id);
    }
    return { revision: await commitRevision(root, catalog, store), photos: results };
  });
}

export async function checkArchive(root) {
  const rev = await current(root);
  if (!rev) throw Error('No current archive');
  const catalog = validate(await loadCatalog(rev));
  const vault = path.join(root, 'vault');
  const files = await inspectObjects(vault, catalog);
  const manifest = await json(path.join(rev, 'manifest.json'));
  if (manifest.schemaVersion !== 1 || JSON.stringify(manifest.files) !== JSON.stringify(files)) throw Error('Manifest differs from vault');
  const site = path.join(rev, 'site');
  const view = project(catalog);
  if (JSON.stringify(await json(path.join(site,'index.json'))) !== JSON.stringify(view)) throw Error('Public index mismatch');
  const expected = new Set(['index.json']);
  for (const p of view.photos) for (const v of Object.values(p.image.variants)) {
    expected.add(v.path);
    if (hash(await readFile(objectFile(site,v.path))) !== files[v.path]) throw Error('Public object mismatch: ' + v.path);
  }
  const actual = await inventory(site);
  if (actual.some(key => !expected.has(key))) throw Error('Unexpected public object');
  return { revision: path.basename(rev), photos: catalog.photos.length, published: view.photos.length,
    objects: Object.keys(files).length, orphans: (await inventory(vault)).filter(key => !Object.hasOwn(files, key)) };
}
export async function backup(root, dest) {
  return locked(root, async () => {
    await checkArchive(root);
    const rev = await current(root);
    const files = (await json(path.join(rev, 'manifest.json'))).files;
    // New destination only. The manifest marks a fully written backup.
    await mkdir(dest);
    for (const key of Object.keys(files)) await writeObject(path.join(dest,'vault'), key, await readFile(objectFile(path.join(root,'vault'), key)));
    const records = {};
    for (const kind of Object.keys(entities)) {
      const key = 'records/' + kind + '.json';
      const bytes = await readFile(path.join(rev,key));
      await writeObject(dest,key,bytes);
      records[key] = hash(bytes);
    }
    await putJSON(path.join(dest,'manifest.json'), { schemaVersion: 1, records, files });
  });
}
export async function restore(root, src) {
  return locked(root, async () => {
    if (await current(root)) throw Error('Restore requires an empty archive');
    const manifest = await json(path.join(src,'manifest.json'));
    if (manifest.schemaVersion !== 1) throw Error('Backup version mismatch');
    for (const kind of Object.keys(entities)) {
      const key = 'records/' + kind + '.json';
      if (hash(await readFile(path.join(src,key))) !== manifest.records[key]) throw Error('Record hash mismatch: ' + key);
    }
    const catalog = validate(await loadCatalog(src));
    const files = await inspectObjects(path.join(src,'vault'), catalog);
    if (JSON.stringify(files) !== JSON.stringify(manifest.files)) throw Error('Backup hash mismatch');
    for (const key of Object.keys(files)) await writeObject(path.join(root,'vault'),key,await readFile(objectFile(path.join(src,'vault'),key)));
    return commitRevision(root, catalog, localStore);
  });
}
