import path from 'node:path';
import {createHash} from 'node:crypto';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {ingest} from '../../scripts/archive/snapshot.mjs';
import {readPublic} from '../../src/lib/content/public-reader.mjs';

const titles=['洞窟天光','山脊之间','溪上的石桥','雨后虹光','高地小径','谷地公路','跨谷高架桥','山坡的纹理','山谷尽头','丘陵的曲线','林线以上','峡湾暮色','山间列车','雪后湖岸','风蚀地貌','山坡礼拜堂','沿林间小路','岩洞深处','湖面日出','晨光中的田野'];
const articles=['沿着等高线阅读一张照片','雨后，光线留下了什么','同一座桥的两种距离','山脊上的留白','窗外的慢速快门','把一段路写成手记','一张照片的边缘','暮色与水面之间','相机旁边的笔记本'];
export async function auditLibrary(root,cache,japan=false,closingEdition=false) {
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
  if(closingEdition){
    const covers=await ingest(root,{schemaVersion:1,files:[
      {file:path.resolve('docs/evidence/atlas-ui/1440-light.jpg'),edit:{status:'published',title:'寻迹地图界面',alt:'寻迹地图的实际页面截图'}},
      {file:path.resolve('docs/evidence/phase075f/1440-light-index-after.jpg'),edit:{status:'published',title:'博客目录界面',alt:'博客图文目录的实际页面截图'}}
    ]},cache);
    Object.assign(projects[2],{title:'寻迹地图册',summary:'把旅途中的抵达、停留和照片放回地图。',description:'从一个地点出发，沿着时间轴翻看几次到访之间的变化。此处用已实现的地图界面演示作品档案。',coverPhotoId:covers.photos[0].id,techStack:['MapLibre GL JS','TypeScript'],stage:'预览',repositoryUrl:'https://github.com/hachiya-saku/page-zero'});
    Object.assign(projects[1],{title:'纸上目录',summary:'为文字和摄影编一本持续更新的目录。',description:'把长篇手记、拍摄笔记和短文按主题归档。',coverPhotoId:covers.photos[1].id,techStack:['Astro','Markdown']});
    friends[0].group='来信';
    friends[0].description='在信纸上记下一天。';
    if(process.env.PAGE_ZERO_SITE_URL){
      const assets=(await readPublic(root)).view.photos;
      for(const [i,friend] of friends.entries()){
        if(i%2===0)friend.avatar=new URL('/objects/'+assets[i].image.variants.medium.path,process.env.PAGE_ZERO_SITE_URL).href;
      }
    }
    for (const [i,name] of ['山麓通信','远岸印刷室','早窗','手帖存档','风向笔记','街角暗房','湖畔阅览室','夜车小报','慢门手记'].entries()){
      friends.push({...friends[1],id:'edition_friend_'+i,name,order:i+10,group:'阅读',url:'https://example.org/journal/'+(i+1),description:i%2?'文字与摄影的个人手记。':'收集散步途中的光线、街区的旧招牌和读到一半的书，把这些细节整理成每月寄出的通信。'});
    }
  }
  await ingest(root,{schemaVersion:1,entities:{projects,articles:posts,friends}},cache);
  await writeFile(path.join(root,'public-profile.json'),JSON.stringify({intro:'这里用一张公开授权的风景样片检验后记的图文比例。',origin:'本页是视觉审计预览。',interests:'影像、阅读与写作的栏目排版。',closing:'翻过这一页。',photoId:photos[4].id}));
  if(closingEdition)await writeFile(path.join(root,'public-profile.json'),JSON.stringify({
    intro:'欢迎翻到这本小杂志的最后一页。这里留给摄影之外的几句话，也留给下一次相遇。',origin:'让散落的文字、照片和旅行记录，在同一本档案里相遇。',interests:'在一张照片前停留，在一段文字旁做笔记。',closing:'翻过这一页，故事还在继续。',photoId:photos[15].id,contacts:[{name:'项目仓库',url:'https://github.com/hachiya-saku/page-zero'}]
  }));
  return readPublic(root);
}
