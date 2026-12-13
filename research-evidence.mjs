// Pure structural evidence review only. Identifiers and timestamps do not prove retrieval, identity, accuracy or permission.
export function researchEvidence(bundle){
 const exact=(o,keys)=>o!==null&&typeof o==="object"&&!Array.isArray(o)&&Object.getPrototypeOf(o)===Object.prototype&&Reflect.ownKeys(o).length===keys.length&&keys.every(k=>{const d=Object.getOwnPropertyDescriptor(o,k);return d?.enumerable===true&&Object.hasOwn(d,"value");});
 const id=v=>typeof v==="string"&&/^[a-z][a-z0-9-]{0,63}(?![\s\S])/.test(v);
 const text=(v,max)=>typeof v==="string"&&v.length>=1&&v.length<=max&&v.trim().length>0&&!/[\u0000-\u001f\u007f-\u009f\uD800-\uDFFF]/u.test(v);
 const timestamp=v=>typeof v==="string"&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z(?![\s\S])/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString()===v.slice(0,-1)+".000Z";
 const identifier=(provider,v)=>typeof v==="string"&&v.length<=256&&((provider==="crossref"&&/^10\.\d{4,9}\/[a-z0-9][a-z0-9._;()/:+-]*(?![\s\S])/.test(v))||(provider==="openalex"&&/^[WAIST][1-9]\d{0,19}(?![\s\S])/.test(v))||(provider==="pubmed"&&/^[1-9]\d{0,11}(?![\s\S])/.test(v)));
 if(!exact(bundle,["schema","records","claims"])||bundle.schema!==1||!Array.isArray(bundle.records)||bundle.records.length>100||!Array.isArray(bundle.claims)||bundle.claims.length>100)throw Error("invalid bundle");
 const ids=new Set(),external=new Set(),records=[];
 for(const r of bundle.records){
  if(!exact(r,["id","provider","identifier","retrievedAt","summary"])||!id(r.id)||!identifier(r.provider,r.identifier)||!timestamp(r.retrievedAt)||!text(r.summary,2048)||ids.has(r.id)||external.has(r.provider+":"+r.identifier))throw Error("invalid evidence record");
  ids.add(r.id);external.add(r.provider+":"+r.identifier);
  records.push({id:r.id,provider:r.provider,identifier:r.identifier,retrievedAt:r.retrievedAt,summary:r.summary});
 }
 const cids=new Set(),claims=[];
 for(const c of bundle.claims){
  if(!exact(c,["id","kind","statement","evidenceIds"])||!id(c.id)||cids.has(c.id)||!["reported","inference","unresolved"].includes(c.kind)||!text(c.statement,2048)||!Array.isArray(c.evidenceIds)||c.evidenceIds.length>20||Array.from(c.evidenceIds).some(v=>!ids.has(v))||new Set(c.evidenceIds).size!==c.evidenceIds.length||(c.kind==="unresolved"?c.evidenceIds.length!==0:c.evidenceIds.length===0))throw Error("invalid claim");
  cids.add(c.id);claims.push({id:c.id,kind:c.kind,statement:c.statement,evidenceIds:[...c.evidenceIds]});
 }
 return {schema:1,state:"structural-review-only",records,claims,externallyVerified:false};
}
