// Declarative settings candidate for trusted admitted modules; no runtime loading, storage or permissions.
export function moduleSettingsPlan(manifests,stored){
 const record=o=>o!==null&&typeof o==="object"&&!Array.isArray(o)&&Object.getPrototypeOf(o)===Object.prototype&&Reflect.ownKeys(o).every(k=>typeof k==="string"&&Object.getOwnPropertyDescriptor(o,k)?.enumerable===true&&Object.hasOwn(Object.getOwnPropertyDescriptor(o,k),"value"));
 const exact=(o,ks)=>record(o)&&Object.keys(o).length===ks.length&&ks.every(k=>Object.hasOwn(o,k));
 const id=v=>typeof v==="string"&&/^[a-z][a-z0-9-]{0,63}(?![\s\S])/.test(v)&&!["constructor","prototype"].includes(v);
 const version=v=>Number.isSafeInteger(v)&&v>=1&&v<=10000;
 const scalar=v=>typeof v==="boolean"||Number.isSafeInteger(v)||(typeof v==="string"&&/^[a-z][a-z0-9-]{0,63}(?![\s\S])/.test(v));
 const valid=(v,f)=>f.type==="boolean"?typeof v==="boolean":f.type==="integer"?Number.isSafeInteger(v)&&v>=f.min&&v<=f.max:f.type==="choice"?f.options.includes(v):false;
 if(!Array.isArray(manifests)||manifests.length>64||!Array.isArray(stored)||stored.length>64)throw Error("invalid settings catalog");
 const saved=new Map(),seen=new Set(),sections=[],preserved=[];
 for(const s of stored){
  if(!exact(s,["moduleId","schema","values"])||!id(s.moduleId)||!version(s.schema)||!record(s.values)||Object.keys(s.values).length>64||Object.entries(s.values).some(([k,v])=>!id(k)||!scalar(v))||saved.has(s.moduleId))throw Error("invalid stored module settings");
  saved.set(s.moduleId,{moduleId:s.moduleId,schema:s.schema,values:{...s.values}});
 }
 for(const m of manifests){
  if(!exact(m,["moduleId","schema","enabled","fields"])||!id(m.moduleId)||seen.has(m.moduleId)||!version(m.schema)||typeof m.enabled!=="boolean"||!Array.isArray(m.fields)||m.fields.length>64)throw Error("invalid module manifest");
  seen.add(m.moduleId);const fields=new Map();
  for(const f of m.fields){
   if(!record(f)||!id(f.key)||fields.has(f.key))throw Error("invalid field");
   if(f.type==="boolean"){if(!exact(f,["key","type","default"]))throw Error("invalid boolean");}
   else if(f.type==="integer"){if(!exact(f,["key","type","default","min","max"])||!Number.isSafeInteger(f.min)||!Number.isSafeInteger(f.max)||f.min>f.max||f.min<0||f.max>1000000)throw Error("invalid integer");}
   else if(f.type==="choice"){if(!exact(f,["key","type","default","options"])||!Array.isArray(f.options)||f.options.length<1||f.options.length>32||Array.from(f.options).some(v=>!id(v))||new Set(f.options).size!==f.options.length)throw Error("invalid choice");}
   else throw Error("unsupported field type");
   if(!valid(f.default,f))throw Error("invalid default");fields.set(f.key,f);
  }
  const old=saved.get(m.moduleId);
  if(!m.enabled){if(old)preserved.push(old);sections.push({moduleId:m.moduleId,state:"disabled",values:null});continue;}
  if(old&&(old.schema!==m.schema||Object.keys(old.values).length!==fields.size||Object.entries(old.values).some(([k,v])=>!fields.has(k)||!valid(v,fields.get(k))))){preserved.push(old);sections.push({moduleId:m.moduleId,state:"migration-review",values:null});continue;}
  sections.push({moduleId:m.moduleId,state:"candidate",values:old?{...old.values}:Object.fromEntries([...fields].map(([k,f])=>[k,f.default]))});
 }
 for(const [k,v] of saved)if(!seen.has(k))preserved.push(v);
 return {schema:1,sections,preserved,applyAuthorized:false};
}
