import test from 'node:test';
import assert from 'node:assert/strict';
import { facets,matches,sortPhotos } from '../src/lib/photo/gallery.ts';
test('facets count other dimensions, retain zero-count selections and combine values',()=>{
  const rows=[
    {id:'b',tags:['夜'],exif:{camera:'A'},local:'2026-02-01T00:02:00'},
    {id:'a',tags:['晴'],exif:{camera:'B'},taken:'2026-02-01T00:02:00+09:00'},
    {id:'c',tags:['晴'],exif:{camera:'新增机型'}},
  ];
  assert.deepEqual(sortPhotos(rows).map(p=>p.id),['a','b','c']);
  assert.deepEqual(rows.filter(p=>matches(p,{tags:['夜','晴'],camera:['A']})).map(p=>p.id),['b']);
  assert.deepEqual(rows.filter(p=>matches(p,{tags:['夜'],camera:['B']})),[]);
  assert.deepEqual(Object.fromEntries(facets(rows,'camera',{camera:['B'],tags:['夜']})),{A:1,B:0});
  assert.equal(facets(rows,'month',{})[0][0],'2026-02');
  assert.ok(facets(rows,'camera',{}).some(([v])=>v==='新增机型'));
});
