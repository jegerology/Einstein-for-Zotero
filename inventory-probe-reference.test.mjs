import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {createInventoryProbe} from './inventory-probe-reference.mjs';
const json=(res,v)=>{res.setHeader('Content-Type','application/json');res.end(JSON.stringify(v));};
async function fixture(t,handler,options={}){
 const s=http.createServer(handler);await new Promise((resolve,reject)=>{s.once('error',reject);s.listen(0,'127.0.0.1',resolve);});
 t.after(()=>{s.closeAllConnections();return new Promise(r=>s.close(r));});
 return createInventoryProbe({enabled:true,fixturePort:s.address().port,...options});
}
test('three actual GET paths, model/language normalization, no body or authorization',async t=>{
 const seen=[];const p=await fixture(t,async(req,res)=>{let body='';for await(const c of req)body+=c;seen.push([req.method,req.url,body,req.headers.authorization??null]);
 if(req.url==='/api/tags')json(res,{models:[{name:'synthetic:latest',digest:'a'.repeat(64)}]});
 else if(req.url==='/api/v1/models')json(res,{models:[{key:'synthetic',type:'llm',loaded_instances:[],capabilities:{vision:true}},{key:'embed',type:'embedding',loaded_instances:[]}]});
 else json(res,[{code:'en',targets:['zh']},{code:'zh',targets:['en']}]);});
 const a=await p.probe('ollama'),b=await p.probe('lm-studio'),c=await p.probe('libretranslate');
 assert.equal(a.inventory.models[0].id,'synthetic:latest');assert.equal(b.inventory.models.length,1);assert.equal(b.inventory.models[0].loaded,false);assert.deepEqual(c.inventory.pairs,[['en','zh'],['zh','en']]);
 for(const x of [a,b,c]){assert.equal(x.state,'detected-unverified');assert.equal(x.inventory.identityVerified,false);assert.equal(x.sendAuthorized,false);}
 assert.deepEqual(seen,[['GET','/api/tags','',null],['GET','/api/v1/models','',null],['GET','/languages','',null]]);
});
test('disabled and pre-cancelled do not send requests',async t=>{let calls=0;const p=await fixture(t,(q,r)=>{calls++;json(r,[]);},{enabled:false});assert.equal((await p.probe('libretranslate')).state,'disabled');const q=await fixture(t,(q,r)=>{calls++;json(r,[]);});const a=new AbortController();a.abort();assert.equal((await q.probe('libretranslate',{signal:a.signal})).state,'cancelled');assert.equal(calls,0);});
test('redirect refused without second request',async t=>{let calls=0;const p=await fixture(t,(q,r)=>{calls++;r.writeHead(302,{Location:'/other'});r.end();});assert.equal((await p.probe('ollama')).state,'http-error');assert.equal(calls,1);});
test('authentication required is not ready',async t=>{const p=await fixture(t,(q,r)=>{r.writeHead(401);r.end();});assert.equal((await p.probe('lm-studio')).state,'auth-required');});
test('deadline and one in-flight request',async t=>{const p=await fixture(t,()=>{},{timeoutMs:30});const first=p.probe('ollama');assert.equal((await p.probe('lm-studio')).state,'busy');assert.equal((await first).state,'timeout');assert.equal((await p.probe('ollama')).state,'timeout');});
test('cancel active and release slot',async t=>{let count=0;let arrived;const wait=new Promise(r=>arrived=r);const p=await fixture(t,(q,r)=>{if(count++===0)arrived();else json(r,{models:[]});});const a=new AbortController(),pending=p.probe('ollama',{signal:a.signal});await wait;a.abort();assert.equal((await pending).state,'cancelled');assert.equal((await p.probe('ollama')).state,'detected-unverified');});
test('bounded response, no decompression',async t=>{let i=0;const p=await fixture(t,(q,r)=>{if(i++===0)json(r,'a'.repeat(500));else{r.setHeader('Content-Encoding','gzip');json(r,[]);}},{responseLimit:64});assert.equal((await p.probe('libretranslate')).state,'response-limit');assert.equal((await p.probe('libretranslate')).state,'invalid-response');});
test('malformed JSON, invalid UTF-8 and schema rejected',async t=>{let i=0;const p=await fixture(t,(q,r)=>{r.setHeader('Content-Type','application/json');if(i++===0)r.end('{');else if(i===2)r.end(Buffer.from([0xff]));else json(r,{models:[{name:'x',digest:'bad'}]});});for(let j=0;j<3;j++)assert.equal((await p.probe('ollama')).state,'invalid-response');});
test('unknown kind and invalid options rejected',async()=>{const p=createInventoryProbe();await assert.rejects(p.probe('constructor'),/unknown provider/);assert.throws(()=>createInventoryProbe({fixturePort:80}));assert.throws(()=>createInventoryProbe({responseLimit:65537}));});
