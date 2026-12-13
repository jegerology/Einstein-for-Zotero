import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import http from 'node:http';
import {createTranslationJob} from './translation-job.mjs';
import {createTranslationCache} from './translation-cache.mjs';
import {createLocalReference} from './libretranslate-reference.mjs';
import {replayTaskJournal} from './task-journal.mjs';

const block=(id,text,kind='paragraph',pageIndex=0)=>({id,text,kind,pageIndex});
const digest=s=>createHash('sha256').update(s).digest('hex');
const options=(over={})=>({id:'task-1',request:{mode:'auto-local',scope:'local-library',source:'en',target:'zh',allowLocalFallback:true,order:['llm','mt']},
 observations:[{id:'llm',kind:'llm',residency:'local-verified',health:'offline',scope:'local-library',grant:'local-translation',revision:'llm-r1',pairs:[['en','zh']]},{id:'mt',kind:'mt',residency:'local-verified',health:'ready',scope:'local-library',grant:'local-translation',revision:'mt-r1',pairs:[['en','zh']]}],
 blocks:[block('p1','A synthetic paragraph.'),block('eq','x = y','equation'),block('p2','Second synthetic paragraph.','paragraph',1),block('ref','Synthetic reference.','reference',2)],
 sourceRevision:'source-r1',glossaryRevision:'glossary-r1',templateRevision:'template-r1',now:()=>1000,digest,authorize:()=>true,execute:async()=>({state:'completed',text:'合成译文'}),...over});
