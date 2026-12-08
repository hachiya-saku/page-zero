import { useEffect, useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { dimensions, keys, matches, facets, photoPath, type GalleryPhoto, type Selection, type Dimension } from '../../lib/photo/gallery';
import PhotoDialog from './PhotoDialog';

function Masonry({photos,onOpen}:{photos:GalleryPhoto[];onOpen:(i:number)=>void}) {
  const host=useRef<HTMLDivElement>(null);
  const [width,setWidth]=useState(0);
  useEffect(() => {
    const observer=new ResizeObserver(entries => setWidth(entries[0].contentRect.width));
    observer.observe(host.current!); return () => observer.disconnect();
  },[]);
  const columns=width>=1180?4:width>=720?3:2, gap=width>=1180?18:width>=720?16:12;
  const columnWidth=(width-gap*(columns-1))/columns;
  const heights=Array<number>(columns).fill(0);
  const tiles=photos.map((photo,i) => {
    const y=Math.min(...heights), column=heights.indexOf(y);
    heights[column]+=columnWidth*photo.height/photo.width+gap;
    return <a key={photo.id} aria-label={'查看 '+photo.title} href={photoPath(photo.id)}
      style={width?{position:'absolute',top:y,left:column*(columnWidth+gap),width:columnWidth}:undefined}
      onClick={e => {if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
        e.preventDefault(); e.currentTarget.focus({preventScroll:true}); onOpen(i);}}>
      <img src={photo.medium} alt={photo.alt} width={photo.width} height={photo.height} loading={i<2?'eager':'lazy'}/>
    </a>;
  });
  return <div className="masonry" ref={host} style={width?{height:Math.max(...heights)-gap,display:'block'}:undefined}>{tiles}</div>;
}
export default function Gallery({photos}:{photos:GalleryPhoto[]}) {
  const [selected,setSelected]=useState<Selection>({});
  const [index,setIndex]=useState<number|null>(null);
  const result=photos.filter(p=>matches(p,selected));
  const filtered=keys.some(k=>selected[k]?.length);
  const filters=useRef<HTMLDivElement>(null);
  useEffect(() => {
    const dismiss=(event: PointerEvent) => {
      const opened=filters.current?.querySelector<HTMLDetailsElement>('details[open]');
      if (opened && event.target instanceof Node && !opened.contains(event.target)) opened.open=false;
    };
    document.addEventListener('pointerdown',dismiss);
    return () => document.removeEventListener('pointerdown',dismiss);
  },[]);
  function toggle(key:Dimension,v:string) {
    setSelected(previous => {
      const list=previous[key]??[];
      return {...previous,[key]:list.includes(v)?list.filter(x=>x!==v):[...list,v]};
    });
  }
  return <>
    <div className="gallery-filters" ref={filters} onKeyDown={e=>{
      const popup=(e.target as HTMLElement).closest('details');
      if(e.key==='Escape' && popup?.open){popup.open=false;popup.querySelector('summary')?.focus();}
    }}>{keys.map(key=>{
      const options=facets(photos,key,selected);
      const count=selected[key]?.length ?? 0;
      return <details key={key} name="gallery-filter" onBlur={e=>{
        if(e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) e.currentTarget.open=false;
      }}>
        <summary data-active={count>0}>{dimensions[key]}{count>0 && <small>{count}</small>}</summary>
        <fieldset><legend>{dimensions[key]}</legend>{options.map(([v,n])=><label key={v}>
          <input type="checkbox" checked={selected[key]?.includes(v)??false} onChange={()=>toggle(key,v)}/><span>{v}</span><small>{n}</small></label>)}
          {!options.length && <span>暂无选项</span>}
        </fieldset>
      </details>;
    })}<button type="button" title="重置筛选" aria-label="重置筛选" disabled={!filtered} onClick={()=>setSelected({})}><RotateCcw size={16}/></button>
      <output>{result.length} 张</output></div>
    {result.length ? <Masonry photos={result} onOpen={setIndex}/> : <p className="pending">{photos.length?'没有符合条件的照片。':'暂无公开照片。'}</p>}
    {index!==null && <PhotoDialog photos={result} initial={index} onClose={()=>setIndex(null)}/>}
  </>;
}
