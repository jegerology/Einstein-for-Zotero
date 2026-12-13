import {Lifecycle} from './lifecycle.mjs';
import {hostPreflight} from './host-preflight.mjs';
import {registryPlan} from './module-registry.mjs';
// Trusted callbacks only; not native bootstrap or authorization.
export function createStandaloneCore(version, observed, catalog, callbacks, requested) {
 const local=["reader","export","history","templates","diagnostics"];
 const pre=hostPreflight(version,observed);
 const plan=registryPlan(catalog,requested);
 if(catalog.some(m=>!local.includes(m.id)))throw Error("external or unknown module in standalone core");
 if(!callbacks||Object.getPrototypeOf(callbacks)!==Object.prototype||Object.keys(callbacks).length!==catalog.length||catalog.some(m=>!Object.hasOwn(callbacks,m.id)||typeof callbacks[m.id]!=="function"))throw Error("invalid trusted callback map");
 const byId=new Map(catalog.map(m=>[m.id,{requires:[...m.requires]}]));
 const life=new Lifecycle(catalog.map(m=>({id:m.id,start:callbacks[m.id]})));
 let busy=false,phase="idle",reasons={};
 const status=()=>({phase,hostSupported:pre.supported,adapter:pre.adapter,modules:life.status().map(m=>({...m,reason:reasons[m.id]??null})),externalServicesStarted:false});
 async function exclusive(fn){if(busy)throw Error("core busy");busy=true;try{return await fn();}finally{busy=false;}}
 function available(id){if(id==="reader")return pre.features.itemRead&&pre.features.readerEvents;if(id==="export")return pre.features.itemRead;return true;}
 return {status,start:()=>exclusive(async()=>{
   if(phase!=="idle")throw Error("stop before restart");
   reasons={};
   if(!pre.supported){phase="unsupported";return status();}
   phase="starting";
   for(const id of plan.startOrder){
    if(!available(id)){reasons[id]="host-capability-missing";continue;}
    if(byId.get(id).requires.some(dep=>life.status().find(m=>m.id===dep)?.state!=="enabled")){reasons[id]="dependency-unavailable";continue;}
    await life.enable(id);
    const m=life.status().find(x=>x.id===id);
    if(m.state!=="enabled")reasons[id]="module-start-failed";
   }
   phase=Object.keys(reasons).length?"degraded":"running";
   return status();
 }),stop:()=>exclusive(async()=>{
   await life.stop();
   const remaining=life.status().some(m=>m.pendingCleanup>0);
   phase=remaining?"cleanup-required":"idle";if(!remaining)reasons={};
   return status();
 })};
}
