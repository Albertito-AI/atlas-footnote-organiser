import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import service from '../worker/index.js';

const sql = readFileSync(new URL('../drizzle/0000_conversion_failures.sql',import.meta.url),'utf8');
const atlas='https://albertito-ai.github.io';
function setup() {
  const db=new DatabaseSync(':memory:'); db.exec(sql);
  const env={DB:{prepare:q=>({bind:(...args)=>({run:()=>({success:true,meta:db.prepare(q).run(...args)})})})}};
  const data={id:crypto.randomUUID(),reason:'shortReference',style:'apa',output:'reference'};
  const request=(path='/v1/failures',body=data,method='POST',origin=atlas)=>service.fetch(new Request('https://example.test'+path,{method,headers:{origin,'Content-Type':'application/json'},...(method==='POST'?{body:JSON.stringify(body)}:{})}),env);
  return {db,data,request};
}
test('only explicitly shared text persists and retries are idempotent',async()=>{
  const {db,data,request}=setup();
  assert.equal((await request()).status,200);
  assert.equal((await request()).status,200);
  assert.equal(db.prepare('SELECT count(*) AS n,example FROM conversion_failures').get().n,1);
  assert.equal(db.prepare('SELECT example FROM conversion_failures').get().example,null);
  for (const consent of [false,undefined]) assert.equal((await request('/v2/examples',{...data,consent,example:'private'})).status,400);
  const share={...data,consent:true,example:'Edited example'};
  assert.equal((await request('/v1/examples',share)).status,410);
  assert.equal(db.prepare('SELECT example FROM conversion_failures').get().example,null);
  assert.equal((await request('/v2/examples',share)).status,200);
  assert.equal((await request('/v2/examples',share)).status,200);
  assert.equal((await request('/v2/examples',{...share,example:'overwritten'})).status,409);
  assert.equal(db.prepare('SELECT example FROM conversion_failures').get().example,'Edited example');
  assert.equal((await request('/v2/examples',{...share,id:crypto.randomUUID()})).status,200);
});
test('the public interface refuses arbitrary fields, disallowed origins and read requests',async()=>{
  const {data,request,db}=setup();
  for (const body of [{...data,raw:'citation'},{...data,reason:'raw input'},{...data,id:'short'},[]]) assert.equal((await request('/v1/failures',body)).status,400);
  assert.equal((await request('/v1/failures',data,'POST','https://other.test')).status,403);
  assert.equal((await request('/v1/failures',null,'GET')).status,405);
  assert.equal((await request('/v1/failures',null,'OPTIONS')).headers.get('Access-Control-Allow-Origin'),atlas);
  assert.equal((await request('/v2/examples',{...data,consent:true,example:'a'.repeat(25000)})).status,400);
  db.close();
  assert.equal((await request()).status,503);
});
test('the public notice moved, while health and report paths stay available',async()=>{
  const {request}=setup();
  for (const method of ['GET','HEAD']) {
    const response=await request('/',null,method);
    assert.equal(response.status,308);
    assert.equal(response.headers.get('location'),'https://alberttansinhon.com/atlas-footnote-organiser/#diagnostics');
  }
  assert.equal((await request('/health',null,'GET')).status,200);
});
test('the custom domain can submit a minimal report and lookalikes remain blocked', async()=>{
  const {data,request,db}=setup();
  const domain='https://alberttansinhon.com';
  for(const testOrigin of [domain+'.test','https://www.alberttansinhon.com','null','http://alberttansinhon.com']) {
    const denied=await request('/v1/failures',data,'POST',testOrigin);
    assert.equal(denied.status,403);
    assert.equal(denied.headers.has('access-control-allow-origin'),false);
  }
  assert.equal((await request('/v1/failures',null,'OPTIONS',domain)).headers.get('access-control-allow-origin'),domain);
  assert.equal((await request('/v1/failures',data,'POST',domain)).status,200);
  assert.equal((await request('/v2/examples',{...data,consent:false,example:'Do not share'},'POST',domain)).status,400);
  assert.equal(db.prepare('SELECT example FROM conversion_failures').get().example,null);
  db.close();
});
