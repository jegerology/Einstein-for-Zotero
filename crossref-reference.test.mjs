import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {createResearchExplorer} from './research-explorer.mjs';
import {createCrossrefReference} from './crossref-reference.mjs';
const q={kind:'doi',value:'10.99999/synthetic',limit:1};
const fixture=async(t,handler,opts={})=>{const s=http.createServer(handler);await new Promise((ok,no)=>{s.once('error',no);s.listen(0,'127.0.0.1',ok);});t.after(()=>{s.closeAllConnections();return new Promise(r=>s.close(r));});return createCrossrefReference({fixturePort:s.address().port,...opts});};
const json=(r,v)=>{r.setHeader('Content-Type','application/json');r.end(JSON.stringify(v));};
test('actual synthetic HTTP DOI lookup from authorized explorer',async t=>{
 const seen=[];const request=await fixture(t,async(req,res)=>{let body='';for await(const c of req)body+=c;seen.push([req.method,req.url,body,req.headers.cookie??null,req.headers.authorization??null]);json(res,{status:'ok','message-type':'work',message:{DOI:q.value,title:['Synthetic paper']}});});
 const explorer=createResearchExplorer({request,authorize:()=>true,now:()=>'2026-01-01T00:00:00Z',clock:()=>0});
 assert.equal((await explorer.search(q,false)).state,'authorization-required');assert.equal(seen.length,0);
 const r=await explorer.search(q,true);assert.equal(r.state,'metadata-review');assert.equal(r.records[0].title,'Synthetic paper');assert.deepEqual(seen,[['GET','/works/10.99999%2Fsynthetic','',null,null]]);
});
test('redirect, 429 and other status never retry',async t=>{
 let i=0;const request=await fixture(t,(q,r)=>{i++;if(i===1)r.writeHead(302,{Location:'/other'});else r.writeHead(i===2?429:503);r.end();});
 assert.equal((await request(q)).state,'http-error');assert.equal((await request(q)).state,'rate-limited');assert.equal((await request(q)).state,'http-error');assert.equal(i,3);
});
test('timeout and bounded in-flight request',async t=>{const request=await fixture(t,()=>{},{timeoutMs:50});const p=request(q);assert.equal((await request(q)).state,'busy');assert.equal((await p).state,'timeout');});
test('oversize, compressed and malformed response rejected',async t=>{
 let i=0;const request=await fixture(t,(q,r)=>{if(i++===0)json(r,'x'.repeat(200));else if(i===2){r.setHeader('Content-Encoding','gzip');json(r,{});}else{r.setHeader('Content-Type','application/json');r.end(Buffer.from([0xff]));}},{maxResponseBytes:100});
 assert.equal((await request(q)).state,'response-limit');assert.equal((await request(q)).state,'invalid-response');assert.equal((await request(q)).state,'invalid-response');
});
test('raw URL or extra body cannot be passed',async()=>{const request=createCrossrefReference();await assert.rejects(request('https://example.invalid'));await assert.rejects(request({...q,body:'synthetic'}));});
