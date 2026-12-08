import { access } from 'node:fs/promises';
import path from 'node:path';
import { archiveRoot,readPublic } from './public-reader.mjs';
import { galleryPhoto } from './gallery.mjs';
import { imageUrl } from '../image-url.mjs';
import { position,newest } from '../footprints/model.ts';
export function footprintData(view,base) {
  const visited=new Set(view.visits.map(v=>v.placeId));
  const places=view.places.filter(p=>visited.has(p.id)).map(p=>({id:p.id,name:p.name,countryCode:p.countryCode,city:p.city,position:position(p.coordinates)}));
  const photos=view.photos.flatMap(p=>{
    const point=position(p.coordinates);
    return point ? [{...galleryPhoto(p,view.places,base),position:point,thumb:imageUrl(base,p.image.variants.thumbnail.path),
      createdAt:p.createdAt,placeId:visited.has(p.placeId)?p.placeId:null,visitId:p.visitId}] : [];
  }).sort(newest);
  return {places,visits:view.visits,photos};
}
export async function readFootprints(base) {
  const root=archiveRoot();
  try {await access(path.join(root,'current.json'));} catch(e){if(e.code==='ENOENT')return {places:[],visits:[],photos:[]};throw e;}
  return footprintData((await readPublic(root)).view,base);
}
