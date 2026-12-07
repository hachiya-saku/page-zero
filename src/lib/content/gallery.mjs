import path from 'node:path';
import { access } from 'node:fs/promises';
import { archiveRoot, readPublic } from './public-reader.mjs';
import { sortPhotos } from '../photo/gallery.ts';
import { imageUrl } from '../image-url.mjs';

export function galleryPhoto(p, places, base) {
  return { id:p.id, title:p.title, alt:p.alt, quote:p.quote, tags:p.tags, exif:p.exif,
    local:p.takenAtLocal, taken:p.takenAt, coordinates:p.coordinates,
    place:p.locationName || places.find(place => place.id === p.placeId)?.name || null,
    width:p.image.width, height:p.image.height, medium:imageUrl(base,p.image.variants.medium.path),
    large:imageUrl(base,p.image.variants.large.path) };
}
export async function readGallery(base) {
  const root=archiveRoot();
  try { await access(path.join(root,'current.json')); }
  catch (err) { if (err.code === 'ENOENT') return []; throw err; }
  const {view}=await readPublic(root);
  return sortPhotos(view.photos.map(p => galleryPhoto(p,view.places,base)));
}
