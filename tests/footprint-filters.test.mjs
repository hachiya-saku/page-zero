import test from 'node:test';
import assert from 'node:assert/strict';
import {allDates,filterAtlas,statistics,searchPlaces} from '../src/lib/footprints/filter.ts';
import {library} from './fixtures/footprint-library.mjs';
test('local capture day, inclusive boundaries, unknown dates, independent visits',()=>{
  const data=library(4);
  data.photos[0].taken='2025-12-31T15:15:00Z';
  data.photos[2].visitId='visit_1';
  const range={...allDates,mode:'range',start:'2026-01-01',end:'2026-01-01'};
  const view=filterAtlas(data,range);
  assert.deepEqual(view.photos.map(p=>p.id),['sample_0','sample_2']);
  assert.deepEqual(view.visits.map(v=>v.id),['visit_0']);
  assert.equal(filterAtlas(data,{...range,end:'2025-12-31'}).photos.length,0);
  assert.equal(filterAtlas(data,{...range,mode:'month',month:'2025-12'}).photos.length,1);
  assert.equal(filterAtlas(data,{...range,mode:'year',year:'2026'}).photos.length,2);
  assert.equal(filterAtlas(data,allDates).photos.length,4);
});
test('country and city deduplication, same-name search and missing regions',()=>{
  const data=library(4);
  data.places[0].city='南岸';
  data.places.push({...data.places[0],id:'place_c'},{...data.places[0],id:'place_d',city:'未知',countryCode:null});
  assert.deepEqual(statistics(data),{国家:2,城市:2,地点:4,到访:2,照片:4,记录年数:2});
  assert.equal(searchPlaces(data.places,'河岸').length,4);
  assert.equal(searchPlaces(data.places,'ｃｎ')[0].id,'place_b');
  assert.equal(searchPlaces(data.places,'山顶').length,0);
});
