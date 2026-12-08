import {useEffect,useRef,useState} from 'react';
import {Map as LibreMap,Marker,NavigationControl,type GeoJSONSource,type StyleSpecification} from 'maplibre-gl';
import {fitRecords,MapFurniture} from './MapFurniture';
import {editions,scenes,paperStyle} from '../../lib/footprints/cartography/styles.mjs';
import {refinements} from '../../lib/footprints/cartography/refinements.mjs';
import 'maplibre-gl/dist/maplibre-gl.css';
import type {Atlas,Position} from '../../lib/footprints/model';

type Props={data:Atlas; filteredData:Atlas; initialData:Atlas; target:{position:Position;id:string}|null; onPlace:(id:string)=>void; onPhoto:(id:string)=>void; onLeaves:(ids:string[])=>void; onError:()=>void};
const maxZoom=16;
type Edition=keyof typeof editions;
type Scene=keyof typeof scenes;
const initialParams=()=>new URLSearchParams(typeof window==='undefined'?'':window.location.search);
const initialEdition=()=>{const id=initialParams().get('atlas');return import.meta.env.PUBLIC_ATLAS_PROOFS==='1' && id && Object.hasOwn(editions,id)?id as Edition:null;};
const isDark=()=>getComputedStyle(document.documentElement).colorScheme==='dark';
export default function AtlasMap(props:Props) {
  const host=useRef<HTMLDivElement>(null),mapRef=useRef<LibreMap|null>(null),latest=useRef(props);
  latest.current=props;
  const [ready,setReady]=useState(false);
  const [edition,setEdition]=useState(initialEdition);
  const [scene,setScene]=useState<Scene>(()=>{const id=initialParams().get('view');return id && Object.hasOwn(scenes,id)?id as Scene:'region';});
  const editionRef=useRef<Edition|null>(edition??'C1');
  const [degraded,setDegraded]=useState('');
  const restyle=useRef<()=>void>(()=>{});
  function selectEdition(next:Edition) {
    editionRef.current=next;setEdition(next);setDegraded('');restyle.current();
  }
  function selectScene(next:Scene) {
    setScene(next);const camera=scenes[next];
    mapRef.current?.jumpTo({center:camera.center as Position,zoom:camera.zoom,bearing:0,pitch:0});
  }
  useEffect(()=>{
    if(!host.current)return;
    let map:LibreMap;
    try {
      map=new LibreMap({container:host.current,center:[0,15],zoom:1,maxZoom,renderWorldCopies:false,localIdeographFontFamily:false,
        style:paperStyle(editionRef.current,isDark()) as StyleSpecification});
    } catch {latest.current.onError();return;}
    mapRef.current=map;
    let alive=true;
    if(edition)selectScene(scene);
    else fitRecords(map,props.initialData,true);
    map.addControl(new NavigationControl({showCompass:false}),'top-right');
    const report=(event:{sourceId?:string;error:Error})=>{
      if(!alive)return;
      if(editionRef.current && (event.sourceId==='elevation'||event.error.message.includes('terrarium'))){
        if(editionRef.current==='C'||Object.hasOwn(refinements,editionRef.current)){editionRef.current='B';setDegraded('高程暂不可用，显示无晕渲版本。');restyle.current();}
      } else if(editionRef.current){
        editionRef.current=null;setDegraded('在线底图暂不可用，显示离线海岸线。');restyle.current();latest.current.onError();
      } else latest.current.onError();
    };
    map.on('error',report);
    const theme=()=>{
      const dark=isDark();
      map.setStyle(paperStyle(editionRef.current,dark) as StyleSpecification,{transformStyle:(previous,next)=>{
        for(const id of ['places','photos']){
          if(previous?.sources[id])next.sources[id]=previous.sources[id];
          const layer=previous?.layers.find(l=>l.id===id);if(layer)next.layers.push(layer);
        }
        return next;
      }});
      if(host.current)host.current.dataset.theme=dark?'dark':'light';
    };
    restyle.current=theme;
    const observer=new MutationObserver(theme),scheme=matchMedia('(prefers-color-scheme: dark)');
    observer.observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
    scheme.addEventListener('change',theme);
    map.on('load',()=>{if(host.current)host.current.dataset.theme=isDark()?'dark':'light';setReady(true);});
    const resize=new ResizeObserver(()=>map.resize());resize.observe(host.current);
    return ()=>{alive=false;resize.disconnect();observer.disconnect();scheme.removeEventListener('change',theme);map.remove();mapRef.current=null;};
  },[props.initialData]);
  useEffect(()=>{
    if(!mapRef.current || !ready)return;
    const map=mapRef.current;
    const {data}=props;
    const byPlace=new Map(data.places.map(p=>[p.id,p]));
    const photoSource={type:'FeatureCollection' as const,features:data.photos.map((p,rank)=>({type:'Feature' as const,
      properties:{rank},geometry:{type:'Point' as const,coordinates:p.position}}))};
    const placeSource={type:'FeatureCollection' as const,features:data.places.flatMap(p=>p.position?[{type:'Feature' as const,
      properties:{id:p.id},geometry:{type:'Point' as const,coordinates:p.position}}]:[])};
    const markers=new Map<string,Marker>();
    let alive=true,action=0;
    const report=()=>{if(alive)latest.current.onError();};
    async function expand(id:number,point:Position,count:number) {
      const selection=latest.current.target,seq=++action,source=map.getSource<GeoJSONSource>('photos')!;
      if(map.getZoom()<maxZoom) {
        const z=await source.getClusterExpansionZoom(id);
        if(alive && seq===action && latest.current.target===selection)map.easeTo({center:point,zoom:Math.min(maxZoom,Math.max(map.getZoom()+1,z)),duration:250});
      } else {
        const leaves=await source.getClusterLeaves(id,count,0);
        if(alive && seq===action && latest.current.target===selection)latest.current.onLeaves(leaves.map(l=>Number(l.properties!.rank)).sort((a,b)=>a-b).map(i=>data.photos[i].id));
      }
    }
    function sync() {
      const visible=new Set<string>();
      for(const kind of ['places','photos']) {
        if(!map.getSource(kind)||!map.isSourceLoaded(kind))return;
        for(const f of map.querySourceFeatures(kind)) {
          if(f.geometry.type!=='Point')continue;
          const attr=f.properties,cluster=!!attr.cluster,isPlace=kind==='places';
          const photo=isPlace?null:data.photos[Number(cluster?attr.first:attr.rank)];
          const place=isPlace?byPlace.get(attr.id):null;
          const pos=cluster?f.geometry.coordinates as Position:(place?.position??photo!.position);
          if(!map.getBounds().contains(pos))continue;
          const key=isPlace?'place:'+place!.id:cluster?'cluster:'+attr.cluster_id:'photo:'+photo!.id;
          visible.add(key);
          if(markers.has(key))continue;
          const el=document.createElement('button');
          el.className=isPlace?'atlas-dot':'atlas-pin';
          el.ariaLabel=isPlace?'地点 '+place!.name:cluster?'聚合 '+attr.point_count+' 张':'照片 '+photo!.title;
          if(!isPlace) {
            const img=document.createElement('img');img.src=photo!.thumb;img.alt='';el.append(img);
            el.dataset.count=String(attr.point_count??1);
            if(cluster){const n=document.createElement('span');n.textContent=String(attr.point_count);el.append(n);}
          }
          el.onclick=e=>{e.stopPropagation();++action;
            if(isPlace)latest.current.onPlace(place!.id);
            else if(cluster)void expand(attr.cluster_id,pos,attr.point_count).catch(report);
            else latest.current.onPhoto(photo!.id);
          };
          markers.set(key,new Marker({element:el,anchor:isPlace?'center':'bottom',offset:isPlace?[0,0]:[0,-23]}).setLngLat(pos).addTo(map));
        }
      }
      for(const [key,m] of markers)if(!visible.has(key)){m.remove();markers.delete(key);}
    }
    function settled(){
      sync();
      const el=host.current;
      if(!el)return;
      el.dataset.photos=String(data.photos.length);
      el.dataset.zoom=String(map.getZoom());
      el.dataset.center=map.getCenter().toArray().join(',');
      if(editionRef.current){
        el.dataset.renderedStyle=map.getStyle().name;
        el.dataset.bearing=String(map.getBearing());
        el.dataset.pitch=String(map.getPitch());
        el.dataset.bounds=JSON.stringify(map.getBounds().toArray());
        const density=markers.size/Math.max(1,el.clientWidth*el.clientHeight/100000);
        const diameter=Math.round(Math.max(48,Math.min(64,52+map.getZoom()-density*2)));
        el.style.setProperty('--proof-pin',diameter+'px');
      }
    }
      map.addSource('places',{type:'geojson',data:placeSource});
      map.addSource('photos',{type:'geojson',data:photoSource,cluster:true,clusterRadius:48,clusterMaxZoom:maxZoom,maxzoom:maxZoom+1,
        clusterProperties:{first:['min',['get','rank']]}});
      for(const source of ['places','photos']) map.addLayer({id:source,type:'circle',source,paint:{'circle-opacity':0}});
      map.on('idle',settled);
    return ()=>{
      alive=false;map.off('idle',settled);for(const m of markers.values())m.remove();
      if(!mapRef.current)return;
      for(const source of ['places','photos']){if(map.getLayer(source))map.removeLayer(source);if(map.getSource(source))map.removeSource(source);}
    };
  },[props.data,ready]);
  useEffect(()=>{
    const map=mapRef.current,target=props.target;
    if(!map||!target)return;
    const ring=document.createElement('i');ring.className='atlas-highlight';ring.ariaHidden='true';
    const marker=new Marker({element:ring}).setLngLat(target.position).addTo(map);
    map.easeTo({center:target.position,zoom:Math.max(map.getZoom(),9),duration:matchMedia('(prefers-reduced-motion: reduce)').matches?0:400});
    return ()=>{marker.remove();};
  },[props.target]);
  return <><div ref={host} className="atlas-map" data-refined={Object.hasOwn(refinements,edition??'C1')} aria-label="足迹地图"/>
    {mapRef.current && <MapFurniture map={mapRef.current} records={props.filteredData}/>}
    {!edition && degraded && <small role="status" className="atlas-source-status">{degraded}</small>}
    {edition && <div className="atlas-editions"><select aria-label="候选地图" value={edition} onChange={e=>selectEdition(e.target.value as Edition)}>
      {Object.entries(editions).map(([id,name])=><option key={id} value={id}>{id} · {name}</option>)}</select>
      <select aria-label="地图视角" value={scene} onChange={e=>selectScene(e.target.value as Scene)}>
        {Object.entries(scenes).map(([id,v])=><option value={id} key={id}>{v.name}</option>)}</select>
      {degraded && <small role="status">{degraded}</small>}</div>}</>;
}
