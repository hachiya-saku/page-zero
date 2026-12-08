import MarkdownIt from 'markdown-it';
import texmath from 'markdown-it-texmath';
import katex from 'katex';

export function externalURL(value) {
  let url;
  try {url=new URL(value);} catch {throw Error('图片需要完整 http(s) URL');}
  if(!['https:','http:'].includes(url.protocol)||url.username||url.password)throw Error('图片需要 http(s) URL');
  return url.href;
}
function mediaRule(state,line,_end,silent) {
  const text=state.src.slice(state.bMarks[line]+state.tShift[line],state.eMarks[line]);
  const match=/^<(PhotoGallery|Photo|ExternalImage)\b(.*)\/>\s*$/.exec(text);
  if(!match){if(/^<(?:PhotoGallery|Photo|ExternalImage)\b/.test(text))throw Error('图片引用需独占一行并闭合');return false;}
  if(silent)return true;
  const [,kind,source]=match,props={};
  const attr=/\s+(\w+)=(?:"([^"]*)"|\{(true|false)\})/y;
  let i=0;
  while(source.slice(i).trim()){
    attr.lastIndex=i;const m=attr.exec(source);
    if(!m || Object.hasOwn(props,m[1]))throw Error('无效图片属性 '+text);
    props[m[1]]=m[2]??(m[3]==='true');i=attr.lastIndex;
  }
  const keys=kind==='ExternalImage'?['src','alt']:kind==='Photo'?['id']:['ids'];
  for(const k of Object.keys(props))if(![...keys,'width','align',...(kind==='ExternalImage'?[]:['showTitle','showQuote','showExif'])].includes(k))throw Error('未知图片属性 '+k);
  const width=props.width??'100%',align=props.align??'center';
  if(!/^(?:[1-9]\d?|100)%$/.test(width)||!['left','center','right'].includes(align))throw Error('无效图片宽度或对齐');
  const meta={kind,width,align};
  if(kind==='ExternalImage'){
    if(!props.alt?.trim())throw Error('外部图片需要 alt');
    Object.assign(meta,{src:externalURL(props.src),alt:props.alt});
  } else {
    const ids=kind==='Photo'?[props.id]:String(props.ids??'').trim().split(/\s+/);
    if(ids.some(id=>typeof id!=='string'||!/^[A-Za-z0-9_-]+$/.test(id)) || new Set(ids).size!==ids.length)throw Error('无效或重复的 Photo ID');
    for(const key of ['showTitle','showQuote','showExif'])if(key in props && typeof props[key]!=='boolean')throw Error('显示开关需要布尔值');
    Object.assign(meta,{ids,showTitle:props.showTitle??true,showQuote:props.showQuote??false,showExif:props.showExif??false});
  }
  const token=state.push('article_media','',0);token.meta=meta;state.line=line+1;return true;
}
const md=new MarkdownIt({html:false,linkify:false}).use(texmath,{engine:katex,delimiters:'dollars',katexOptions:{trust:false,throwOnError:true,output:'htmlAndMathml'}});
md.block.ruler.before('paragraph','article_media',mediaRule,{alt:['paragraph']});
const renderImage=md.renderer.rules.image;
md.renderer.rules.image=(tokens,index,opts,env,self)=>{
  const t=tokens[index];externalURL(t.attrGet('src'));
  if(!t.content.trim())throw Error('外部图片需要 alt');
  t.attrSet('loading','lazy');
  return renderImage(tokens,index,opts,env,self);
};
export function parseBody(source){return md.parse(source,{});}
export function idsInBody(source){return [...new Set(parseBody(source).flatMap(t=>t.meta?.ids??[]))];}
function plain(t){
  if(t.children)return t.children.map(plain).join('');
  return t.content??'';
}
export async function renderBody(source) {
  const tokens=parseBody(source),parts=[],headings=[],words=[];
  let group=[];
  function flush(){if(group.length){parts.push({html:md.renderer.render(group,md.options,{})});group=[];}}
  for(const [i,t] of tokens.entries()){
    if(t.type==='heading_open'){
      const text=plain(tokens[i+1]),id='section-'+(headings.length+1);t.attrSet('id',id);
      headings.push({id,text,level:Number(t.tag.slice(1))});
    }
    if(t.type==='article_media'){flush();parts.push({media:t.meta});continue;}
    if(t.type==='inline'||t.type==='fence'||t.type==='code_block')words.push(plain(t));
    if(t.type==='fence'){
      const {codeToHtml,bundledLanguages,bundledLanguagesAlias}=await import('shiki');
      const lang=t.info.trim().split(/\s+/)[0];
      const html=await codeToHtml(t.content,{lang:Object.hasOwn(bundledLanguages,lang)||Object.hasOwn(bundledLanguagesAlias,lang)?lang:'text',theme:'github-dark'});
      t.type='html_block';t.content=html;
    }
    group.push(t);
  }
  flush();const text=words.join(' ');
  const count=text.match(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]|[\p{L}\p{N}]+/gu)??[];
  return {parts,headings,text,minutes:Math.max(1,Math.ceil(count.length/250))};
}
