import {useEffect,useMemo,useRef,useState,type CSSProperties} from 'react';
import {ArrowLeft,ArrowUpRight,MapPin,X} from 'lucide-react';
import {AtlasLegend} from './AtlasLegend';
import PhotoDialog from '../photo/PhotoDialog';
import AtlasMap from './AtlasMap';
import {recentItems,timeline,type Atlas,type Position,type MapPhoto} from '../../lib/footprints/model';
import {AtlasControls,DrawerHandle} from './AtlasControls';
import {allDates,filterAtlas,type Period} from '../../lib/footprints/filter';
import './footprints.css';

export default function FootprintsApp({data:all}:{data:Atlas}) {
  const hasRecords=all.places.length>0 || all.photos.length>0 || all.visits.length>0;
  const [period,setPeriod]=useState<Period>(allDates);
  const data=useMemo(()=>filterAtlas(all,period),[all,period]);
  const [layers,setLayers]=useState({places:true,photos:true});
  const [drawer,setDrawer]=useState(34);
  const [limit,setLimit]=useState(40);
  const mapped=useMemo(()=>({...data,places:layers.places?data.places:[],photos:layers.photos?data.photos:[]}),[data,layers]);
  const publicById=useMemo(()=>new Map(all.photos.map(p=>[p.id,p])),[all]);
  const [placeId,setPlace]=useState<string|null>(null);
  const [linkedVisit,setLinkedVisit]=useState<string|null>(null);
  const [target,setTarget]=useState<{id:string;position:Position}|null>(null);
  const [dialog,setDialog]=useState<{photos:MapPhoto[];index:number}|null>(null);
  const [stack,setStack]=useState<MapPhoto[]>([]);
  const [notice,setNotice]=useState('');
  const [failed,setFailed]=useState(false);
  const recent=useMemo(()=>recentItems(data),[data]);
  const photoById=useMemo(()=>new Map(data.photos.map(p=>[p.id,p])),[data]);
  const place=data.places.find(p=>p.id===placeId);
  const history=useMemo(()=>placeId?timeline(data,placeId):null,[data,placeId]);
  const panel=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    const el=panel.current?.querySelector<HTMLElement>('.record-scroll');
    if(!el)return;
    let timer:number;
    const onScroll=()=>{
      el.dataset.scrolling='';
      clearTimeout(timer);timer=window.setTimeout(()=>delete el.dataset.scrolling,450);
    };
    el.addEventListener('scroll',onScroll,{passive:true});
    return ()=>{clearTimeout(timer);el.removeEventListener('scroll',onScroll);};
  },[place?.id,hasRecords]);
  useEffect(()=>{
    const viewport=window.visualViewport;
    const resize=()=>panel.current?.style.setProperty('--visual-height',Math.round((viewport?.height??innerHeight)*.82)+'px');
    resize();viewport?.addEventListener('resize',resize);
    return ()=>viewport?.removeEventListener('resize',resize);
  },[]);
  function toggleLayer(kind:'photos'|'places',shown:boolean) {
    setLayers(previous=>({...previous,[kind]:shown}));
    if(kind==='photos')setStack([]);
    if(!shown && target && (kind==='photos')===publicById.has(target.id))setTarget(null);
  }
  function changePeriod(next:Period) {
    const visible=filterAtlas(all,next);
    const url=new URL(location.href);
    const linked=url.hash.startsWith('#photo-')?url.hash.slice(7):url.searchParams.get('photo');
    if(linked && !visible.photos.some(p=>p.id===linked)){url.hash='';url.searchParams.delete('photo');}
    if(url.searchParams.has('place') && !visible.places.some(p=>p.id===url.searchParams.get('place')))url.searchParams.delete('place');
    if(url.href!==location.href)window.history.replaceState(window.history.state,'',url);
    setPeriod(next);setLimit(40);setStack([]);setDialog(null);setNotice('');
    if(placeId && !visible.places.some(p=>p.id===placeId))setPlace(null);
    if(target && ![...visible.photos,...visible.places,...visible.visits].some(p=>p.id===target.id))setTarget(null);
  }
  function choosePlace(id:string) {
    const p=data.places.find(p=>p.id===id);
    if(!p)return;
    setStack([]);setPlace(id);setDrawer(42);if(p.position)setTarget({id,position:p.position});
  }
  function choosePhoto(id:string) {
    const p=photoById.get(id);
    if(p)setDialog({photos:data.photos,index:data.photos.indexOf(p)});
  }
  useEffect(()=>{
    function follow() {
      const url=new URL(location.href);
      const id=url.hash.startsWith('#photo-')?url.hash.slice(7):url.searchParams.get('photo');
      const placeKey=url.searchParams.get('place'),visitKey=url.searchParams.get('visit');
      setLinkedVisit(null);
      setDialog(null);setStack([]);setNotice('');setPlace(null);setTarget(null);setPeriod(allDates);
      if(!id && !placeKey)return;
      const p=id?publicById.get(id):null;
      const dest=all.places.find(v=>v.id===placeKey);
      if((visitKey && !all.visits.some(v=>v.id===visitKey && v.placeId===placeKey))||(id && !p)||(placeKey && !dest)||(p && dest && p.placeId!==dest.id)){setNotice('此位置没有可公开浏览的记录。');return;}
      if(p){setPlace(p.placeId);setTarget({id:p.id,position:p.position});}
      else if(dest){setPlace(dest.id);setLinkedVisit(visitKey);if(dest.position)setTarget({id:dest.id,position:dest.position});}
    }
    follow();window.addEventListener('hashchange',follow);window.addEventListener('popstate',follow);
    return ()=>{window.removeEventListener('hashchange',follow);window.removeEventListener('popstate',follow);};
  },[all,publicById]);
  useEffect(()=>{
    if(linkedVisit && placeId)document.getElementById('visit-'+linkedVisit)?.scrollIntoView({block:'nearest'});
  },[linkedVisit,placeId]);
  function thumbnails(photos:MapPhoto[]) {
    return <div className="atlas-thumbs">{photos.map((p,i)=><button key={p.id} aria-label={'打开 '+p.title} onClick={()=>setDialog({photos,index:i})}>
      <img src={p.thumb} alt={p.alt} loading="lazy"/></button>)}</div>;
  }
  return <>
    {notice && <p role="status">{notice}</p>}
    <AtlasControls all={all} view={data} period={period} onPeriod={changePeriod} onPlace={choosePlace}/>
    <div ref={panel} className={'atlas'+(place?' has-place':'')} style={{'--drawer':(hasRecords?drawer:0)+'%'} as CSSProperties}>
      <div className="atlas-stage"><AtlasMap data={mapped} filteredData={data} initialData={all} target={target} onPlace={choosePlace} onPhoto={choosePhoto}
        onLeaves={ids=>setStack(ids.map(id=>photoById.get(id)!))} onError={()=>setFailed(true)}/>
        <AtlasLegend layers={layers} thumb={data.photos[0]?.thumb} onToggle={toggleLayer}/>
        {failed && <p className="atlas-error" role="status">{hasRecords?'地图暂不可用，可从记录列表浏览。':'地图暂不可用。'}</p>}
        {stack.length>0 && <section className="atlas-stack" aria-label="聚合照片"><header><strong>此处照片 · {stack.length}</strong>
          <button aria-label="收起照片列表" title="收起照片列表" onClick={()=>setStack([])}><X size={17}/></button></header>{thumbnails(stack)}</section>}
      </div>
      <aside className="atlas-side" aria-label="足迹记录">{hasRecords && <><DrawerHandle height={drawer} onHeight={setDrawer}/><div className="drawer-body">
        {place && history ? <>
          <header className="atlas-side-heading"><button className="atlas-back" onClick={()=>{setPlace(null);setStack([]);}}><ArrowLeft size={16}/>最近新增</button>
          <h2>{place.name}</h2><p className="atlas-count">{history.entries.length} 次到访 · {history.photos.length} 张照片</p></header>
          <div key={place.id} className="record-scroll" role="region" aria-label="到访时间轴" tabIndex={0}>
          <ol className="atlas-timeline">{history.entries.map(({visit,number,photos})=><li id={'visit-'+visit.id} key={visit.id} aria-current={visit.id===linkedVisit?'location':undefined}>
            <div><time>{visit.visitedOn}</time><small>第 {number} 次到访</small></div>
            <div>{visit.note && <p>{visit.note}</p>}{photos.length?thumbnails(photos):<small>此次没有照片</small>}</div>
          </li>)}</ol>
          {history.photos.some(p=>!history.entries.some(e=>e.visit.id===p.visitId)) && <><h3>其他地点照片</h3>{thumbnails(history.photos.filter(p=>!history.entries.some(e=>e.visit.id===p.visitId)))}</>}
          </div>
        </> : <><header className="atlas-side-heading"><small lang="en">RECENT MEMORIES</small><h2>最近新增</h2><p className="atlas-count">{recent.length} 条记录</p></header>
          <div className="record-scroll" role="region" aria-label="最近新增记录" tabIndex={0}><ol className="atlas-recent">{recent.slice(0,limit).map(r=><li key={r.id}><button onClick={()=>{
          setStack([]);setPlace(data.places.some(p=>p.id===r.placeId)?r.placeId:null);setTarget({id:r.id,position:r.position});
        }}>{r.thumb?<img src={r.thumb} alt="" loading="lazy"/>:<MapPin size={20}/>}
          <span><strong>{r.title}</strong>{r.type==='照片' && photoById.get(r.id)?.place && <small>{photoById.get(r.id)?.place}</small>}<small>{r.type} · <time dateTime={r.createdAt}>{r.createdAt.slice(0,10)}</time></small></span><ArrowUpRight size={14} aria-hidden="true"/></button></li>)}</ol>
          {recent.length>limit && <button className="atlas-more" onClick={()=>setLimit(n=>n+40)}>显示更多记录</button>}
          {!recent.length && <p>暂无可定位记录。</p>}
          {failed && data.photos.length>0 && <><h3>公开照片</h3>{thumbnails(data.photos)}</>}
          {data.places.some(p=>failed||!p.position) && <><h3>到访地点</h3>{data.places.filter(p=>failed||!p.position).map(p=><button className="atlas-back" key={p.id} onClick={()=>choosePlace(p.id)}>{p.name}</button>)}</>}
          </div></>}
      </div></>}</aside>
    </div>
    {dialog && <PhotoDialog photos={dialog.photos} initial={dialog.index} onClose={()=>setDialog(null)}
      visitAction={p=>{const id=photoById.get(p.id)?.placeId;return id && data.places.some(v=>v.id===id)?()=>{setDialog(null);choosePlace(id);}:null;}}/>}
  </>;
}
