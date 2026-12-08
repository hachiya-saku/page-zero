import {journal,imageBase,siteOrigin} from '../lib/blog/journal.mjs';
export function getStaticPaths(){return siteOrigin()?[{params:{feed:'rss'}}]:[];}
const escape=(v:string)=>v.replace(/[<>&"']/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&apos;'}[c]!));
export async function GET(){
  const site=siteOrigin(),posts=await journal(imageBase());
  const items=posts.map(p=>{const url=escape(site+'/blog/'+p.slug+'/');return '<item><title>'+escape(p.title)+'</title><link>'+url+'</link><guid>'+url+'</guid><description>'+escape(p.summary??'')+'</description><pubDate>'+new Date(p.publishedAt).toUTCString()+'</pubDate></item>';});
  return new Response('<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>第零页 · 博客</title><link>'+escape(site+'/blog/')+'</link><description>第零页公开文章</description>'+items.join('')+'</channel></rss>',{headers:{'Content-Type':'application/rss+xml; charset=utf-8'}});
}
