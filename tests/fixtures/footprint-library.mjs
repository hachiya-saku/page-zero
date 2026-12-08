export function library(size) {
  const places=[
    {id:'place_a',name:'河岸',countryCode:'JP',city:'北岸',position:[138,35]},
    {id:'place_b',name:'河岸',countryCode:'CN',city:'南岸',position:[140,36]}
  ];
  const visits=places.map((p,i)=>({id:'visit_'+i,placeId:p.id,visitedOn:i?'2025-12-31':'2026-01-01',createdAt:'2026-02-01T00:00:00Z',note:null}));
  const photos=Array.from({length:size},(_,i)=>{
    const index=i%2,place=places[index],visit=visits[index];
    const point=[136+((i*7919)%997)/130,32+((i*2999)%991)/220];
    const img='/samples/'+['rocket','astronaut','coffee','camera'][i%4]+'.webp?id='+i;
    return {id:'sample_'+i,title:'样本 '+(i+1),alt:'测试照片',width:640,height:480,quote:null,tags:[],exif:{},
      medium:img,large:img,thumb:img,local:i===size-1?null:visit.visitedOn+'T00:15:00',taken:null,
      position:point,coordinates:{longitude:point[0],latitude:point[1]},place:place.name,placeId:place.id,visitId:visit.id,createdAt:'2026-03-01T00:00:00Z'};
  });
  return {places,visits,photos};
}
