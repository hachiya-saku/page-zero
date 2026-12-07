import { createHash, randomUUID } from 'node:crypto';
import { mkdir, readFile, writeFile, rename, readdir, rm } from 'node:fs/promises';
import path from 'node:path';
import { imageUrl } from '../../src/lib/image-url.mjs';
import { entities } from '../../src/lib/content/catalog.mjs';

export const hash = bytes => createHash('sha256').update(bytes).digest('hex');
export const json = async file => JSON.parse(await readFile(file, 'utf8'));
export async function put(file, bytes) {
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, bytes);
}
export const putJSON = (file, value) => put(file, JSON.stringify(value, null, 2) + '\n');

export function objectFile(root, key) {
  imageUrl('/objects', key);
  return path.join(root, key);
}
export async function writeObject(vault, key, bytes) {
  const dest = objectFile(vault, key);
  try {
    const old = await readFile(dest);
    if (hash(old) !== hash(bytes)) throw Error('Existing object differs: ' + key);
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    await mkdir(path.dirname(dest), { recursive: true });
    const tmp = dest + '.' + randomUUID() + '.tmp';
    await writeFile(tmp, bytes);
    await rename(tmp, dest);
  }
}
export async function inventory(dir, prefix = '') {
  let entries;
  try { entries = await readdir(path.join(dir, prefix), { withFileTypes: true }); }
  catch (err) { if (err.code === 'ENOENT' && !prefix) return []; throw err; }
  const keys = [];
  for (const e of entries) {
    const key = prefix + e.name;
    if (e.isDirectory()) keys.push(...await inventory(dir, key + '/'));
    else if (e.isFile()) keys.push(key);
    else throw Error('Unsupported archive entry: ' + key);
  }
  return keys.sort();
}
export async function current(root) {
  let pointer;
  try { pointer = await json(path.join(root, 'current.json')); }
  catch (e) { if (e.code === 'ENOENT') return null; throw e; }
  if (!/^[a-f0-9-]{36}$/.test(pointer.revision)) throw Error('Invalid revision');
  return path.join(root, 'revisions', pointer.revision);
}
export async function loadCatalog(revision) {
  return Object.fromEntries(await Promise.all(Object.keys(entities).map(async kind =>
    [kind, revision ? await json(path.join(revision, 'records', kind + '.json')) : []])));
}
export async function locked(root, work) {
  await mkdir(root, { recursive: true });
  const lock = path.join(root, '.writer');
  await mkdir(lock);
  try { return await work(); } finally { await rm(lock, { recursive: true }); }
}
