// Pure candidate contract; not a connection or permission grant.
export function createReconnectGate({now,baseDelayMs=1000,maxDelayMs=60000}={}){
 if(typeof now!=="function"||!Number.isSafeInteger(baseDelayMs)||baseDelayMs<1000||!Number.isSafeInteger(maxDelayMs)||maxDelayMs<baseDelayMs||maxDelayMs>300000)throw Error("invalid reconnect limits");
 const exact=(o,ks)=>o!==null&&typeof o==="object"&&!Array.isArray(o)&&Object.getPrototypeOf(o)===Object.prototype&&Reflect.ownKeys(o).length===ks.length&&ks.every(k=>{const d=Object.getOwnPropertyDescriptor(o,k);return d?.enumerable===true&&Object.hasOwn(d,"value");});
 const token=v=>typeof v==="string"&&/^[A-Za-z0-9][A-Za-z0-9_-]{0,79}(?![\s\S])/.test(v);
 const digest=v=>typeof v==="string"&&/^[a-f0-9]{64}(?![\s\S])/.test(v);
 const port=v=>Number.isSafeInteger(v)&&v>=1024&&v<=65535;
 let grant=null,observed=null,active=null,sequence=0,failures=0,nextAt=0,last=-1,enabled=false,state="disabled";
 function time(){const t=now();if(!Number.isSafeInteger(t)||t<0||t<last||t>Number.MAX_SAFE_INTEGER-maxDelayMs)throw Error("invalid clock");last=t;return t;}
 function binding(v){return exact(v,["serviceId","instanceId","fingerprint","port"])&&token(v.serviceId)&&token(v.instanceId)&&digest(v.fingerprint)&&port(v.port);}
 function same(a,b){return a&&b&&a.serviceId===b.serviceId&&a.instanceId===b.instanceId&&a.fingerprint===b.fingerprint&&a.port===b.port;}
 function reset(t){failures=0;nextAt=t;}
 function eligible(t){return enabled&&grant&&t<grant.expiresAt&&same(grant.binding,observed);}
 function current(t){if(!enabled)return "disabled";if(!grant||t>=grant.expiresAt)return "authorization-required";if(!same(grant.binding,observed))return "identity-review";return state==="connected"?"connected":active?"in-flight":t<nextAt?"backoff":"ready";}
 return Object.freeze({
  configure(g){const t=time();if(g!==null&&(!exact(g,["binding","expiresAt"])||!binding(g.binding)||!Number.isSafeInteger(g.expiresAt)||g.expiresAt<=t))throw Error("invalid grant reference");grant=g?{binding:{...g.binding},expiresAt:g.expiresAt}:null;state="idle";if(active)active.invalid=true;reset(t);},
  observe(b){const t=time();if(b!==null&&!binding(b))throw Error("invalid observation");if(!same(observed,b)){observed=b?{...b}:null;state="idle";if(active)active.invalid=true;reset(t);}},
  enable(value){const t=time();if(typeof value!=="boolean")throw Error("invalid enable");if(value!==enabled){enabled=value;state="idle";if(active)active.invalid=true;reset(t);}},
  claim(){const t=time();if(!eligible(t)||active||state==="connected"||t<nextAt)return null;if(sequence>=Number.MAX_SAFE_INTEGER)throw Error("sequence exhausted");active={id:++sequence,invalid:false};return {id:active.id,endpoint:"http://127.0.0.1:"+grant.binding.port,binding:{...grant.binding},purpose:"identity-handshake-only",transferAuthorized:false};},
  settle(id,outcome){const t=time();if(!active||active.id!==id)return {state:"stale"};if(!["verified-connected","failed","identity-mismatch"].includes(outcome))throw Error("invalid terminal outcome");const invalid=active.invalid;active=null;if(invalid||!eligible(t)){state="idle";return {state:"stale"};}if(outcome==="identity-mismatch"){grant=null;state="idle";return {state:"authorization-required"};}if(outcome==="verified-connected"){state="connected";reset(t);}else{state="idle";failures=Math.min(failures+1,20);nextAt=t+Math.min(maxDelayMs,baseDelayMs*2**(failures-1));}return {state:current(t)};},
  disconnected(){const t=time();if(state==="connected"){state="idle";nextAt=t+baseDelayMs;}},
  status(){const t=time();return {state:current(t),inFlight:active!==null,nextAt,failures,transferAuthorized:false};}
 });
}
