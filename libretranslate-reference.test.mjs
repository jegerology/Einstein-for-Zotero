import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {createLocalReference} from './libretranslate-reference.mjs';
async function fixture(t,handler,opts={}){
  const server=http.createServer(handler);await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(()=>{server.closeAllConnections();return new Promise(r=>server.close(r));});return createLocalReference({port:server.address().port,...opts});
}
const json=(res,value)=>{res.setHeader('Content-Type','application/json');res.end(JSON.stringify(value));};
test('GET language pairs and POST plain synthetic text without LLM',async t=>{let received;const c=await fixture(t,async(req,res)=>{if(req.url==='/languages'){assert.equal(req.method,'GET');return json(res,[{code:'en',name:'English',targets:['zh']}]);}let body='';for await(const part of req)body+=part;received=JSON.parse(body);assert.equal(req.url,'/translate');json(res,{translatedText:'合成译文'});},{allowSyntheticText:true});assert.deepEqual(await c.languages(),[{code:'en',targets:['zh']}]);assert.equal(await c.translateSynthetic('Synthetic text','en','zh'),'合成译文');assert.deepEqual(received,{q:'Synthetic text',source:'en',target:'zh',format:'text'});});
test('translation disabled by default; no request',async t=>{let calls=0;const c=await fixture(t,(q,r)=>{calls++;json(r,{});});await assert.rejects(c.translateSynthetic('Synthetic','en','zh'),/disabled/);assert.equal(calls,0);});
test('redirect rejected without following',async t=>{let calls=0;const c=await fixture(t,(q,r)=>{calls++;r.writeHead(302,{Location:'/other'});r.end();});await assert.rejects(c.languages(),/failed/);assert.equal(calls,1);});
test('deadline rejects stalled server',async t=>{const c=await fixture(t,()=>{},{timeoutMs:30});await assert.rejects(c.languages(),/failed/);});
test('oversized response rejected',async t=>{const c=await fixture(t,(q,r)=>json(r,'a'.repeat(500)),{responseLimit:64});await assert.rejects(c.languages(),/failed/);});
test('malformed JSON and non-JSON rejected',async t=>{let n=0;const c=await fixture(t,(q,r)=>{r.setHeader('Content-Type',n++?'text/plain':'application/json');r.end('{');});await assert.rejects(c.languages(),/failed/);await assert.rejects(c.languages(),/failed/);});
test('invalid languages or duplicate codes rejected',async t=>{const c=await fixture(t,(q,r)=>json(r,[{code:'en',targets:['zh']},{code:'en',targets:['fr']}]));await assert.rejects(c.languages(),/invalid languages/);});
test('invalid text and language never sent; non-string translation rejected',async t=>{let calls=0;const c=await fixture(t,(q,r)=>{calls++;json(r,{translatedText:['bad']});},{allowSyntheticText:true});await assert.rejects(c.translateSynthetic('a'.repeat(16385),'en','zh'),/invalid input/);await assert.rejects(c.translateSynthetic('x','../','zh'),/invalid input/);assert.equal(calls,0);await assert.rejects(c.translateSynthetic('x','en','zh'),/invalid translation/);});
test('non-200 and encoded replies rejected',async t=>{let n=0;const c=await fixture(t,(q,r)=>{if(n++===0){r.writeHead(429);r.end();}else{r.setHeader('Content-Encoding','gzip');json(r,[]);}});await assert.rejects(c.languages(),/failed/);await assert.rejects(c.languages(),/failed/);});
