import assert from 'node:assert/strict';
import test from 'node:test';
import {articleFromFile} from '../scripts/archive/article.mjs';
import {renderBody,idsInBody} from '../src/lib/blog/markdown.mjs';
test('article resources, code literals, frontmatter, formula, heading and external image validation',async()=>{
  const source=['## 同名','## 同名','','~~~md','<Photo id="literal" />','~~~','','<PhotoGallery ids="a b" width="60%" align="right" showTitle={false} />','','面积 $x^2$。'].join('\n');
  assert.deepEqual(idsInBody(source),['a','b']);
  const a=await articleFromFile('---\nid: sample\nslug: sample\ntitle: 技术稿\n---\n'+source);
  assert.equal(a.status,undefined);
  const body=await renderBody(a.body);
  assert.deepEqual(body.headings.map(h=>h.id),['section-1','section-2']);
  assert.ok(body.parts.some(p=>p.html?.includes('katex')));
  assert.ok(body.parts.some(p=>p.html?.includes('shiki')));
  assert.equal(body.parts.find(p=>p.media).media.showTitle,false);
  await assert.rejects(renderBody('![图](relative.webp)'),/http/);
  await assert.rejects(renderBody('<ExternalImage src="file:///a" alt="图" />'),/http/);
  await assert.rejects(articleFromFile('---\nid: x\n---\n'),/slug/);
  assert.throws(()=>idsInBody('<Photo id="x" width="200vw" />'),/宽度/);
});
