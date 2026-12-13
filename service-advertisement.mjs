// Pure candidate contract; not a connection or permission grant.
export function serviceAdvertisement(input){
 const exact=(o,ks)=>o!==null&&typeof o==="object"&&!Array.isArray(o)&&Object.getPrototypeOf(o)===Object.prototype&&Reflect.ownKeys(o).length===ks.length&&ks.every(k=>{const d=Object.getOwnPropertyDescriptor(o,k);return d?.enumerable===true&&Object.hasOwn(d,"value");});
 const token=v=>typeof v==="string"&&/^[A-Za-z0-9][A-Za-z0-9_-]{0,79}(?![\s\S])/.test(v);
 const digest=v=>typeof v==="string"&&/^[a-f0-9]{64}(?![\s\S])/.test(v);
 const ops={einstein:["exchange.preview","models.infer","models.vision","tasks.status","backup.plan","theme.read"],workspace:["exchange.preview","workspace.associate","workspace.report","workspace.navigate"],model:["models.infer","models.vision"],mt:["translation.text","translation.languages"]};
 if(!exact(input,["schema","kind","serviceId","instanceId","identityFingerprint","port","protocol","operations"])||input.schema!==1||!Object.hasOwn(ops,input.kind)||!token(input.serviceId)||!token(input.instanceId)||!digest(input.identityFingerprint)||!Number.isSafeInteger(input.port)||input.port<1024||input.port>65535||input.protocol!==1||!Array.isArray(input.operations)||input.operations.length>ops[input.kind].length||Array.from(input.operations).some(v=>!ops[input.kind].includes(v))||new Set(input.operations).size!==input.operations.length)throw Error("unsupported advertisement");
 return {schema:1,kind:input.kind,serviceId:input.serviceId,instanceId:input.instanceId,identityFingerprint:input.identityFingerprint,endpoint:"http://127.0.0.1:"+input.port,protocol:1,operations:[...input.operations].sort(),state:"unverified-advertisement",identityVerified:false,connectAuthorized:false,transferAuthorized:false};
}
