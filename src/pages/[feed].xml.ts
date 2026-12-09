import {journal,imageBase,siteOrigin} from '../lib/blog/journal.mjs';
import {chapters} from '../lib/chapters';
import {brand} from '../lib/brand';
import type {APIContext} from 'astro';
export function getStaticPaths(){return siteOrigin()?['rss','sitemap'].map(feed=>({params:{feed}})):[];}
const escape=(v:string)=>v.replace(/[<>&"']/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&apos;'}[c]!));
export async function GET({params}:APIContext){
  const site=siteOrigin();
  if(params.feed==='sitemap'){
    const urls=chapters.map(c=>'<url><loc>'+escape(site+c.path)+'</loc></url>').join('');
    return new Response('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+urls+'</urlset>',{headers:{'Content-Type':'application/xml; charset=utf-8'}});
  }
  const posts=await journal(imageBase());
  const items=posts.map(p=>{const url=escape(site+'/blog/'+p.slug+'/');return '<item><title>'+escape(p.title)+'</title><link>'+url+'</link><guid>'+url+'</guid><description>'+escape(p.summary??'')+'</description><pubDate>'+new Date(p.publishedAt).toUTCString()+'</pubDate></item>';});
  return new Response('<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>'+escape(brand.name)+' · 博客</title><link>'+escape(site+'/blog/')+'</link><description>'+escape(brand.subtitle)+'</description>'+items.join('')+'</channel></rss>',{headers:{'Content-Type':'application/rss+xml; charset=utf-8'}});
}
