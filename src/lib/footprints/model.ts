import type { GalleryPhoto } from '../photo/gallery';
export type Position = [number, number];
export type Place = { id:string; name:string; countryCode:string|null; city:string|null; position:Position|null };
export type Visit = { id:string; placeId:string; visitedOn:string; createdAt:string; note:string|null };
export type MapPhoto = GalleryPhoto & { thumb:string; position:Position; placeId:string|null; visitId:string|null; createdAt:string };
export type Atlas = { places:Place[]; visits:Visit[]; photos:MapPhoto[] };
export type Recent = { id:string; type:'照片'|'到访'; title:string; createdAt:string; position:Position; placeId:string|null; thumb?:string };

export function position(c:{latitude:number;longitude:number}|null):Position|null {
  if (!c || !Number.isFinite(c.latitude) || !Number.isFinite(c.longitude) || Math.abs(c.latitude)>90 || Math.abs(c.longitude)>180) return null;
  return [c.longitude,c.latitude];
}
export function newest<T extends {createdAt:string;id:string}>(a:T,b:T) {
  return Date.parse(b.createdAt)-Date.parse(a.createdAt) || a.id.localeCompare(b.id);
}
export function recentItems(data:Atlas) {
  const list:Recent[]=data.photos.map(p=>({id:p.id,type:'照片',title:p.title,position:p.position,createdAt:p.createdAt,placeId:p.placeId,thumb:p.thumb}));
  const places=new Map(data.places.map(p=>[p.id,p]));
  const thumbs=new Map<string,string>();
  for(const p of data.photos) if(p.visitId && !thumbs.has(p.visitId)) thumbs.set(p.visitId,p.thumb);
  for(const v of data.visits) {
    const place=places.get(v.placeId);
    if(place?.position) list.push({id:v.id,type:'到访',title:place.name,createdAt:v.createdAt,placeId:place.id,position:place.position,thumb:thumbs.get(v.id)});
  }
  return list.sort(newest);
}
export function timeline(data:Atlas,placeId:string) {
  const photos=data.photos.filter(p=>p.placeId===placeId);
  const visits=data.visits.filter(v=>v.placeId===placeId).sort((a,b)=>a.visitedOn.localeCompare(b.visitedOn) || Date.parse(a.createdAt)-Date.parse(b.createdAt) || a.id.localeCompare(b.id));
  return { photos, entries:visits.map((visit,i)=>({visit,number:i+1,photos:photos.filter(p=>p.visitId===visit.id)})).reverse() };
}
