import {access} from 'node:fs/promises';
import path from 'node:path';
import {archiveRoot,readPublic} from '../content/public-reader.mjs';
import {renderBody} from './markdown.mjs';
import {galleryPhoto} from '../content/gallery.mjs';
export async function journal(base) {
  const root=archiveRoot();
  try{await access(path.join(root,'current.json'));}catch(e){if(e.code==='ENOENT')return [];throw e;}
  const {view}=await readPublic(root);
  const photos=new Map(view.photos.map(p=>[p.id,p]));
  const articles=await Promise.all(view.articles.map(async a=>{
    const body=await renderBody(a.body??'');
    const lookup=id=>{
      const p=photos.get(id);if(!p)throw Error(a.slug+': missing public photo '+id);
      return galleryPhoto(p,view.places,base);
    };
    const parts=body.parts.map(part=>part.media?.ids?{media:{...part.media,photos:part.media.ids.map(lookup)}}:part);
    const related=[];
    for(const id of a.relatedPlaceIds){
      const p=view.places.find(v=>v.id===id);
      if(p && view.visits.some(v=>v.placeId===id))related.push({title:p.name,href:'/footprints/?place='+id});
      else if(p)related.push({title:p.name,href:null});
    }
    for(const id of a.relatedVisitIds){
      const v=view.visits.find(v=>v.id===id),p=view.places.find(p=>p.id===v?.placeId);
      if(v && p)related.push({title:p.name+' · '+v.visitedOn,href:'/footprints/?place='+p.id+'&visit='+v.id});
    }
    for(const id of a.relatedProjectIds){
      const p=view.projects.find(p=>p.id===id);
      if(p)related.push({title:p.title,href:'/projects/#project-'+p.id});
    }
    const {body:source,...meta}=a;
    return {...meta,...body,parts,related,cover:a.coverPhotoId?lookup(a.coverPhotoId):null};
  }));
  return articles.sort((a,b)=>Date.parse(b.publishedAt)-Date.parse(a.publishedAt)||a.slug.localeCompare(b.slug));
}
export const imageBase=()=>import.meta.env?.PUBLIC_IMAGE_BASE_URL||'http://127.0.0.1:4400';
export function siteOrigin(){
  const value=process.env.PAGE_ZERO_SITE_URL;
  if(!value)return null;
  const url=new URL(value);
  if(!['https:','http:'].includes(url.protocol)||url.username||url.password||url.pathname!=='/'||url.search||url.hash)throw Error('PAGE_ZERO_SITE_URL 需要站点根地址');
  return url.origin;
}
