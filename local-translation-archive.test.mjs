import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {createTranslationJob} from './translation-job.mjs';
import {createLocalTranslationArchive,bilingualText} from './local-translation-archive.mjs';
import {createArchivedTranslationSession} from './archived-translation-session.mjs';
const id='task-a',scope='lib-a';
const hash=s=>createHash('sha256').update(s).digest('hex');
const job=(over={})=>createTranslationJob({id,request:{mode:'mt-only',scope,source:'en',target:'zh',allowLocalFallback:true,order:['mt']},observations:[{id:'mt',kind:'mt',residency:'local-verified',health:'ready',scope,grant:'local-translation',revision:'mt-r1',pairs:[['en','zh']]}],blocks:[{id:'p1',text:'Synthetic text.',kind:'paragraph',pageIndex:0},{id:'p2',text:'Second paragraph.',kind:'paragraph',pageIndex:1},{id:'eq',text:'x=y',kind:'equation',pageIndex:1}],sourceRevision:'source-r1',glossaryRevision:'g1',templateRevision:'t1',now:()=>1000,digest:hash,authorize:()=>true,execute:async()=>({state:'completed',text:'合成译文'}),...over});
function fixture(t,over={}){const root=fs.mkdtempSync(path.join(os.tmpdir(),'efz-history-'));t.after(()=>fs.rmSync(root,{recursive:true,force:true}));const options={root,taskId:id,scope,explicit:true,...over};return {root,options,dir:path.join(root,id),archive:createLocalTranslationArchive(options)};}
test('actual disk: initial pending, dispatch intents, completed results, reopen and bilingual export',async t=>{
 const f=fixture(t),j=job(),s=createArchivedTranslationSession(j,f.archive,true);
 assert.equal(f.archive.inspect().recovery,'review-before-start');assert.equal(f.archive.inspect().last.snapshot.rows[0].state,'pending');
 await s.step();await s.step();assert.equal(s.status().job.phase,'completed');assert.equal(s.status().archiveRevision,5);
 const reopened=createLocalTranslationArchive(f.options),r=reopened.inspect();
 assert.equal(r.revision,5);assert.equal(r.recovery,'historical');assert.equal(r.autoResume,false);assert.equal(r.last.snapshot.completed,2);
 assert.equal(fs.readdirSync(f.dir).filter(n=>n.endsWith('.json')).length,5);
 assert.match(bilingualText(r.last.snapshot,id,scope),/Page 2 \(physical\)/);
 assert.match(bilingualText(r.last.snapshot,id,scope),/合成译文/);assert.match(bilingualText(r.last.snapshot,id,scope),/\[Original retained\]/);
 assert.throws(()=>reopened.append(5,'checkpoint',j.snapshot(),true),/terminal archive/);
 assert.throws(()=>createArchivedTranslationSession(job(),reopened,true),/existing task/);
});
test('durable dispatch intent precedes execution and persists on unresolved work',async t=>{
 const f=fixture(t);let release;
 const j=job({execute:()=>new Promise(r=>release=r)});const s=createArchivedTranslationSession(j,f.archive,true);
 const active=s.step();const r=createLocalTranslationArchive(f.options).inspect();
 assert.equal(r.last.kind,'dispatch-intent');assert.equal(r.recovery,'reconcile-before-retry');assert.equal(r.autoResume,false);
 assert.equal((await s.step()).sessionBusy,true);s.cancel();release({state:'completed',text:'迟到译文'});await active;
 const end=f.archive.inspect().last.snapshot;assert.equal(end.phase,'cancelled');assert.equal(end.rows[0].state,'held-review');assert.equal(end.rows[0].translation,'迟到译文');
 assert.doesNotMatch(bilingualText(end,id,scope),/迟到译文/);
});
test('full archive blocks before dispatch and never deletes historical records',async t=>{
 const f=fixture(t,{maxRecords:1});let calls=0;const s=createArchivedTranslationSession(job({execute:async()=>{calls++;return {state:'completed',text:'x'};}}),f.archive,true);
 await s.step();assert.equal(s.status().archiveBlocked,true);assert.equal(calls,0);assert.equal(f.archive.inspect().revision,1);
});
test('post-dispatch capacity failure preserves intent and blocks further execution',async t=>{
 const f=fixture(t,{maxRecords:2});let calls=0;const s=createArchivedTranslationSession(job({execute:async()=>{calls++;return {state:'completed',text:'x'};}}),f.archive,true);
 await s.step();assert.equal(s.status().archiveBlocked,true);assert.equal(s.snapshot().completed,1);
 await s.step();assert.equal(calls,1);assert.equal(f.archive.inspect().recovery,'reconcile-before-retry');assert.equal(f.archive.inspect().revision,2);
});
test('failed request is archived as unknown and cannot be retried',async t=>{
 const f=fixture(t);let calls=0;const s=createArchivedTranslationSession(job({execute:async()=>{calls++;throw Error('timeout');}}),f.archive,true);
 await s.step();await s.step();assert.equal(calls,1);assert.equal(f.archive.inspect().last.snapshot.phase,'unknown-outcome');assert.equal(f.archive.inspect().recovery,'reconcile-before-retry');
});
test('stale expected revision and wrong task or scope do not overwrite',t=>{
 const f=fixture(t),snapshot=job().snapshot();assert.equal(f.archive.append(0,'checkpoint',snapshot,true).state,'saved');
 const other=createLocalTranslationArchive(f.options);assert.equal(other.append(0,'checkpoint',snapshot,true).state,'conflict');
 const wrong={...snapshot,scope:'other'};assert.throws(()=>other.append(1,'checkpoint',wrong,true),/invalid snapshot/);
 assert.equal(other.inspect().revision,1);
});
test('source plan mutation and journal mutation fail closed',t=>{
 const f=fixture(t),snapshot=job().snapshot();f.archive.append(0,'checkpoint',snapshot,true);
 const altered=structuredClone(snapshot);altered.rows[0].original='Altered content';altered.rows[0].end=altered.rows[0].original.length;
 assert.throws(()=>f.archive.append(1,'checkpoint',altered,true),/source plan changed/);
 const journal=structuredClone(snapshot);journal.journal[0].at=999;assert.throws(()=>f.archive.append(1,'checkpoint',journal,true),/journal prefix changed/);
 assert.equal(f.archive.inspect().revision,1);
});
test('corrupt archive remains untouched; invalid UTF-8 and gap rejected',t=>{
 const f=fixture(t),snapshot=job().snapshot();f.archive.append(0,'checkpoint',snapshot,true);
 const first=path.join(f.dir,'00000001.json'),original=fs.readFileSync(first);const bad=Buffer.from(original);bad[1]=0xff;fs.writeFileSync(first,bad);
 assert.throws(()=>f.archive.inspect());assert.throws(()=>f.archive.append(1,'checkpoint',snapshot,true));assert.deepEqual(fs.readFileSync(first),bad);
 fs.writeFileSync(first,original);fs.renameSync(first,path.join(f.dir,'00000002.json'));assert.throws(()=>f.archive.inspect(),/gap/);
});
test('explicit enrollment and explicit append required; symlink records refused',t=>{
 const f=fixture(t),snapshot=job().snapshot();assert.throws(()=>createLocalTranslationArchive({...f.options,explicit:false}));
 assert.throws(()=>f.archive.append(0,'checkpoint',snapshot,false));
 const target=path.join(f.root,'other.json');fs.writeFileSync(target,'{}');
 fs.symlinkSync(target,path.join(f.dir,'00000001.json'));assert.throws(()=>f.archive.inspect(),/unsafe archive record/);assert.equal(fs.readFileSync(target,'utf8'),'{}');
});
test('paused and resumed job archives each change without automatic recovery',async t=>{
 const f=fixture(t),s=createArchivedTranslationSession(job(),f.archive,true);s.pause();assert.equal(f.archive.inspect().last.snapshot.phase,'paused');
 s.resume(false);assert.equal(s.status().job.phase,'paused');s.resume(true);assert.equal(s.status().job.phase,'ready');await s.step();s.pause();assert.equal(f.archive.inspect().last.snapshot.completed,1);assert.equal(f.archive.inspect().recovery,'review-before-start');s.resume(true);await s.step();assert.equal(f.archive.inspect().recovery,'historical');
});
