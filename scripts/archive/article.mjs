import {parse} from 'yaml';
import {idsInBody,renderBody} from '../../src/lib/blog/markdown.mjs';
export async function articleFromFile(source) {
  const match=/^\uFEFF?---\r?\n([\s\S]*?)\r?\n---[ \t]*\r?\n([\s\S]*)$/.exec(source);
  if(!match)throw Error('文章缺少 YAML frontmatter');
  const meta=parse(match[1]),body=match[2];
  if(!meta||!meta.id||!meta.slug||!meta.title)throw Error('文章需要 id、slug 和 title');
  if('body' in meta || 'photoIds' in meta)throw Error('正文和 photoIds 由导入生成');
  await renderBody(body);
  return {summary:null,category:null,tags:[],pinned:false,publishedAt:null,coverPhotoId:null,
    relatedPlaceIds:[],relatedVisitIds:[],relatedProjectIds:[],...meta,body,photoIds:idsInBody(body)};
}
