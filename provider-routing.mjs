// Pure planning only. Trusted normalized observations required; no network, proof of residency or authorization.
export function discoveryPlan(enabled){
 if(typeof enabled!=="boolean")throw Error("invalid discovery setting");
 if(!enabled)return [];
 return [
  {kind:"ollama",url:"http://127.0.0.1:11434/api/tags"},
  {kind:"lm-studio",url:"http://127.0.0.1:1234/api/v1/models"},
  {kind:"libretranslate",url:"http://127.0.0.1:5000/languages"}
 ].map(x=>({...x,method:"GET",timeoutMs:1500,maxResponseBytes:65536,redirect:"deny",proxy:"deny",body:null}));
}
export function chooseTranslationProvider(request,observations){
 const exact=(o,keys)=>o!==null&&typeof o==="object"&&Object.getPrototypeOf(o)===Object.prototype&&Reflect.ownKeys(o).length===keys.length&&keys.every(k=>{const d=Object.getOwnPropertyDescriptor(o,k);return d?.enumerable===true&&Object.hasOwn(d,"value");});
 const id=v=>typeof v==="string"&&v.length<=80&&/^[A-Za-z0-9][A-Za-z0-9_-]*(?![\s\S])/.test(v);
 const lang=v=>typeof v==="string"&&/^[a-z]{2,3}(-[A-Za-z]{2,4})?(?![\s\S])/.test(v);
 if(!exact(request,["mode","scope","source","target","allowLocalFallback","order"])||!["auto-local","llm-only","mt-only","explicit-external"].includes(request.mode)||!id(request.scope)||!lang(request.source)||!lang(request.target)||request.source===request.target||typeof request.allowLocalFallback!=="boolean"||!Array.isArray(request.order)||request.order.length>32||Array.from(request.order).some(v=>!id(v))||new Set(request.order).size!==request.order.length)throw Error("invalid request");
 if(!Array.isArray(observations)||observations.length>32)throw Error("invalid observations");
 const seen=new Set();
 for(const o of observations){
  if(!exact(o,["id","kind","residency","health","scope","grant","revision","pairs"])||!id(o.id)||seen.has(o.id)||!["llm","mt"].includes(o.kind)||!["local-verified","external","unknown"].includes(o.residency)||!["ready","offline","degraded","auth-required"].includes(o.health)||!id(o.scope)||!["none","local-translation","external-translation"].includes(o.grant)||!id(o.revision)||!Array.isArray(o.pairs)||o.pairs.length>128||Array.from(o.pairs).some(p=>!Array.isArray(p)||p.length!==2||!lang(p[0])||!lang(p[1])))throw Error("invalid observation");
  seen.add(o.id);
 }
 const map=new Map(observations.map(o=>[o.id,o]));
 const eligible=request.order.map(k=>map.get(k)).filter(o=>o&&o.health==="ready"&&o.scope===request.scope&&o.pairs.some(p=>p[0]===request.source&&p[1]===request.target));
 const local=eligible.filter(o=>o.residency==="local-verified"&&o.grant==="local-translation");
 let selected=null;
 if(request.mode==="explicit-external"){if(request.order.length!==1)throw Error("one explicit external provider required");selected=eligible.find(o=>o.residency==="external"&&o.grant==="external-translation");}
 else if(request.mode==="mt-only")selected=local.find(o=>o.kind==="mt");
 else {selected=local.find(o=>o.kind==="llm");if(!selected&&request.mode==="auto-local"&&request.allowLocalFallback)selected=local.find(o=>o.kind==="mt");}
 if(!selected)return {state:"unavailable",provider:null,sendAuthorized:false};
 return {state:"candidate",provider:{id:selected.id,kind:selected.kind,revision:selected.revision,residency:selected.residency},sendAuthorized:false};
}
