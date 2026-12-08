import {useEffect,useState} from 'react';
import {Scan,MoveUp} from 'lucide-react';
import {LngLatBounds,type Map as AtlasMap} from 'maplibre-gl';
import type {Atlas} from '../../lib/footprints/model';

export function fitRecords(map:AtlasMap,records:Atlas,initial=false){
  const points=[...records.places,...records.photos].flatMap(item=>item.position?[item.position]:[]);
  if(!points.length){
    map.jumpTo({center:[0,15],zoom:1,pitch:0,bearing:0});return;
  }
  const bounds=new LngLatBounds();
  for(const point of points)bounds.extend(point);
  const container=map.getContainer();
  const padding=Math.max(1,Math.min(64,Math.floor(Math.min(container.clientWidth,container.clientHeight)*.16)));
  map.fitBounds(bounds,{padding,maxZoom:initial?7:14,duration:0,bearing:0});
}

export function MapFurniture({map,records}:{map:AtlasMap;records:Atlas}){
  const [ruler,setRuler]=useState({width:0,label:'',bearing:0});
  useEffect(()=>{
    function update(){
      const y=Math.max(0,map.getContainer().clientHeight-28);
      const left=map.unproject([24,y]),right=map.unproject([124,y]);
      const metres=left.distanceTo(right);
      if(!Number.isFinite(metres)||metres<=0)return;
      const magnitude=10**Math.floor(Math.log10(metres));
      const units=[5,2,1].find(n=>n*magnitude<=metres)??1;
      const distance=units*magnitude;
      setRuler({width:distance/metres*100,label:distance>=1000?distance/1000+' km':distance+' m',bearing:map.getBearing()});
    }
    update();map.on('move',update);map.on('resize',update);
    return ()=>{map.off('move',update);map.off('resize',update);};
  },[map]);
  return <>
    <button className="atlas-overview" type="button" title="查看全部足迹" aria-label="查看全部足迹" onClick={()=>fitRecords(map,records)}><Scan size={18}/></button>
    <div className="atlas-marginalia">
      <button className="atlas-north" title="恢复正北" aria-label="恢复正北" onClick={()=>map.rotateTo(0,{duration:0})}>
        <span>N</span><MoveUp size={20} style={{transform:'rotate('+(-ruler.bearing)+'deg)'}}/>
      </button>
      {ruler.width>0 && <div className="atlas-ruler" aria-label={'比例尺 '+ruler.label} style={{width:ruler.width}}>
        <div><span>0</span><span>{ruler.label}</span></div><i aria-hidden="true"/>
      </div>}
    </div>
  </>;
}
