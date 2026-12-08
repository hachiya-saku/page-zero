import path from 'node:path';
import {createHash} from 'node:crypto';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {ingest} from '../../scripts/archive/snapshot.mjs';
import {readPublic} from '../../src/lib/content/public-reader.mjs';

const titles=['洞窟天光','山脊之间','溪上的石桥','雨后虹光','高地小径','谷地公路','跨谷高架桥','山坡的纹理','山谷尽头','丘陵的曲线','林线以上','峡湾暮色','山间列车','雪后湖岸','风蚀地貌','山坡礼拜堂','沿林间小路','岩洞深处','湖面日出','晨光中的田野'];
const articles=['沿着等高线阅读一张照片','雨后，光线留下了什么','同一座桥的两种距离','山脊上的留白','窗外的慢速快门','把一段路写成手记','一张照片的边缘','暮色与水面之间','相机旁边的笔记本'];
export async function auditLibrary(root,cache,japan=false) {
  const sources=JSON.parse(await readFile('tests/fixtures/visual-audit/photos.json','utf8'));
  const local=['camera','astronaut','coffee','rocket'];
  const places=['北岸','谷口','山脊','林间'].map((name,i)=>({id:'sample_place_'+i,name:'样点 · '+name,
    countryCode:null,city:null,coordinates:{longitude:135+i*.7,latitude:35+i*.23},publicCoordinates:null,locationVisibility:'exact',status:'published'}));
  const visits=Array.from({length:8},(_,i)=>({id:'sample_visit_'+i,placeId:places[i%4].id,visitedOn:(2024+Math.floor(i/4))+'-10-0'+(i+1),endedOn:null,note:'虚构到访，仅用于检验记录排版。',status:'published'}));
  if(japan){
    const sites=[['箱根汤本',139.1035,35.2335],['富士山麓',138.786,35.449],['静冈海岸',138.47,34.99],['东京',139.761,35.68]];
    for(const [i,[name,longitude,latitude]] of sites.entries()){
      Object.assign(places[i],{name:'样点 · '+name,countryCode:'JP',coordinates:{longitude,latitude}});
    }
  }
  const files=[];
  await mkdir(path.join(root,'reserved-ids'),{recursive:true});
  for(let i=0;i<sources.length+local.length;i++){
    const s=sources[i],file=s?path.join(cache,s.file):path.resolve('tests/fixtures/covers/'+local[i-sources.length]+'.webp');
    const hash=createHash('sha256').update(await readFile(file)).digest('hex');
    if(s && s.sha256!==hash)throw Error('Unexpected sample bytes: '+s.file);
    const id='photo_'+[hash.slice(0,8),hash.slice(8,12),hash.slice(12,16),hash.slice(16,20),hash.slice(20,32)].join('-');
    await writeFile(path.join(root,'reserved-ids',hash),id);
    const visit=visits[i%8],place=places[i%4],title=titles[i]??['相机与观察者','宇航员肖像','桌上的咖啡','发射前夜'][i-20];
    files.push({file,edit:{status:'published',title,alt:title,quote:s?s.author+' · '+s.license:null,tags:[s?'风景':'人物与静物'],
      showOnHomepage:[0,3,11,13,18].includes(i),exif:s?.exif??{},takenAtLocal:s?.local??null,
      placeId:place.id,visitId:visit.id,location:{source:'manual',locationVisibility:'exact',name:place.name,coordinates:i<12?places[0].coordinates:place.coordinates}}});
  }
  const stamp='2026-01-01T00:00:00Z';
  if(japan)files.unshift(...files.splice(sources.length));
  const {photos}=await ingest(root,{schemaVersion:1,files,entities:{places,visits}},cache);
  const projects=['光线笔记','步行索引','纸上目录'].map((title,i)=>({id:'sample_project_'+i,slug:'sample-project-'+i,title,status:'published',startedOn:'2025-10-0'+(i+1),
    summary:['摄影观察记录工具的排版样本。','把地点与到访串成可检索的目录。','一份以文字为主的项目档案。'][i],description:'开发预览作品，用于比较有无长文、日志与技术信息的布局。',stage:i?'筹备中':'原型',techStack:i===2?[]:['Astro','TypeScript'],coverPhotoId:null,repositoryUrl:null,demoUrl:null}));
  const posts=articles.map((title,i)=>({id:'sample_article_'+i,slug:'sample-'+i,title,status:'published',summary:'借一张照片讨论取景、光线与观看的位置。这是一篇版式预览稿。',category:i%2?'手记':'摄影',tags:['影像',i%2?'行走':'观察'],pinned:i===0,
    publishedAt:'2026-0'+(i%6+1)+'-12T09:00:00Z',createdAt:stamp,updatedAt:stamp,coverPhotoId:i%3===0?photos[i].id:null,photoIds:[photos[i].id],relatedPlaceIds:[],relatedVisitIds:[],relatedProjectIds:[projects[i%3].id],
    body:['## 观看的位置','','在这张样片里，视线先沿着明暗交界移动，然后停在边缘。试着把屏幕移远一点，同一幅画面的重心也会改变。','','> 一页之内，图像和文字需要各自的呼吸。','','<Photo id="'+photos[i].id+'" />','','## 写在图像之后','','图注与段落使用不同的阅读节奏。摄影参数保留来源记录。','','~~~js','const frame = { width: 4, height: 3 };','~~~','','## 回看','','观察止于画面，余下的一部分交给下一页。'].join('\n')}));
  const friends=['潮汐书房','半山画册','夜航笔记','林间索引','纸上风景','沿河通讯'].map((name,i)=>({id:'sample_friend_'+i,status:'published',name,group:i<3?'阅读':'影像',order:i,enabled:true,description:'虚构推荐站点 · 编辑式索引样本',avatar:null,url:'https://example.org/'+i}));
  await ingest(root,{schemaVersion:1,entities:{projects,articles:posts,friends}},cache);
  await writeFile(path.join(root,'public-profile.json'),JSON.stringify({intro:'这里用一张公开授权的风景样片检验后记的图文比例。',origin:'本页是视觉审计预览。',interests:'影像、阅读与写作的栏目排版。',closing:'翻过这一页。',photoId:photos[4].id}));
  return readPublic(root);
}
