import test from 'node:test';
import assert from 'node:assert/strict';
import {position,timeline,recentItems} from '../src/lib/footprints/model.ts';
test('public coordinates, visit ordinals, independent dates and nullable relations',()=>{
  assert.deepEqual(position({latitude:0,longitude:-12}),[-12,0]);assert.equal(position({latitude:91,longitude:10}),null);
  const places=[{id:'p',name:'甲',position:[1,0]}];
  const visits=[1,2,3].map(i=>({id:'v'+i,placeId:'p',visitedOn:'2026-02-01',createdAt:'2026-03-0'+i+'T00:00:00Z'}));
  const photos=[{id:'a',title:'单图',placeId:'p',visitId:'v1',position:[1,0],taken:'2020',createdAt:'2026-03-04T00:00:00Z'}];
  const d={places,visits,photos};
  assert.deepEqual(timeline(d,'p').entries.map(v=>[v.number,v.photos.length]),[[3,0],[2,0],[1,1]]);
  assert.deepEqual(recentItems(d).map(v=>v.id),['a','v3','v2','v1']);
});
