// Node-only development reference. No authorization, model loading or document transfer.
import http from 'node:http';
import {TextDecoder} from 'node:util';
import {normalizeInventory} from './provider-inventory.mjs';
const routes=Object.freeze({ollama:[11434,'/api/tags'],'lm-studio':[1234,'/api/v1/models'],libretranslate:[5000,'/languages']});
export function createInventoryProbe({enabled=false,timeoutMs=1500,responseLimit=65536,fixturePort=null}={}){
 if(typeof enabled!=='boolean'||!Number.isSafeInteger(timeoutMs)||timeoutMs<1||timeoutMs>10000||!Number.isSafeInteger(responseLimit)||responseLimit<1||responseLimit>65536||fixturePort!==null&&(!Number.isSafeInteger(fixturePort)||fixturePort<1024||fixturePort>65535))throw Error('invalid options');
 let active=false;
 const unavailable=(kind,state)=>({kind,state,inventory:null,sendAuthorized:false});
 return Object.freeze({
  async probe(kind,{signal}={}){
   if(!Object.hasOwn(routes,kind))throw Error('unknown provider');
   if(signal!==undefined&&!(signal instanceof AbortSignal))throw Error('invalid signal');
   if(!enabled)return unavailable(kind,'disabled');
   if(active)return unavailable(kind,'busy');
   if(signal?.aborted)return unavailable(kind,'cancelled');
   active=true;
   try{
    return await new Promise(resolve=>{
     let done=false,timer,req,res;
     const finish=(value,terminate=false)=>{if(done)return;done=true;clearTimeout(timer);signal?.removeEventListener('abort',abort);if(terminate){res?.destroy();req?.destroy();}resolve(value);};
     const fail=state=>finish(unavailable(kind,state),true);
     const abort=()=>fail('cancelled');
     try{
      signal?.addEventListener('abort',abort,{once:true});
      timer=setTimeout(()=>fail('timeout'),timeoutMs);
      req=http.request({hostname:'127.0.0.1',port:fixturePort??routes[kind][0],path:routes[kind][1],method:'GET',agent:false,headers:{Accept:'application/json','Accept-Encoding':'identity'}},r=>{
       res=r;if(done){r.destroy();return;}
       if(r.statusCode===401||r.statusCode===403){fail('auth-required');return;}
       if(r.statusCode!==200){fail('http-error');return;}
       if(!/^application\/json(?:\s*;|$)/i.test(r.headers['content-type']||'')||r.headers['content-encoding']&&r.headers['content-encoding']!=='identity'){fail('invalid-response');return;}
       const parts=[];let size=0;
       r.on('data',chunk=>{if(done)return;size+=chunk.length;if(size>responseLimit){fail('response-limit');return;}parts.push(chunk);});
       r.on('aborted',()=>fail('transport-error'));r.on('error',()=>fail('transport-error'));
       r.on('end',()=>{if(done)return;try{const decoded=new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(parts));const inventory=normalizeInventory(kind,JSON.parse(decoded));finish({kind,state:'detected-unverified',inventory,sendAuthorized:false});}catch{fail('invalid-response');}});
      });
      req.on('error',()=>fail('transport-error'));req.end();
     }catch{fail('transport-error');}
    });
   }finally{active=false;}
  }
 });
}
