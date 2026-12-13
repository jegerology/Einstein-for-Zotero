// Pure journal segment replay and append planning; no disk writes or authorization.
export function replayTaskJournal(events){
 const exact=(v,keys)=>v!==null&&typeof v==="object"&&Object.getPrototypeOf(v)===Object.prototype&&Reflect.ownKeys(v).length===keys.length&&keys.every(k=>{const d=Object.getOwnPropertyDescriptor(v,k);return d?.enumerable===true&&Object.hasOwn(d,"value");});
 const id=v=>typeof v==="string"&&/^[A-Za-z0-9_-]{1,80}$/.test(v)&&!/\s/.test(v);
 const operations=["translate","summarize","research","export","archive"];
 const states=["queued","running","cancel-requested","unknown-outcome","completed","failed","cancelled"];
 const allowed={queued:["running","cancelled"],running:["cancel-requested","unknown-outcome","completed","failed","cancelled"],"cancel-requested":["unknown-outcome","completed","failed","cancelled"],"unknown-outcome":["completed","failed","cancelled"],completed:[],failed:[],cancelled:[]};
 if(!Array.isArray(events)||events.length>512)throw Error("invalid journal segment");
 const tasks=new Map(),ids=new Set();let seq=0;
 for(const e of events){
  if(!exact(e,["schema","sequence","eventId","taskId","operation","state","at"])||e.schema!==1||e.sequence!==++seq||!id(e.eventId)||ids.has(e.eventId)||!id(e.taskId)||!operations.includes(e.operation)||!states.includes(e.state)||!Number.isSafeInteger(e.at)||e.at<0)throw Error("invalid journal event");
  const old=tasks.get(e.taskId);
  if(old?(old.operation!==e.operation||!allowed[old.state].includes(e.state)||e.at<old.at):e.state!=="queued")throw Error("invalid transition");
  ids.add(e.eventId);tasks.set(e.taskId,{taskId:e.taskId,operation:e.operation,state:e.state,at:e.at,sequence:e.sequence});
 }
 return {schema:1,lastSequence:seq,tasks:[...tasks.values()].map(t=>({...t,recovery:["running","cancel-requested","unknown-outcome"].includes(t.state)?"reconcile-before-retry":t.state==="queued"?"review-before-start":"historical",autoResume:false})),eventsRetained:events.length};
}
export function appendTaskEvent(events,event,expectedSequence){
 const current=replayTaskJournal(events);
 if(!Number.isSafeInteger(expectedSequence)||expectedSequence<0)throw Error("invalid revision");
 if(expectedSequence!==current.lastSequence)return {state:"conflict",lastSequence:current.lastSequence};
 if(events.length===512)return {state:"segment-full",lastSequence:current.lastSequence};
 const next=[...events,event];const candidate=replayTaskJournal(next);
 return {state:"review-only",lastSequence:candidate.lastSequence,events:next.map(e=>({...e})),persisted:false};
}
