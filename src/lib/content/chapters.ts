import {access,readFile} from 'node:fs/promises';
import path from 'node:path';
import {archiveRoot,readPublic} from './public-reader.mjs';
import {photoAsset} from './projection.mjs';

export type Friend={id:string;name:string;description:string|null;url:string;avatar:string|null;group:string|null;order:number};
type Project={id:string;title:string;summary:string|null;description:string|null;stage:string|null;techStack:string[];coverPhotoId:string|null;repositoryUrl:string|null;demoUrl:string|null;startedOn:string|null};
type Article={slug:string;title:string;publishedAt:string;relatedProjectIds:string[]};
type View={photos:{id:string}[];projects:Project[];friends:Friend[];articles:Article[]};
export async function chapterView():Promise<View>{
  const root=archiveRoot();
  try {await access(path.join(root,'current.json'));}
  catch(e){if((e as NodeJS.ErrnoException).code==='ENOENT')return {photos:[],projects:[],friends:[],articles:[]};throw e;}
  return (await readPublic(root)).view;
}
export function webLink(value:string){
  const url=new URL(value);
  if(!/^https?:\/\//i.test(value)||!['http:','https:'].includes(url.protocol)||url.username||url.password)throw Error('需要有效的 HTTP(S) 公开地址');
  return url.href;
}
export function friendGroups(rows:Friend[]){
  const groups=new Map<string,Friend[]>([['旧识',[]],['来信',[]]]);
  for(const f of [...rows].sort((a,b)=>a.order-b.order||a.id.localeCompare(b.id,'en'))){
    const key=f.group?.trim()||'未分组';
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key)!.push({...f,url:webLink(f.url),avatar:f.avatar?webLink(f.avatar):null});
  }
  return [...groups];
}
export function projectRows(view:View,base:string){
  return [...view.projects].sort((a,b)=>(b.startedOn??'').localeCompare(a.startedOn??'')||a.id.localeCompare(b.id)).map(p=>({
    ...p,cover:p.coverPhotoId?photoAsset(view,p.coverPhotoId,base):null,
    repositoryUrl:p.repositoryUrl?webLink(p.repositoryUrl):null,demoUrl:p.demoUrl?webLink(p.demoUrl):null,
    logs:view.articles.filter(a=>a.relatedProjectIds.includes(p.id)).sort((a,b)=>Date.parse(b.publishedAt)-Date.parse(a.publishedAt))
  }));
}
type Profile={intro?:string;interests?:string;origin?:string;closing?:string;photoId?:string;avatar?:string;contacts?:{name:string;url:string}[]};
export async function publicProfile():Promise<Profile>{
  let raw;
  try{raw=await readFile(path.join(archiveRoot(),'public-profile.json'),'utf8');}
  catch(e){if((e as NodeJS.ErrnoException).code==='ENOENT')return {};throw e;}
  const profile=JSON.parse(raw);
  if(!profile||typeof profile!=='object'||Array.isArray(profile))throw Error('公开后记资料需要 JSON 对象');
  for(const [k,v] of Object.entries(profile)){
    if(k==='contacts'){
      if(!Array.isArray(v)||!v.every(c=>typeof c?.name==='string'&&c.name.trim()&&typeof c.url==='string'))throw Error('无效公开联系方式');
      for(const c of v)if(!/^mailto:[^\s@?]+@[^\s@?]+\.[^\s@?]+$/.test(c.url))webLink(c.url);
    }else if(!['intro','interests','origin','closing','photoId','avatar'].includes(k)||typeof v!=='string')throw Error('无效公开资料字段 '+k);
  }
  if(profile.avatar)webLink(profile.avatar);
  return profile;
}
