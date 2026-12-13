// Node development reference only. Always use through explicitly authorized explorer.
// Fixture port permits synthetic loopback tests; never expose it to user-controlled input.
import http from 'node:http';
import https from 'node:https';
import {TextDecoder} from 'node:util';
import {planCrossrefQuery} from './research-explorer.mjs';
export function createCrossrefReference({fixturePort=null,timeoutMs=8000,maxResponseBytes=1048576}={}){
 if(fixturePort!==null&&(!Number.isSafeInteger(fixturePort)||fixturePort<1024||fixturePort>65535)||!Number.isSafeInteger(timeoutMs)||timeoutMs<1||timeoutMs>15000||!Number.isSafeInteger(maxResponseBytes)||maxResponseBytes<1||maxResponseBytes>2097152)throw Error('invalid transport options');
 let active=false;
 return async function request(query){
  const plan=planCrossrefQuery(query);
  if(active)return {state:'busy'};
  active=true;
  try{
   return await new Promise(resolve=>{
    let done=false,req,res,timer;
    const finish=(result,abort=false)=>{if(done)return;done=true;clearTimeout(timer);if(abort){res?.destroy();req?.destroy();}resolve(result);};
    const fail=state=>finish({state},true);
    try{
     const local=fixturePort!==null;
     timer=setTimeout(()=>fail('timeout'),timeoutMs);
     req=(local?http:https).request({hostname:local?'127.0.0.1':'api.crossref.org',port:local?fixturePort:443,path:plan.path,method:'GET',agent:false,headers:{Accept:'application/json','Accept-Encoding':'identity','User-Agent':'Einstein-for-Zotero-Development/0.0.3 (explicit bibliographic metadata query)'}},r=>{
      res=r;if(done){r.destroy();return;}
      if(r.statusCode===429){fail('rate-limited');return;}
      if(r.statusCode!==200){fail('http-error');return;}
      if(!/^application\/json(?:\s*;|$)/i.test(r.headers['content-type']||'')||r.headers['content-encoding']&&r.headers['content-encoding']!=='identity'){fail('invalid-response');return;}
      const chunks=[];let size=0;
      r.on('data',c=>{if(done)return;size+=c.length;if(size>maxResponseBytes){fail('response-limit');return;}chunks.push(c);});
      r.on('error',()=>fail('transport-error'));r.on('aborted',()=>fail('transport-error'));
      r.on('end',()=>{if(done)return;try{finish({state:'completed',body:JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(chunks)))});}catch{fail('invalid-response');}});
     });
     req.on('error',()=>fail('transport-error'));req.end();
    }catch{fail('transport-error');}
   });
  }finally{active=false;}
 };
}
