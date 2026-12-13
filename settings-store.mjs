import {defaults,validate} from './settings-v2.mjs';
// Trusted synchronous storage CAS adapter. Not an OS/Zotero persistence implementation.
export function createSettingsStore(adapter){
 if(!adapter||typeof adapter.read!=="function"||typeof adapter.compareAndSet!=="function")throw Error("invalid storage adapter");
 // Adapter contract: synchronous single-key CAS, null = absent; no implicit writes.
 function decode(raw){
  if(raw===null)return {revision:0,settings:defaults()};
  if(typeof raw!=="string"||raw.length>65536)throw Error("invalid stored preferences");
  let p;try{p=JSON.parse(raw);}catch{throw Error("invalid stored preferences");}
  if(!p||Object.getPrototypeOf(p)!==Object.prototype||Object.keys(p).length!==3||p.schema!==2||!Number.isSafeInteger(p.revision)||p.revision<1||!Object.hasOwn(p,"settings"))throw Error("invalid stored preferences");
  return {revision:p.revision,settings:validate(p.settings)};
 }
 return {
  load(){return decode(adapter.read());},
  save(expectedRevision,snapshot){
   if(!Number.isSafeInteger(expectedRevision)||expectedRevision<0||expectedRevision>=Number.MAX_SAFE_INTEGER)throw Error("invalid expected revision");
   const settings=validate(snapshot);
   const old=adapter.read(),current=decode(old);
   if(current.revision!==expectedRevision)return {state:"conflict",revision:current.revision};
   const next=JSON.stringify({schema:2,revision:expectedRevision+1,settings});
   let applied;try{applied=adapter.compareAndSet(old,next);}catch{return {state:"unknown-outcome"};}
   if(applied===false)return {state:"conflict"};
   if(applied!==true)return {state:"unknown-outcome"};
   let actual;try{actual=adapter.read();}catch{return {state:"unknown-outcome"};}
   if(actual!==next)return {state:"unknown-outcome"};
   return {state:"saved",revision:expectedRevision+1};
  }
 };
}
