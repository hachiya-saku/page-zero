// Light-paper proofs. The dark reading mode continues to use the established C palette.
const base={
  sea:'#a4c9d6',lake:'#b2d3db',river:'#8fbbcb',shore:'#8eafba',
  land:'#f8f3e7',urban:'#eee6d6',building:'#dcd3c3',grass:'#dde6cd',
  wood:'#b7cda5',forest:'#a1ba91',park:'#d1dfbd',minor:'#fffdf5',
  major:'#e6c998',motor:'#ddba83',casing:'#c6bda8',rail:'#9b9b89',
  border:'#b6b7a6',ink:'#39483c',quiet:'#737d70',waterInk:'#477f91'
};

export const refinements={
  C1:{name:'清透纸感',colors:{...base,sea:'#afd4df',lake:'#bfe0e3',land:'#fbf7ea',urban:'#f3ecdf',
    wood:'#c8dcb9',forest:'#bbd3aa',grass:'#e4ecd5',major:'#ecd7ae'},
    strength:.32,shadow:'#99b193',highlight:'#fffbea',accent:'#8da582',direction:315},
  C2:{name:'自然地图册',colors:{...base,sea:'#9fc6d1',wood:'#aec99b',forest:'#9ab688',park:'#c5d9ae',
    grass:'#d7e5c4',major:'#e4c18a',motor:'#d6b071'},
    strength:.45,shadow:'#819b7c',highlight:'#fff9df',accent:'#718c6f',direction:315},
  C3:{name:'精细印刷地图',colors:{...base,shore:'#82a8b2',quiet:'#687566',major:'#e8c993'},
    strength:.41,shadow:'#879f80',highlight:'#fffae1',accent:'#7b9576',direction:315}
};
export const proofScenes={
  fuji:{name:'富士山',center:[138.748,35.386],zoom:10.1},
  hakone:{name:'箱根',center:[139.052,35.227],zoom:11.4},
  shizuoka:{name:'静冈',center:[138.445,34.995],zoom:10.15},
  tokyoBay:{name:'东京湾',center:[139.843,35.546],zoom:9.45}
};
const sized=(low,a,high,b)=>['interpolate',['linear'],['zoom'],low,a,high,b];
export function refineLayers(style,key,dark){
  const proof=refinements[key],p=proof.colors;
  style.name=proof.name;
  if(key==='C1'){
    const peak=style.layers.find(layer=>layer.id==='mountain-names');
    const name=['get','name'];
    peak.layout['text-field']=['step',['zoom'],name,10,['case',['has','ele'],['concat',name,'\n',['to-string',['get','ele']],' m'],name]];
  }
  if(dark)return style;
  for(const layer of style.layers){
    const {id,paint}=layer;
    if(layer.type==='background')paint['background-color']=p.land;
    if(layer.type==='hillshade'){
      Object.assign(paint,{'hillshade-exaggeration':proof.strength,'hillshade-shadow-color':proof.shadow,
        'hillshade-highlight-color':proof.highlight,'hillshade-accent-color':proof.accent,'hillshade-illumination-direction':proof.direction});
    }
    if(layer.type==='fill'){
      if(id==='water'){
        paint['fill-color']=['match',['get','class'],'ocean',p.sea,p.lake];
        paint['fill-outline-color']=p.shore;
      }else if(id==='building'){
        paint['fill-color']=p.building;paint['fill-outline-color']=p.casing;
      }else if(id==='landcover_wood'){
        paint['fill-color']=['match',['get','subclass'],'forest',p.forest,p.wood];
      }else{
        paint['fill-color']=id==='park'?p.park:/grass|wetland|pitch|cemetery/.test(id)?p.grass:/sand|ice/.test(id)?p.land:p.urban;
      }
    }
    if(layer.type==='line'){
      paint['line-color']=id.includes('waterway')?p.river:id.includes('boundary')?p.border:id.includes('rail')?p.rail:
        id.includes('park')?p.wood:id.includes('casing')?p.casing:id.includes('motorway')?p.motor:/primary|secondary/.test(id)?p.major:p.minor;
      if(id.includes('casing'))paint['line-opacity']=key==='C3'?.58:.43;
      if(/secondary_tertiary/.test(id))layer.filter=['all',layer.filter,['step',['zoom'],['!=',['get','class'],'tertiary'],10.5,true]];
      if(/service_track|pedestrian/.test(id))layer.minzoom=Math.max(layer.minzoom??0,13);
    }
    if(layer.type==='symbol'){
      const water=id.includes('water'),city=id.includes('city'),state=id==='label_state',peak=id==='mountain-names';
      paint['text-color']=water?p.waterInk:city||id.includes('country')?p.ink:p.quiet;
      paint['text-halo-color']=water?p.lake:p.land;
      paint['text-halo-width']=key==='C3'?1.15:1;
      if(city)layer.layout['text-size']=sized(6,12,12,key==='C3'?19:17);
      if(state){layer.maxzoom=10;layer.layout['text-size']=sized(5,11,10,15);layer.layout['text-letter-spacing']=.1;}
      if(id==='label_town')layer.layout['text-size']=sized(8,11,15,15);
      if(peak){layer.layout['text-size']=sized(8,11,14,14);layer.layout['text-padding']=key==='C3'?9:6;}
      if(water){layer.layout['text-letter-spacing']=key==='C3'?.12:.07;layer.layout['text-size']=sized(6,12,14,15);}
      if(id==='waterway_line_label')layer.minzoom=9;
    }
  }
  const parkNames={id:'named-natural-parks',type:'symbol',source:'openmaptiles','source-layer':'park',minzoom:10,
    filter:['has','name'],layout:{'text-field':['get','name'],'text-font':['Noto Sans Regular'],'text-size':12,'text-padding':10},
    paint:{'text-color':p.quiet,'text-halo-color':p.grass,'text-halo-width':1}};
  style.layers.splice(style.layers.findIndex(l=>l.id==='mountain-names'),0,parkNames);
  return style;
}
