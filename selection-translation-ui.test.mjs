import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import http from 'node:http';
import {createSelectionTranslationUI} from './selection-translation-ui.mjs';
import {createTranslationJob} from './translation-job.mjs';
import {createLocalReference} from './libretranslate-reference.mjs';
const selection={text:'Synthetic PDF selection.',sourceRevision:'source-r1',pageIndex:2};
const digest=s=>createHash('sha256').update(s).digest('hex');
function job(s,execute,authorize=()=>true){return createTranslationJob({id:'synthetic-job',request:{mode:'mt-only',scope:'lib',source:'en',target:'zh',allowLocalFallback:true,order:['mt']},observations:[{id:'mt',kind:'mt',residency:'local-verified',health:'ready',scope:'lib',grant:'local-translation',revision:'mt-r1',pairs:[['en','zh']]}],blocks:[{id:'selection',text:s.text,pageIndex:s.pageIndex,kind:'paragraph'}],sourceRevision:s.sourceRevision,glossaryRevision:'g1',templateRevision:'t1',now:()=>1000,digest,authorize,execute});}
function fixture(execute,authorize=()=>true,makeJob=null){
 let created=0;
 const node=()=>({isConnected:true,children:[],textContent:'',style:{},listeners:{},hidden:false,disabled:false,attrs:{},append(...nodes){this.children.push(...nodes);},setAttribute(k,v){this.attrs[k]=v;},addEventListener(k,h){this.listeners[k]=h;},removeEventListener(k){delete this.listeners[k];},remove(){this.isConnected=false;},click(trusted=true){return this.listeners.click?.({isTrusted:trusted});}});
 const doc={createElement:node},ui=createSelectionTranslationUI({authorize,locale:'zh-CN',createJob:s=>{created++;return makeJob?makeJob(s):job(s,execute,authorize);}});
 const view=(s=selection)=>{const h=ui.mount(doc,s);const [button,cancel,output]=h.root.children;return {h,button,cancel,output};};
 return {ui,view,created:()=>created};
}
test('real HTTP synthetic translation on explicit selection click only',async t=>{
 const seen=[];const server=http.createServer(async(req,res)=>{let raw='';for await(const c of req)raw+=c;seen.push(JSON.parse(raw));res.setHeader('Content-Type','application/json');res.end(JSON.stringify({translatedText:'合成译文 <tag>'}));});
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});t.after(()=>{server.closeAllConnections();return new Promise(r=>server.close(r));});
 const client=createLocalReference({port:server.address().port,allowSyntheticText:true});
 const f=fixture(async req=>({state:'completed',text:await client.translateSynthetic(req.text,req.source,req.target)})),v=f.view();
 assert.equal(f.created(),0);await v.button.click(false);assert.equal(seen.length,0);await v.button.click();
 assert.equal(v.output.textContent,'译文\n合成译文 <tag>');assert.deepEqual(seen,[{q:selection.text,source:'en',target:'zh',format:'text'}]);await v.button.click();assert.equal(seen.length,1);
});
test('authorization denied before any job creation',async()=>{const f=fixture(async()=>{throw Error('unexpected');},()=>false),v=f.view();await v.button.click();assert.equal(f.created(),0);assert.match(v.output.textContent,/授权/);});
test('single active task across reader views; cancellation holds slot until settlement',async()=>{
 let release;const f=fixture(()=>new Promise(r=>release=r));const a=f.view(),b=f.view({...selection,pageIndex:3});const p=a.button.click();await b.button.click();assert.equal(f.created(),1);a.cancel.click();await b.button.click();assert.equal(f.created(),1);release({state:'completed',text:'迟到结果'});await p;assert.doesNotMatch(a.output.textContent,/迟到结果/);assert.equal(f.ui.status().active,false);
});
test('disposed old view cannot display result or send again',async()=>{let release;const f=fixture(()=>new Promise(r=>release=r));const a=f.view();const pending=a.button.click();const old=a.button.listeners.click;a.h.dispose();release({state:'completed',text:'迟到结果'});await pending;assert.equal(a.output.textContent,'');await old({isTrusted:true});assert.equal(f.created(),1);});
test('unknown result blocks other views until external reconciliation',async()=>{const f=fixture(async()=>{throw Error('timeout');});const a=f.view();await a.button.click();assert.equal(f.ui.status().reviewRequired,true);const b=f.view();await b.button.click();assert.equal(f.created(),1);assert.match(b.output.textContent,/不会自动重试/);});
test('revocation suppresses result after dispatch',async()=>{let allowed=true,release;const f=fixture(()=>new Promise(r=>release=r),()=>allowed);const a=f.view();const p=a.button.click();allowed=false;release({state:'completed',text:'不显示'});await p;assert.doesNotMatch(a.output.textContent,/不显示/);});
test('source plan mismatch blocks dispatch; invalid text rejected',async()=>{let calls=0;const f=fixture(null,()=>true,s=>job({...s,pageIndex:4},async()=>{calls++;return {state:'completed',text:'unexpected'};}));const a=f.view();await a.button.click();assert.equal(calls,0);assert.throws(()=>f.view({...selection,text:'x'.repeat(4097)}));assert.throws(()=>f.view({...selection,pageIndex:-1}));});
test('close invalidates all callbacks, does not dispatch on mount',async()=>{const f=fixture(async()=>({state:'completed',text:'x'}));const a=f.view();const old=a.button.listeners.click;f.ui.close();await old({isTrusted:true});assert.equal(f.created(),0);assert.equal(f.ui.status().views,0);assert.throws(()=>f.view());});
