// Consumer of the exact pinned Einstein registry. Metadata review only, no authentication.
export function reviewOffer(offer,supported,registry){
 const exact=(o,ks)=>o!==null&&typeof o==="object"&&Object.getPrototypeOf(o)===Object.prototype&&Reflect.ownKeys(o).length===ks.length&&ks.every(k=>{const d=Object.getOwnPropertyDescriptor(o,k);return d?.enumerable===true&&Object.hasOwn(d,"value");});
 const ver=v=>Number.isInteger(v)&&v>=1&&v<=65535;
 const id=v=>typeof v==="string"&&/^[a-z][a-z0-9_-]{0,63}(?![\s\S])/.test(v);
 const cap=v=>typeof v==="string"&&/^[a-z][a-z0-9_-]{0,31}\.[a-z][a-z0-9_-]{0,31}(?![\s\S])/.test(v);
 const list=(v,max,valid)=>Array.isArray(v)&&v.length<=max&&Array.from(v).every(valid)&&new Set(v).size===v.length;
 if(!Array.isArray(supported)||!supported.length||!Array.from(supported).every(ver)||new Set(supported).size!==supported.length)throw Error("invalid local policy");
 if(!registry||registry.contract_version!=="0.1.0-draft")throw Error("unsupported pinned registry");
 const fail=status=>({status,protocol:null,declared_capabilities:[],candidate_capabilities:[],execute_allowed:false});
 if(!exact(offer,["app_id","protocols","capabilities"])||!id(offer.app_id)||!list(offer.protocols,32,ver)||!offer.protocols.length||!list(offer.capabilities,128,cap))return fail("invalid");
 const common=supported.filter(v=>offer.protocols.includes(v));if(!common.length)return fail("incompatible");
 const protocol=Math.max(...common),declared=[...offer.capabilities].sort();
 const candidates=registry.offer_protocols.includes(protocol)?declared.filter(c=>Object.hasOwn(registry.capabilities,c)&&registry.capabilities[c].providers.includes(offer.app_id)):[];
 return {status:"review-required",protocol,declared_capabilities:declared,candidate_capabilities:candidates,execute_allowed:false};
}
