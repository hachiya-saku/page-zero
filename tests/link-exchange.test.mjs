import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {applicationTemplate,exchangeChannels} from '../src/lib/content/link-exchange.mjs';

test('friend applications use only explicitly configured channels', async t => {
  const root=await mkdtemp(path.join(os.tmpdir(),'link-exchange-'));
  t.after(()=>rm(root,{recursive:true,force:true}));
  async function load(config){
    await writeFile(path.join(root,'link-exchange.json'),JSON.stringify(config));
    return exchangeChannels(root);
  }
  const empty={issuesUrl:null,emailUrl:null};
  assert.deepEqual(await exchangeChannels(root),empty);
  assert.deepEqual(await load({email:'',issuesUrl:null}),empty);
  const issuesUrl='https://github.com/fixture-org/separate-inbox/issues/new?template=links.yml';
  assert.deepEqual(await load({issuesUrl}),{...empty,issuesUrl});
  const email='editor+links@example.org';
  const {emailUrl,issuesUrl:missing}=await load({email});
  assert.equal(missing,null);
  const mail=new URL(emailUrl);
  assert.equal(mail.protocol,'mailto:');
  assert.equal(mail.pathname,email);
  assert.equal(mail.searchParams.get('body').replaceAll('\r\n','\n'),applicationTemplate);
  assert.deepEqual(await load({issuesUrl,email}),{issuesUrl,emailUrl});
  for(const config of [{issuesUrl:'https://example.org/o/r/issues'}, {issuesUrl:'https://github.com/o/r'}, {email:'a@b.co?bcc=x@y.co'}, {email:'a@b.co\r\nbcc:x@y.co'}])
    await assert.rejects(load(config));
});
