import liberty from './liberty.json' with {type:'json'};
import {refinements,proofScenes,refineLayers} from './refinements.mjs';

export const editions={A:'Paper Atlas',B:'Detailed Cartography',C:'Shaded Relief Atlas',C1:refinements.C1.name,C2:refinements.C2.name,C3:refinements.C3.name};
export const scenes={
  ...proofScenes,
  japan:{name:'日本全境',center:[137.6,37.8],zoom:4.1},
  region:{name:'富士山与关东',center:[138.98,35.42],zoom:8.1},
  city:{name:'箱根',center:[139.043,35.236],zoom:12.4},
  street:{name:'箱根汤本街区',center:[139.1035,35.2335],zoom:16},
};
const light={land:'#f0ede4',urban:'#e7e2d6',building:'#d8d3c7',grass:'#dde2d1',wood:'#c8d4bc',park:'#d5deca',
  sea:'#b8ccd0',lake:'#c1d3d5',river:'#a6bec3',shore:'#a5b9bc',minor:'#fcfaf4',major:'#e6dcc5',motor:'#d6c19c',
  casing:'#bdb5a3',rail:'#a4a396',border:'#b4b3a7',ink:'#50564d',quiet:'#707568',waterInk:'#577d86'};
const night={land:'#383b35',urban:'#40423b',building:'#505249',grass:'#384638',wood:'#304336',park:'#344539',
  sea:'#283c42',lake:'#30464c',river:'#47626a',shore:'#506466',minor:'#56594e',major:'#686655',motor:'#857854',
  casing:'#42443c',rail:'#737468',border:'#676c61',ink:'#d9d9ca',quiet:'#adb3a2',waterInk:'#99bbc0'};
const vector={type:'vector',url:'https://tiles.openfreemap.org/planet'};
const dem={type:'raster-dem',tiles:['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'],
  tileSize:256,maxzoom:13,encoding:'terrarium',attribution:'Terrain © <a href="https://github.com/tilezen/joerd/blob/master/docs/attribution.md">Mapzen &amp; elevation data contributors</a>'};

export function paperStyle(edition,dark) {
  if(Object.hasOwn(refinements,edition))return refineLayers(paperStyle('C',dark),edition,dark);
  const p=dark?night:light;
  if(!editions[edition]) return {version:8,glyphs:liberty.glyphs,transition:{duration:0,delay:0},sources:{
    land:{type:'geojson',data:'/maps/land-50m.json',attribution:'<a href="https://www.naturalearthdata.com/">Natural Earth</a>'}},
    layers:[{id:'water',type:'background',paint:{'background-color':p.sea}},{id:'land',type:'fill',source:'land',paint:{'fill-color':p.land,'fill-outline-color':p.shore}}]};
  const simple=edition==='A';
  const layers=[];
  for(const original of liberty.layers) {
    const l=structuredClone(original),id=l.id;
    if(l.type==='raster'||l.type==='fill-extrusion'||/shield|one_way|area_pattern|^poi_r/.test(id)) continue;
    if(simple && /hatching|_track_casing|pitch|cemetery|hospital|school|park_outline|tunnel_.*casing/.test(id)) continue;
    const paint=l.paint??={};
    if(l.type==='background') paint['background-color']=p.land;
    if(l.type==='fill') {
      const fill=id==='water'?['match',['get','class'],'ocean',p.sea,p.lake]:
        id==='building'?p.building:id.includes('wood')?p.wood:id.includes('park')?p.park:
        /grass|wetland|pitch|cemetery/.test(id)?p.grass:/sand|ice/.test(id)?p.land:p.urban;
      l.paint={'fill-color':fill};
      if(id==='water') l.paint['fill-outline-color']=p.shore;
      if(id==='building'){delete l.maxzoom;l.minzoom=simple?15:13;l.paint['fill-outline-color']=simple?p.building:p.casing;}
    }
    if(l.type==='line'){
      paint['line-color']=id.includes('waterway')?p.river:id.includes('boundary')?p.border:id.includes('rail')?p.rail:
        id.includes('park')?p.wood:id.includes('casing')?p.casing:id.includes('motorway')?p.motor:/primary|secondary/.test(id)?p.major:p.minor;
      if(id.includes('casing'))paint['line-opacity']=simple?.32:.65;
      if(simple && /minor|service_track|pedestrian/.test(id)) l.minzoom=Math.max(l.minzoom??0,15);
    }
    if(l.type==='symbol'){
      if(!l.layout?.['text-field']) continue;
      for(const key of Object.keys(l.layout)) if(key.startsWith('icon-')) delete l.layout[key];
      delete paint['icon-color'];
      const water=id.includes('water'),country=id.includes('country'),state=id==='label_state';
      l.layout['text-field']=['coalesce',['get','name'],['get','name:nonlatin'],['get','name:latin']];
      l.layout['text-font']=[country||id.includes('city')?'Noto Sans Bold':'Noto Sans Regular'];
      l.layout['text-letter-spacing']=country?.12:water||state?.06:0;
      l.paint={'text-color':water?p.waterInk:country||id.includes('city')?p.ink:p.quiet,'text-halo-color':water?p.lake:p.land,'text-halo-width':1.2};
      if(id==='poi_transit'){l.minzoom=simple?15:13;l.layout['text-offset']=[0,0];}
      if(simple && /village|label_other|highway-name-minor/.test(id)) l.minzoom=Math.max(l.minzoom??0,15);
    }
    layers.push(l);
  }
  const peak={id:'mountain-names',type:'symbol',source:'openmaptiles','source-layer':'mountain_peak',minzoom:simple?10:8,
    layout:{'text-field':['get','name'],'text-font':['Noto Sans Regular'],'text-size':12,'text-padding':5},
    paint:{'text-color':p.quiet,'text-halo-color':p.land,'text-halo-width':1.3}};
  layers.splice(layers.findIndex(l=>l.type==='symbol'),0,peak);
  const sources={openmaptiles:vector};
  if(edition==='C'){
    sources.elevation=dem;
    layers.splice(layers.findIndex(l=>l.id==='waterway_tunnel'),0,{id:'relief',type:'hillshade',source:'elevation',minzoom:5,
      paint:{'hillshade-exaggeration':.34,'hillshade-illumination-direction':315,'hillshade-shadow-color':dark?'#162628':'#778477',
        'hillshade-highlight-color':dark?'#717761':'#fffbea','hillshade-accent-color':dark?'#33423b':'#a4ac97'}});
  }
  return {version:8,name:editions[edition],glyphs:liberty.glyphs,transition:{duration:0,delay:0},sources,layers};
}
