// Public bibliographic metadata only. No LLM, full text, cookies or arbitrary destination.
import {researchEvidence} from './research-evidence.mjs';
const text=(v,max)=>typeof v==='string'&&v.length<=max&&v.trim().length>0&&!/[\u0000-\u001f\u007f-\u009f\uD800-\uDFFF]/u.test(v);
const doi=v=>typeof v==='string'&&v.length<=256&&/^10\.\d{4,9}\/[a-z0-9][a-z0-9._;()/:+-]*(?![\s\S])/.test(v);
const exact=(o,keys)=>o!==null&&typeof o==='object'&&Object.getPrototypeOf(o)===Object.prototype&&Reflect.ownKeys(o).length===keys.length&&keys.every(k=>{const d=Object.getOwnPropertyDescriptor(o,k);return d?.enumerable===true&&Object.hasOwn(d,'value');});
const select='DOI,title,author,container-title,issued,is-referenced-by-count,type';
export function planCrossrefQuery(request){
 if(!exact(request,['kind','value','limit'])||!['doi','keywords'].includes(request.kind)||!Number.isSafeInteger(request.limit)||request.limit<1||request.limit>20)throw Error('invalid metadata query');
 if(request.kind==='doi'){
  if(typeof request.value!=='string'||!doi(request.value.toLowerCase())||request.limit!==1)throw Error('invalid DOI');
  const value=request.value.toLowerCase();
  return {kind:'doi',value,limit:1,path:'/works/'+encodeURIComponent(value)};
 }
 if(!text(request.value,256))throw Error('invalid keywords');
 const value=request.value.trim();
 return {kind:'keywords',value,limit:request.limit,path:'/works?query.bibliographic='+encodeURIComponent(value)+'&rows='+request.limit+'&select='+encodeURIComponent(select)};
}
export function normalizeCrossrefMetadata(plan,response,retrievedAt){
 if(typeof retrievedAt!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z(?![\s\S])/.test(retrievedAt)||!Number.isFinite(Date.parse(retrievedAt))||new Date(retrievedAt).toISOString()!==retrievedAt.slice(0,-1)+'.000Z')throw Error('invalid retrieval time');
 if(!response||response.status!=='ok'||response['message-type']!==(plan.kind==='doi'?'work':'work-list')||!response.message)throw Error('invalid Crossref response');
 const list=plan.kind==='doi'?[response.message]:response.message.items;
 if(!Array.isArray(list)||list.length>plan.limit)throw Error('response record limit');
 const records=[],seen=new Set();
 const first=(v,max)=>Array.isArray(v)&&text(v[0],max)?v[0].trim():null;
 const optional=(v,max)=>text(v,max)?v.trim():null;
 for(const row of list){
  const id=typeof row?.DOI==='string'?row.DOI.toLowerCase():null;
  if(!doi(id)||seen.has(id)||plan.kind==='doi'&&id!==plan.value)throw Error('invalid or mismatched DOI');
  seen.add(id);
  const title=first(row.title,2048);
  const venue=first(row['container-title'],512);
  const y=row.issued?.['date-parts']?.[0]?.[0];
  const year=Number.isSafeInteger(y)&&y>=1000&&y<=9999?y:null;
  const n=row['is-referenced-by-count'];
  const citations=Number.isSafeInteger(n)&&n>=0?n:null;
  const authors=Array.isArray(row.author)?row.author.slice(0,30).map(a=>({given:optional(a?.given,256),family:optional(a?.family,256),orcid:typeof a?.ORCID==='string'&&/^https:\/\/orcid\.org\/\d{4}-\d{4}-\d{4}-\d{3}[\dX]$/.test(a.ORCID)?a.ORCID.slice(18):null})).filter(a=>a.given||a.family||a.orcid):[];
  records.push({id:'work-'+(records.length+1),doi:id,title,venue,year,citations,authors,authorsTruncated:Array.isArray(row.author)&&row.author.length>30,type:optional(row.type,64),retrievedAt,provider:'crossref'});
 }
 const evidence=researchEvidence({schema:1,records:records.map(r=>({id:r.id,provider:'crossref',identifier:r.doi,retrievedAt,summary:r.title||'Title not available in deposited metadata'})),claims:[]});
 return {state:'metadata-review',provider:'crossref',records,evidence,fullTextRetrieved:false,aiUsed:false,externallyVerified:false};
}
export function createResearchExplorer({request,authorize,now,clock,minIntervalMs=2000}={}){
 if(typeof request!=='function'||typeof authorize!=='function'||typeof now!=='function'||typeof clock!=='function'||!Number.isSafeInteger(minIntervalMs)||minIntervalMs<2000||minIntervalMs>60000)throw Error('invalid explorer adapter');
 let active=false,last=-1,nextAt=0;
 function current(){const t=clock();if(!Number.isSafeInteger(t)||t<0||t<last||t>Number.MAX_SAFE_INTEGER-60000)throw Error('invalid clock');last=t;return t;}
 function allowed(plan){try{return authorize({provider:'crossref',kind:plan.kind,value:plan.value,limit:plan.limit})===true;}catch{return false;}}
 return Object.freeze({
  async search(query,explicit=false){
   const plan=planCrossrefQuery(query);
   if(explicit!==true||!allowed(plan))return {state:'authorization-required',records:[]};
   if(active)return {state:'busy',records:[]};
   const t=current();if(t<nextAt)return {state:'backoff',records:[],retryAt:nextAt};
   active=true;nextAt=t+minIntervalMs;
   try{
    const result=await request({kind:plan.kind,value:plan.value,limit:plan.limit});
    if(!allowed(plan))return {state:'authorization-required',records:[]};
    if(result?.state==='rate-limited'){nextAt=Math.max(nextAt,current()+60000);return {state:'backoff',records:[],retryAt:nextAt};}
    if(result?.state!=='completed')return {state:'unavailable',records:[]};
    const stamp=now();
    return normalizeCrossrefMetadata(plan,result.body,stamp);
   }catch{return {state:'unavailable',records:[]};}
   finally{active=false;}
  },
  status(){return {active,nextAt,aiRequired:false,writeAuthorized:false};}
 });
}
