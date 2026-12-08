import {ChevronDown,Eye,EyeOff} from 'lucide-react';

type Layer='places'|'photos';
export function AtlasLegend({layers,thumb,onToggle}:{layers:Record<Layer,boolean>;thumb?:string;onToggle:(layer:Layer,shown:boolean)=>void}){
  return <details className="atlas-legend" open>
    <summary><span><small lang="en">MAP LEGEND</small><strong>凡例</strong></span><ChevronDown size={16}/></summary>
    <div className="atlas-legend-items">
      {(['places','photos'] as const).map(layer=><label key={layer}>
        {layer==='places'?<i className="key-dot" aria-hidden="true"/>:thumb?<img className="key-photo" src={thumb} alt=""/>:<i className="key-pin" aria-hidden="true"/>}
        <span>{layer==='places'?'地点圆点':'照片气泡'}</span>
        <input type="checkbox" checked={layers[layer]} onChange={e=>onToggle(layer,e.target.checked)}/>
        {layers[layer]?<Eye size={17} aria-hidden="true"/>:<EyeOff size={17} aria-hidden="true"/>}
      </label>)}
      <p><i className="key-cluster" aria-hidden="true">3</i>聚合数字为照片张数</p>
    </div>
  </details>;
}
