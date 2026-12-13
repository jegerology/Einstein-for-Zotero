import {chooseTranslationProvider} from './provider-routing.mjs';
import {planTextBlocks} from './fulltext-block-plan.mjs';
import {appendTaskEvent} from './task-journal.mjs';
// In-memory local-only execution candidate. A trusted adapter must enforce identity, source revision, grants and terminal receipts.
export function createTranslationJob(options) {
 const {id,request,observations,blocks,sourceRevision,glossaryRevision,templateRevision,now,digest,authorize,execute,cache=null,maxBytes=4096,includeReferences=false,acceptHardBoundaries=false}=options;
 const token=v=>typeof v==="string"&&/^[A-Za-z0-9_-]{1,80}(?![\s\S])/.test(v);
 if(![id,sourceRevision,glossaryRevision,templateRevision].every(token)||typeof now!=="function"||typeof digest!=="function"||typeof authorize!=="function"||typeof execute!=="function"||typeof includeReferences!=="boolean"||typeof acceptHardBoundaries!=="boolean")throw Error("invalid job options");
 if(cache!==null&&(!cache||typeof cache.get!=="function"||typeof cache.put!=="function"))throw Error("invalid cache");
 const candidate=chooseTranslationProvider(request,observations);
 if(candidate.state!=="candidate"||candidate.provider.residency!=="local-verified")throw Error("no local provider candidate");
 const provider=Object.freeze({...candidate.provider}),scope=request.scope,source=request.source,target=request.target;
 const plan=planTextBlocks(blocks,maxBytes);
 const rows=[],work=[];
 for(const b of plan.blocks){
  const preserve=b.state==="preserve"||b.kind==="reference"&&!includeReferences;
  if(!preserve&&b.state==="review-boundary"&&!acceptHardBoundaries)throw Error("boundary review required");
  for(const p of b.parts){
   const state=preserve||!p.text.trim()?"preserved":"pending";
   const row={blockId:b.id,pageIndex:b.pageIndex,kind:b.kind,start:p.start,end:p.end,original:p.text,translation:null,state};
   rows.push(row);if(state==="pending")work.push(row);
  }
 }
 let events=[],lastAt=-1,phase="ready",index=0,busy=false,started=false,stop=null,resultBytes=0,heldCount=0;
 const bytes=s=>{let n=0;for(const ch of s){const c=ch.codePointAt(0);n+=c<=127?1:c<=2047?2:c<=65535?3:4;}return n;};
 function record(state){
  const t=now();if(!Number.isSafeInteger(t)||t<0||t<lastAt)throw Error("invalid journal clock");
  lastAt=t;const sequence=events.length+1;
  const candidate=appendTaskEvent(events,{schema:1,sequence,eventId:"event-"+sequence,taskId:id,operation:"translate",state,at:t},events.length);
  if(candidate.state!=="review-only")throw Error("journal append blocked");events=candidate.events;
 }
 record("queued");
 function finish(state){record(state);phase=state;}
 const meta=()=>({taskId:id,scope,sourceRevision,provider:{...provider},source,target,glossaryRevision,templateRevision});
 const approved=()=>{try{return authorize(meta())===true;}catch{return false;}};
 const status=()=>({phase,busy,completed:index-heldCount,held:heldCount,processed:index,total:work.length,preserved:rows.length-work.length,provider:{...provider},historyPersisted:false});
 function cacheKey(row){
  const hash=v=>{const h=digest(v);if(typeof h!=="string"||!/^[a-f0-9]{64}(?![\s\S])/.test(h))throw Error("invalid digest");return h;};
  return {scope,sourceDigest:hash(row.original),contextDigest:hash(JSON.stringify([sourceRevision,source,target,row.blockId,row.pageIndex,row.start,row.end])),provider:provider.id,modelRevision:provider.revision,glossaryRevision,target,templateRevision};
 }
 function saveResult(row,text,held){
  if(typeof text!=="string"||!text.trim()||text.length>65536||/[\uD800-\uDFFF]/u.test(text))throw Error("invalid result");
  const n=bytes(text);if(resultBytes+n>16777216)throw Error("result budget exceeded");
  resultBytes+=n;row.translation=text;row.state=held?"held-review":"translated";if(held)heldCount++;index++;
 }
 return Object.freeze({
  status,
  snapshot(){return {...status(),sourceRevision,scope,source,target,rows:rows.map(x=>({...x})),journal:events.map(x=>({...x})),writeAuthorized:false};},
  pause(){if(["ready","running"].includes(phase)){if(busy){if(stop!=="cancel")stop="pause";}else phase="paused";}return status();},
  resume(explicit){if(explicit!==true||busy||!["paused","review-required"].includes(phase))return status();if(!heldCount&&approved()){stop=null;phase="ready";}return status();},
  reviewHeld(explicit){if(explicit!==true||busy||phase!=="review-required"||!heldCount||!approved())return status();for(const row of rows)if(row.state==="held-review")row.state="translated";heldCount=0;return status();},
  cancel(){if(["completed","failed","cancelled","unknown-outcome"].includes(phase))return status();if(busy){if(stop!=="cancel"){stop="cancel";record("cancel-requested");}}else finish("cancelled");return status();},
  async step(){await runStep();return status();}
 });
 async function runStep(){
   if(busy||!["ready","running"].includes(phase))return status();
   if(!approved()){phase="review-required";return status();}
   if(!started){record("running");started=true;}
   if(index===work.length){finish("completed");return status();}
   const row=work[index];let key=null,cached=null;
   try{if(cache){key=cacheKey(row);cached=cache.get(key);}}catch{finish("failed");return status();}
   if(!approved()){phase="review-required";return status();}
   busy=true;phase="running";
   let dispatched=false;
   try{
    let result;
    if(cached!==null)result={state:"completed",text:cached};
    else{dispatched=true;result=await execute({...meta(),blockId:row.blockId,pageIndex:row.pageIndex,start:row.start,end:row.end,text:row.original});}
    if(!result||result.state==="unknown-outcome"){row.state="unknown-outcome";finish("unknown-outcome");return status();}
    if(result.state==="failed"||result.state==="cancelled"){row.state=result.state;finish(stop==="cancel"?"cancelled":result.state);return status();}
    if(result.state!=="completed")throw Error("invalid terminal receipt");
    const allowed=approved();
    saveResult(row,result.text,!allowed||stop==="cancel");
    if(allowed&&stop!=="cancel"&&key&&cached===null)try{cache.put(key,result.text);}catch{/* Cache failure must not discard a completed result. */}
    if(stop==="cancel"){finish("cancelled");return status();}
    if(!allowed){phase="review-required";return status();}
    if(index===work.length){finish("completed");return status();}
    phase=stop==="pause"?"paused":"ready";stop=null;return status();
   }catch{row.state=dispatched?"unknown-outcome":"failed";finish(dispatched?"unknown-outcome":"failed");return status();}
   finally{busy=false;}
  }
}
