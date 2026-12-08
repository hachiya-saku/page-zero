import type {Atlas,Place} from './model';
export type Period = { mode:'all'|'year'|'month'|'range'; year:string; month:string; start:string; end:string };
export const allDates:Period={mode:'all',year:'',month:'',start:'',end:''};
export function inPeriod(date:string|null, p:Period) {
  if(p.mode==='all')return true;
  if(!date)return false;
  const day=date.slice(0,10);
  if(p.mode==='year')return day.startsWith(p.year+'-');
  if(p.mode==='month')return day.startsWith(p.month+'-');
  return (!p.start||day>=p.start)&&(!p.end||day<=p.end);
}
export function filterAtlas(data:Atlas,p:Period):Atlas {
  if(p.mode==='all')return data;
  const visits=data.visits.filter(v=>inPeriod(v.visitedOn,p));
  const ids=new Set(visits.map(v=>v.placeId));
  return {visits,places:data.places.filter(v=>ids.has(v.id)),photos:data.photos.filter(v=>inPeriod(v.local??v.taken,p))};
}
export function statistics(data:Atlas) {
  const countries=new Set<string>(),cities=new Set<string>();
  for(const p of data.places) {
    if(!p.countryCode)continue;
    countries.add(p.countryCode);
    const city=p.city?.normalize('NFKC').trim();
    if(city)cities.add(p.countryCode+'/'+city.toLowerCase());
  }
  return {'国家':countries.size,'城市':cities.size,'地点':data.places.length,'到访':data.visits.length,'照片':data.photos.length,'记录年数':new Set(data.visits.map(v=>v.visitedOn.slice(0,4))).size};
}
export function region(p:Place) {return [p.countryCode,p.city].filter(Boolean).join(' · ') || p.id;}
export function searchPlaces(places:Place[],query:string) {
  const term=query.trim().normalize('NFKC').toLowerCase();
  return places.filter(p=>[p.name,region(p),p.id].some(v=>v.normalize('NFKC').toLowerCase().includes(term)));
}
