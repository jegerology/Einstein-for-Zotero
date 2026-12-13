import {reviewOffer} from './ecosystem-contract.mjs';
import {createReconnectGate} from './reconnect-gate.mjs';
// Canonical registry consumer. Metadata review and local reconnect planning only.
export function reviewCanonicalAdvertisement(raw,registry,supported=[1]){
 const exact=(o,ks)=>o!==null&&typeof o==="object"&&Object.getPrototypeOf(o)===Object.prototype&&Reflect.ownKeys(o).length===ks.length&&ks.every(k=>{const d=Object.getOwnPropertyDescriptor(o,k);return d?.enumerable===true&&Object.hasOwn(d,"value");});
 const id=v=>typeof v==="string"&&/^[A-Za-z0-9_-]{1,80}(?![\s\S])/.test(v);
 const hex=v=>typeof v==="string"&&/^[a-f0-9]{64}(?![\s\S])/.test(v);
 if(!registry||registry.contract_version!=="0.1.0-draft")throw Error("unsupported pinned registry");
 const fail=state=>({state,appId:null,binding:null,candidates:[],connectAuthorized:false,transferAuthorized:false});
 const shape=registry.advertisement_candidate;
 if(!exact(raw,shape.fields)||raw.schema!==shape.schema||!id(raw.service_id)||!id(raw.instance_id)||!hex(raw.identity_fingerprint)||!Number.isSafeInteger(raw.port)||raw.port<shape.port_min||raw.port>shape.port_max)return fail("invalid");
 const offer=reviewOffer(raw.offer,supported,registry);
 if(offer.status!=="review-required")return fail(offer.status);
 if(!registry.app_ids.includes(raw.offer.app_id)||!offer.candidate_capabilities.length)return fail("no-compatible-capabilities");
 return {state:"unverified-advertisement",appId:raw.offer.app_id,protocol:offer.protocol,binding:{serviceId:raw.service_id,instanceId:raw.instance_id,fingerprint:raw.identity_fingerprint,port:raw.port},candidates:offer.candidate_capabilities,connectAuthorized:false,transferAuthorized:false};
}
export function createCanonicalConnection({appId,registry,now,baseDelayMs=1000,maxDelayMs=60000}){
 if(!registry.app_ids.includes(appId))throw Error("unknown app");
 const gate=createReconnectGate({now,baseDelayMs,maxDelayMs});
 let ad=null,grant=null;
 const bindingEqual=(a,b)=>a&&b&&["serviceId","instanceId","fingerprint","port"].every(k=>a[k]===b[k]);
 function state(){const observed=gate.status();return {appId,advertisement:ad?{state:ad.state,candidates:[...ad.candidates]}:null,...observed,operationCandidates:grant&&ad&&bindingEqual(grant.binding,ad.binding)&&observed.state==="connected"?grant.operations.filter(c=>ad.candidates.includes(c)):[],executeAuthorized:false,transferAuthorized:false};}
 return Object.freeze({
  observe(raw){
   if(raw===null){ad=null;gate.observe(null);return state();}
   const next=reviewCanonicalAdvertisement(raw,registry);
   if(next.appId!==appId||next.state!=="unverified-advertisement"){ad=null;gate.observe(null);return state();}
   // Changed declared capability set must be reviewed again, even if identity is unchanged.
   if(grant&&(!bindingEqual(grant.binding,next.binding)||JSON.stringify(grant.candidates)!==JSON.stringify(next.candidates))){gate.configure(null);grant=null;}
   ad=next;gate.observe(next.binding);return state();
  },
  configureVerifiedGrant(value){
   if(value===null){gate.configure(null);grant=null;return state();}
   // This is a local trusted adapter reference, not a wire grant or identity proof.
   if(!ad||!value||Object.getPrototypeOf(value)!==Object.prototype||Reflect.ownKeys(value).length!==3||!["binding","expiresAt","operations"].every(k=>Object.hasOwn(value,k))||!bindingEqual(ad.binding,value.binding)||!Array.isArray(value.operations)||!value.operations.length||Array.from(value.operations).some(c=>!ad.candidates.includes(c))||new Set(value.operations).size!==value.operations.length)throw Error("invalid reviewed grant reference");
   gate.configure({binding:value.binding,expiresAt:value.expiresAt});
   grant={binding:{...value.binding},operations:[...value.operations],candidates:[...ad.candidates]};return state();
  },
  enable(v){gate.enable(v);return state();},
  claim(){const c=gate.claim();return c?{...c,appId,purpose:"identity-handshake-only",executeAuthorized:false,transferAuthorized:false}:null;},
  settle(id,outcome){const result=gate.settle(id,outcome);if(result.state==="authorization-required")grant=null;return result;},
  disconnected(){gate.disconnected();return state();},
  status:state
 });
}
