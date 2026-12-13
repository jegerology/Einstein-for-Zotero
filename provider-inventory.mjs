// Normalized inventory from already bounded, parsed responses. No connection, identity or execution authority.
export function normalizeInventory(kind,response){
 const plain=v=>v!==null&&typeof v==="object"&&!Array.isArray(v)&&Object.getPrototypeOf(v)===Object.prototype;
 const token=v=>typeof v==="string"&&v.length>=1&&v.length<=256&&/^[A-Za-z0-9][A-Za-z0-9_.:/@+-]*(?![\s\S])/.test(v);
 const lang=v=>typeof v==="string"&&/^[a-z]{2,3}(-[A-Za-z]{2,4})?(?![\s\S])/.test(v);
 const bounded=a=>Array.isArray(a)&&a.length<=128&&!Array.from(a).some(x=>x===undefined);
 const ids=new Set(),models=[],pairs=[];
 function unique(k){if(ids.has(k))throw Error("duplicate inventory entry");ids.add(k);}
 if(kind==="ollama"){
  if(!plain(response)||!bounded(response.models))throw Error("invalid model list");
  for(const x of response.models){
   if(!plain(x)||!token(x.name)||typeof x.digest!=="string"||!/^[0-9a-f]{64}(?![\s\S])/.test(x.digest))throw Error("invalid model");
   unique(x.name);models.push({id:x.name,digest:x.digest,modelType:"unknown",loaded:null,vision:null});
  }
 }else if(kind==="lm-studio"){
  if(!plain(response)||!bounded(response.models))throw Error("invalid model list");
  for(const x of response.models){
   if(!plain(x)||!token(x.key)||!["llm","embedding","decision"].includes(x.type)||!bounded(x.loaded_instances)||x.loaded_instances.some(i=>!plain(i)||!token(i.id)))throw Error("invalid model");
   unique(x.key);
   if(x.type!=="llm")continue;
   if(x.capabilities!==undefined&&(!plain(x.capabilities)||typeof x.capabilities.vision!=="boolean"))throw Error("invalid capabilities");
   models.push({id:x.key,digest:null,modelType:"llm",loaded:x.loaded_instances.length>0,vision:x.capabilities?.vision??null});
  }
 }else if(kind==="libretranslate"){
  if(!bounded(response))throw Error("invalid language list");
  const codes=new Set();
  for(const x of response){
   if(!plain(x)||!lang(x.code)||!bounded(x.targets)||x.targets.some(t=>!lang(t))||new Set(x.targets).size!==x.targets.length)throw Error("invalid language");
   unique(x.code);codes.add(x.code);
  }
  for(const x of response)for(const t of x.targets){if(!codes.has(t))throw Error("unknown target");if(t!==x.code)pairs.push([x.code,t]);if(pairs.length>1024)throw Error("too many pairs");}
 }else throw Error("unknown provider");
 return {schema:1,kind,state:"inventory-only",models,pairs,residency:"unknown",identityVerified:false,sendAuthorized:false};
}
