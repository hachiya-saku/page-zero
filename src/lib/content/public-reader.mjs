import path from 'node:path';
import { readFile } from 'node:fs/promises';

export const archiveRoot = () => path.resolve(process.env.PAGE_ZERO_ARCHIVE || 'content');
export async function readPublic(root = archiveRoot()) {
  const { revision } = JSON.parse(await readFile(path.join(root, 'current.json'), 'utf8'));
  if (!/^[0-9a-f-]{36}$/.test(revision)) throw Error('Invalid archive revision');
  const site = path.join(root, 'revisions', revision, 'site');
  const view = JSON.parse(await readFile(path.join(site, 'index.json'), 'utf8'));
  return { site, view };
}
