import {request} from '@playwright/test';
import {VectorTile} from '@mapbox/vector-tile';
import Pbf from 'pbf';
import {writeFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
const output=process.argv[2];
const http=await request.newContext();
const samples=new Map(),fields=new Set(),seen=new Set();
try{
  const manifest=await (await http.get('https://tiles.openfreemap.org/planet')).json();
  for(const z of [6,8,10,12]){
    for(const [lon,lat] of [[139.34,35.09],[138.60,34.86],[138.728,35.36],[138.76,35.51],[139.04,35.23]]){
      const x=Math.floor((lon+180)/360*2**z),y=Math.floor((1-Math.asinh(Math.tan(lat*Math.PI/180))/Math.PI)/2*2**z);
      const tile=[z,x,y].join('/');if(seen.has(tile))continue;seen.add(tile);
      const url=manifest.tiles[0].replace('{z}',z).replace('{x}',x).replace('{y}',y);
      const res=await http.get(url);if(!res.ok())throw Error('tile '+res.status());
      const {layers}=new VectorTile(new Pbf(await res.body()));
      for(const id of ['water_name','mountain_peak','place','transportation','transportation_name']){
        const layer=layers[id];if(!layer)continue;
        for(let i=0;i<layer.length;i++){
          const p=layer.feature(i).properties;
          fields.add(id+':'+(p.class??''));
          const name=String(p.name??'');
          if(/相模湾|駿河湾|富士山|河口湖|山梨県|静岡県|神奈川県|御殿場市/.test(name) || (p.class==='rail' && name && !samples.has('rail'))){
            const key=p.class==='rail'?'rail':id+' '+name+' '+(p.ele??'');
            if(!samples.has(key))samples.set(key,{layer:id,tile,name,class:p.class,elevation:p.ele??null});
          }
        }
      }
    }
  }
  await mkdir(path.dirname(output),{recursive:true});
  await writeFile(output,JSON.stringify({tiles:[...seen],fields:[...fields].sort(),samples:[...samples.values()]},null,2)+'\n');
  console.log([...samples.values()].filter(p=>/相模湾|駿河湾|富士山|河口湖/.test(p.name)).slice(0,15));
}finally{await http.dispose();}
