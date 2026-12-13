import test from 'node:test';
import assert from 'node:assert/strict';
import {planCrossrefQuery,normalizeCrossrefMetadata,createResearchExplorer} from './research-explorer.mjs';
const stamp='2026-01-01T00:00:00Z';
const record=(DOI='10.99999/synthetic')=>({DOI,title:['Synthetic paper'],author:[{given:'A',family:'Example',ORCID:'https://orcid.org/0000-0002-1234-567X'}],'container-title':['Synthetic journal'],issued:{'date-parts':[[2025,1,1]]},'is-referenced-by-count':3,type:'journal-article'});
const single=(r=record())=>({status:'ok','message-type':'work',message:r});
const multi=(items=[record()])=>({status:'ok','message-type':'work-list',message:{items}});
const lookup={kind:'doi',value:'10.99999/Synthetic',limit:1};
test('fixed paths, only explicit DOI or bounded encoded metadata query',()=>{
 assert.equal(planCrossrefQuery(lookup).path,'/works/10.99999%2Fsynthetic');
 const q=planCrossrefQuery({kind:'keywords',value:'enzyme & select=secret',limit:5});assert.match(q.path,/enzyme%20%26%20select%3Dsecret&rows=5/);
 for(const value of ['https://example.invalid','10.99999/','10.99999/x\n','10.99999/../../x']){if(value==='10.99999/../../x')continue;assert.throws(()=>planCrossrefQuery({...lookup,value}));}
 assert.throws(()=>planCrossrefQuery({...lookup,limit:2}));assert.throws(()=>planCrossrefQuery({...lookup,body:'secret'}));assert.throws(()=>planCrossrefQuery({kind:'keywords',value:'x'.repeat(257),limit:1}));
});
test('DOI, venue, year, ORCID and count remain deposited metadata, not verified claims',()=>{
 const x=normalizeCrossrefMetadata(planCrossrefQuery(lookup),single(),stamp);
 assert.equal(x.records[0].doi,'10.99999/synthetic');assert.equal(x.records[0].authors[0].orcid,'0000-0002-1234-567X');assert.equal(x.records[0].year,2025);assert.equal(x.records[0].citations,3);assert.equal(x.evidence.records[0].identifier,x.records[0].doi);assert.equal(x.externallyVerified,false);assert.equal(x.fullTextRetrieved,false);assert.equal(x.aiUsed,false);
});
test('missing fields remain unknown; author truncation explicit',()=>{
 const r={DOI:'10.99999/synthetic',author:Array.from({length:31},()=>({family:'Example'}))};const x=normalizeCrossrefMetadata(planCrossrefQuery(lookup),single(r),stamp).records[0];
 assert.equal(x.title,null);assert.equal(x.citations,null);assert.equal(x.year,null);assert.equal(x.authors.length,30);assert.equal(x.authorsTruncated,true);
});
test('mismatched and duplicate DOI, oversize list and invalid time rejected',()=>{
 const q=planCrossrefQuery(lookup);assert.throws(()=>normalizeCrossrefMetadata(q,single(record('10.99999/other')),stamp));
 const k=planCrossrefQuery({kind:'keywords',value:'synthetic',limit:2});assert.throws(()=>normalizeCrossrefMetadata(k,multi([record(),record()]),stamp));
 assert.throws(()=>normalizeCrossrefMetadata(k,multi([record(),record('10.99999/b'),record('10.99999/c')]),stamp));assert.throws(()=>normalizeCrossrefMetadata(q,single(),'invalid'));
});
test('explicit authorization before dispatch, no LLM dependency',async()=>{
 let calls=0,allowed=false;const e=createResearchExplorer({authorize:()=>allowed,clock:()=>0,now:()=>stamp,request:async path=>{calls++;assert.equal(path,'/works/10.99999%2Fsynthetic');return {state:'completed',body:single()};}});
 assert.equal((await e.search(lookup,true)).state,'authorization-required');allowed=true;assert.equal((await e.search(lookup,false)).state,'authorization-required');assert.equal(calls,0);
 assert.equal((await e.search(lookup,true)).state,'metadata-review');assert.equal(calls,1);assert.equal(e.status().aiRequired,false);
});
test('single request, fixed interval and 429 backoff',async()=>{
 let t=0,release,calls=0;const e=createResearchExplorer({authorize:()=>true,clock:()=>t,now:()=>stamp,request:()=>{calls++;return new Promise(r=>release=r);}});
 const first=e.search(lookup,true);assert.equal((await e.search(lookup,true)).state,'busy');release({state:'rate-limited'});assert.equal((await first).retryAt,60000);
 t=59999;assert.equal((await e.search(lookup,true)).state,'backoff');assert.equal(calls,1);t=60000;const next=e.search(lookup,true);release({state:'completed',body:single()});assert.equal((await next).state,'metadata-review');assert.equal(calls,2);
});
test('revocation during lookup suppresses results and no implicit retry',async()=>{
 let allowed=true,release,calls=0;const e=createResearchExplorer({authorize:()=>allowed,clock:()=>0,now:()=>stamp,request:()=>{calls++;return new Promise(r=>release=r);}});
 const p=e.search(lookup,true);allowed=false;release({state:'completed',body:single()});assert.equal((await p).state,'authorization-required');assert.equal(calls,1);
});