async function run(job){for(let i=0;i<100&&['ready','running'].includes(job.status().phase);i++)await job.step();return job.snapshot();}
test('actual local HTTP synthetic full-document flow, MT without LLM, preserves equations and references',async t=>{
 const received=[];const s=http.createServer(async(req,res)=>{let raw='';for await(const c of req)raw+=c;received.push([req.method,req.url,JSON.parse(raw)]);res.setHeader('Content-Type','application/json');res.end(JSON.stringify({translatedText:'测试译文 '+received.length}));});
 await new Promise((resolve,reject)=>{s.once('error',reject);s.listen(0,'127.0.0.1',resolve);});t.after(()=>{s.closeAllConnections();return new Promise(r=>s.close(r));});
 const client=createLocalReference({port:s.address().port,allowSyntheticText:true});const job=createTranslationJob(options({execute:async req=>({state:'completed',text:await client.translateSynthetic(req.text,req.source,req.target)})}));
 const result=await run(job);
 assert.equal(result.phase,'completed');assert.equal(result.busy,false);assert.equal(result.provider.id,'mt');assert.equal(result.completed,2);
 assert.deepEqual(received,[['POST','/translate',{q:'A synthetic paragraph.',source:'en',target:'zh',format:'text'}],['POST','/translate',{q:'Second synthetic paragraph.',source:'en',target:'zh',format:'text'}]]);
 assert.deepEqual(result.rows.map(r=>r.state),['translated','preserved','translated','preserved']);assert.equal(result.rows[2].pageIndex,1);
 assert.equal(result.rows[1].original,'x = y');assert.equal(result.rows[1].translation,null);assert.equal(result.historyPersisted,false);assert.equal(replayTaskJournal(result.journal).tasks[0].state,'completed');
});
test('preflight requires local verified provider and explicit unsafe boundary review',()=>{
 const o=options();o.observations[1].residency='unknown';assert.throws(()=>createTranslationJob(o),/no local/);
 assert.throws(()=>createTranslationJob(options({blocks:[block('long','x'.repeat(200))],maxBytes:64})),/boundary review/);
 assert.doesNotThrow(()=>createTranslationJob(options({blocks:[block('long','x'.repeat(200))],maxBytes:64,acceptHardBoundaries:true})));
});
test('fresh authorization before any dispatch and cache read',async()=>{
 let allowed=false,calls=0;const cache={get(){calls++;return null;},put(){calls++;}};const j=createTranslationJob(options({cache,authorize:()=>allowed,execute:async()=>{calls++;return {state:'completed',text:'译文'};}}));
 assert.equal((await j.step()).phase,'review-required');assert.equal(calls,0);allowed=true;assert.equal(j.resume(false).phase,'review-required');j.resume(true);assert.equal((await j.step()).completed,1);assert.equal(calls,3);
});
test('pause and resume preserves progress; single active execution',async()=>{
 let release;let calls=0;const j=createTranslationJob(options({execute:()=>{calls++;return new Promise(r=>release=r);}}));const active=j.step();assert.equal(j.status().busy,true);assert.equal((await j.step()).busy,true);j.pause();release({state:'completed',text:'译文'});assert.equal((await active).phase,'paused');assert.equal(j.status().completed,1);await j.step();assert.equal(calls,1);j.resume(true);const next=j.step();release({state:'completed',text:'第二段'});assert.equal((await next).phase,'completed');
});
test('unknown transport outcome is not retried or switched',async()=>{
 let calls=0;const j=createTranslationJob(options({execute:async()=>{calls++;throw Error('synthetic timeout');}}));assert.equal((await j.step()).phase,'unknown-outcome');j.resume(true);j.cancel();await j.step();assert.equal(calls,1);assert.equal(j.snapshot().rows[0].state,'unknown-outcome');assert.equal(replayTaskJournal(j.snapshot().journal).tasks[0].recovery,'reconcile-before-retry');
});
test('cancel during active work preserves late result as held, no more sends',async()=>{
 let release,calls=0;const j=createTranslationJob(options({execute:()=>{calls++;return new Promise(r=>release=r);}}));const p=j.step();j.cancel();j.pause();release({state:'completed',text:'译文'});assert.equal((await p).phase,'cancelled');assert.equal(j.snapshot().rows[0].state,'held-review');assert.equal(j.snapshot().rows[0].translation,'译文');await j.step();assert.equal(calls,1);
});
test('revocation while in flight suppresses normal result, preserves held review',async()=>{
 let allowed=true,release;const j=createTranslationJob(options({authorize:()=>allowed,execute:()=>new Promise(r=>release=r)}));const p=j.step();allowed=false;release({state:'completed',text:'译文'});assert.equal((await p).phase,'review-required');assert.equal(j.snapshot().rows[0].state,'held-review');assert.equal(j.resume(true).phase,'review-required');allowed=true;assert.equal(j.resume(true).phase,'review-required');assert.equal(j.reviewHeld(false).held,1);assert.equal(j.reviewHeld(true).held,0);assert.equal(j.resume(true).phase,'ready');
});
test('bounded scope/revision cache reused only for authorized matching job',async()=>{
 const cache=createTranslationCache({now:()=>1000});let calls=0;const execute=async()=>{calls++;return {state:'completed',text:'译文'};};
 await run(createTranslationJob(options({cache,execute})));assert.equal(calls,2);
 await run(createTranslationJob(options({id:'task-2',cache,execute})));assert.equal(calls,2);
 await run(createTranslationJob(options({id:'task-3',sourceRevision:'source-r2',cache,execute})));assert.equal(calls,4);
 const blocked=createTranslationJob(options({cache,execute,authorize:()=>false}));await blocked.step();assert.equal(calls,4);
});
test('provider pinned despite caller mutation; snapshots detached; invalid receipt not silently retried',async()=>{
 const o=options({execute:async req=>{assert.equal(req.provider.id,'mt');assert.equal(req.provider.revision,'mt-r1');return {state:'completed',text:''};}});const j=createTranslationJob(o);o.observations[1].revision='other';o.blocks[0].text='changed';assert.equal((await j.step()).phase,'unknown-outcome');const s=j.snapshot();assert.equal(s.rows[0].original,'A synthetic paragraph.');s.rows[0].original='changed';assert.equal(j.snapshot().rows[0].original,'A synthetic paragraph.');
});
test('cancel queued, explicit terminal failure, and preserved-only document',async()=>{
 let calls=0;const execute=async()=>{calls++;return {state:'failed'};};let j=createTranslationJob(options({execute}));j.cancel();await j.step();assert.equal(calls,0);assert.equal(j.status().phase,'cancelled');
 j=createTranslationJob(options({execute}));assert.equal((await j.step()).phase,'failed');assert.equal(calls,1);
 j=createTranslationJob(options({execute,blocks:[block('eq','x=y','equation')]}));assert.equal((await j.step()).phase,'completed');assert.equal(calls,1);
});
