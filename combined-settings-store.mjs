import {defaults,validate} from './settings-v2.mjs';
import {extensionDefaults,integratedSettings} from './integrated-settings.mjs';
// Single snapshot candidate; backend must provide actual atomic CAS.
export function createCombinedSettingsStore(adapter){
 if(!adapter||typeof adapter.read!=="function"||typeof adapter.compareAndSet!=="function")throw Error("invalid adapter");
 const copy=v=>JSON.parse(JSON.stringify(v));
 const exact=(o,ks)=>o!==null&&typeof o==="object"&&!Array.isArray(o)&&Object.getPrototypeOf(o)===Object.prototype&&Reflect.ownKeys(o).length===ks.length&&ks.every(k=>{const d=Object.getOwnPropertyDescriptor(o,k);return d?.enumerable===true&&Object.hasOwn(d,"value");});
 const offline={services:{einstein:"offline",workspace:"offline",llm:"offline",mt:"offline",themeCompatible:false,networkGrant:false,workspaceWriteGrant:false,einsteinBackupGrant:false,einsteinTaskGrant:false},vision:false,network:false};
 function checked(s,minimum=0){
  if(!exact(s,["revision","base","extension"])||!Number.isSafeInteger(s.revision)||s.revision<minimum)throw Error("invalid snapshot");
  const base=validate(s.base);
  integratedSettings(base,s.extension,offline);
  return {revision:s.revision,base,extension:copy(s.extension)};
 }
 function decode(raw){
  if(raw===null)return {revision:0,base:defaults(),extension:extensionDefaults()};
  if(typeof raw!=="string"||raw.length>65536)throw Error("invalid stored settings");
  const p=JSON.parse(raw);
  if(!exact(p,["schema","snapshot"])||p.schema!==1)throw Error("unsupported stored settings");
  return checked(p.snapshot,1);
 }
 return {
  load(){return decode(adapter.read());},
  save(expected,draft){
   if(!Number.isSafeInteger(expected)||expected<0||expected>=Number.MAX_SAFE_INTEGER)throw Error("invalid revision");
   const s=checked(draft);
   if(s.revision!==expected)throw Error("draft revision mismatch");
   const raw=adapter.read(),current=decode(raw);
   if(current.revision!==expected)return {state:"conflict",revision:current.revision};
   s.revision=expected+1;const next=JSON.stringify({schema:1,snapshot:s});
   let result;try{result=adapter.compareAndSet(raw,next);}catch{return {state:"unknown-outcome"};}
   if(result===false)return {state:"conflict"};
   if(result!==true)return {state:"unknown-outcome"};
   try{if(adapter.read()!==next)return {state:"unknown-outcome"};}catch{return {state:"unknown-outcome"};}
   return {state:"saved",revision:s.revision};
  }
 };
}
