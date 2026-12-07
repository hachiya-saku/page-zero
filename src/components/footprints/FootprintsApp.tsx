import {useEffect,useMemo,useState} from 'react';
import {ArrowLeft,MapPin,X} from 'lucide-react';
import PhotoDialog from '../photo/PhotoDialog';
import AtlasMap from './AtlasMap';
import {recentItems,timeline,type Atlas,type Position,type MapPhoto} from '../../lib/footprints/model';
import './footprints.css';

export default function FootprintsApp({data}:{data:Atlas}) {
  const [placeId,setPlace]=useState<string|null>(null);
  const [target,setTarget]=useState<{id:string;position:Position}|null>(null);
  const [dialog,setDialog]=useState<{photos:MapPhoto[];index:number}|null>(null);
  const [stack,setStack]=useState<MapPhoto[]>([]);
  const [notice,setNotice]=useState('');
  const [failed,setFailed]=useState(false);
  const recent=useMemo(()=>recentItems(data),[data]);
  const photoById=useMemo(()=>new Map(data.photos.map(p=>[p.id,p])),[data]);
  const place=data.places.find(p=>p.id===placeId);
  const history=useMemo(()=>placeId?timeline(data,placeId):null,[data,placeId]);
  function choosePlace(id:string) {
    const p=data.places.find(p=>p.id===id);
    if(!p)return;
    setStack([]);setPlace(id);if(p.position)setTarget({id,position:p.position});
  }
  function choosePhoto(id:string) {
    const p=photoById.get(id);
    if(p)setDialog({photos:data.photos,index:data.photos.indexOf(p)});
  }
  useEffect(()=>{
    function follow() {
      const url=new URL(location.href);
      const id=url.hash.startsWith('#photo-')?url.hash.slice(7):url.searchParams.get('photo');
      const placeKey=url.searchParams.get('place');
      setDialog(null);setStack([]);setNotice('');setPlace(null);
      if(!id && !placeKey)return;
      const p=id?photoById.get(id):null;
      const dest=data.places.find(v=>v.id===placeKey);
      if((id && !p)||(placeKey && !dest)||(p && dest && p.placeId!==dest.id)){setNotice('此位置没有可公开浏览的记录。');return;}
      if(p){setPlace(p.placeId);setTarget({id:p.id,position:p.position});}
      else if(dest){setPlace(dest.id);if(dest.position)setTarget({id:dest.id,position:dest.position});}
    }
    follow();window.addEventListener('hashchange',follow);window.addEventListener('popstate',follow);
    return ()=>{window.removeEventListener('hashchange',follow);window.removeEventListener('popstate',follow);};
  },[data,photoById]);
  function thumbnails(photos:MapPhoto[]) {
    return <div className="atlas-thumbs">{photos.map((p,i)=><button key={p.id} aria-label={'打开 '+p.title} onClick={()=>setDialog({photos,index:i})}>
      <img src={p.thumb} alt={p.alt} loading="lazy"/></button>)}</div>;
  }
  return <>
    {notice && <p role="status">{notice}</p>}
    {!recent.length && !data.places.length ? <p className="pending">暂无公开足迹。</p> :
    <div className={'atlas'+(place?' has-place':'')}>
      <div className="atlas-stage"><AtlasMap data={data} target={target} onPlace={choosePlace} onPhoto={choosePhoto}
        onLeaves={ids=>setStack(ids.map(id=>photoById.get(id)!))} onError={()=>setFailed(true)}/>
        {failed && <p className="atlas-error" role="status">地图暂不可用，可从记录列表浏览。</p>}
        {stack.length>0 && <section className="atlas-stack" aria-label="聚合照片"><header><strong>此处照片 · {stack.length}</strong>
          <button aria-label="收起照片列表" title="收起照片列表" onClick={()=>setStack([])}><X size={17}/></button></header>{thumbnails(stack)}</section>}
      </div>
      <aside className="atlas-side" aria-label="足迹记录">
        {place && history ? <>
          <button className="atlas-back" onClick={()=>{setPlace(null);setStack([]);}}><ArrowLeft size={16}/>最近新增</button>
          <h2>{place.name}</h2><p className="atlas-count">{history.entries.length} 次到访 · {history.photos.length} 张照片</p>
          <ol className="atlas-timeline">{history.entries.map(({visit,number,photos})=><li key={visit.id}>
            <div><time>{visit.visitedOn}</time><small>第 {number} 次到访</small></div>
            <div>{visit.note && <p>{visit.note}</p>}{photos.length?thumbnails(photos):<small>此次没有照片</small>}</div>
          </li>)}</ol>
          {history.photos.some(p=>!p.visitId) && <><h3>其他地点照片</h3>{thumbnails(history.photos.filter(p=>!p.visitId))}</>}
        </> : <><h2>最近新增</h2><ol className="atlas-recent">{recent.map(r=><li key={r.id}><button onClick={()=>{
          setStack([]);setPlace(r.placeId);setTarget({id:r.id,position:r.position});
        }}>{r.thumb?<img src={r.thumb} alt="" loading="lazy"/>:<MapPin size={20}/>}
          <span><strong>{r.title}</strong><small>{r.type} · {r.createdAt.slice(0,10)}</small></span></button></li>)}</ol>
          {!recent.length && <p>暂无可定位记录。</p>}
          {failed && data.photos.length>0 && <><h3>公开照片</h3>{thumbnails(data.photos)}</>}
          {data.places.some(p=>failed||!p.position) && <><h3>到访地点</h3>{data.places.filter(p=>failed||!p.position).map(p=><button className="atlas-back" key={p.id} onClick={()=>choosePlace(p.id)}>{p.name}</button>)}</>}
        </>}
      </aside>
    </div>}
    {dialog && <PhotoDialog photos={dialog.photos} initial={dialog.index} onClose={()=>setDialog(null)}
      visitAction={p=>{const id=photoById.get(p.id)?.placeId;return id?()=>{setDialog(null);choosePlace(id);}:null;}}/>}
  </>;
}
