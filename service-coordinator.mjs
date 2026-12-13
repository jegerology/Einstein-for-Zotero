import {serviceAdvertisement} from './service-advertisement.mjs';
import {createReconnectGate} from './reconnect-gate.mjs';
// Coordinates candidates only; grant/terminal evidence is supplied by trusted future adapter.
export function createServiceCoordinator({now,parallel=2,baseDelayMs=1000,maxDelayMs=60000}={}){
 if(!Number.isSafeInteger(parallel)||parallel<1||parallel>2)throw Error("invalid parallel limit");
 const kinds=["einstein","workspace","model","mt"];
 const gates=new Map(kinds.map(k=>[k,createReconnectGate({now,baseDelayMs,maxDelayMs})]));
 const advertisements=new Map();
 let cursor=0;
 function gate(kind){if(!gates.has(kind))throw Error("unknown service kind");return gates.get(kind);}
 const binding=a=>({serviceId:a.serviceId,instanceId:a.instanceId,fingerprint:a.identityFingerprint,port:Number(a.endpoint.slice("http://127.0.0.1:".length))});
 return Object.freeze({
  observe(kind,raw){const g=gate(kind);if(raw===null){g.observe(null);advertisements.delete(kind);return;}const a=serviceAdvertisement(raw);if(a.kind!==kind)throw Error("service kind mismatch");g.observe(binding(a));advertisements.set(kind,a);},
  configure(kind,grant){gate(kind).configure(grant);},
  enable(kind,value){gate(kind).enable(value);},
  disconnected(kind){gate(kind).disconnected();},
  claim(){
   if([...gates.values()].filter(g=>g.status().inFlight).length>=parallel)return null;
   for(let i=0;i<kinds.length;i++){
    const j=(cursor+i)%kinds.length,kind=kinds[j],c=gate(kind).claim();
    if(c){cursor=(j+1)%kinds.length;return {...c,kind,transferAuthorized:false};}
   }
   return null;
  },
  settle(kind,id,outcome){return gate(kind).settle(id,outcome);},
  status(){return {services:kinds.map(kind=>{const a=advertisements.get(kind);return {kind,advertised:!!a,advertisedOperations:a?[...a.operations]:[],...gate(kind).status()};}),transferAuthorized:false};}
 });
}
