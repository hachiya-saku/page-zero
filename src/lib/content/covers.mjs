import path from 'node:path';
import { access } from 'node:fs/promises';
import { archiveRoot, readPublic } from './public-reader.mjs';
import { imageUrl } from '../image-url.mjs';

export async function readCovers(base, root = archiveRoot()) {
  try { await access(path.join(root, 'current.json')); }
  catch (error) { if (error.code === 'ENOENT') return []; throw error; }
  const { view } = await readPublic(root);
  return view.photos.filter(p => p.showOnHomepage === true).map(p => ({
    src: imageUrl(base, p.image.variants.large.path), title: p.title, place: p.locationName,
    focus: p.image.focus,
  }));
}
