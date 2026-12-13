// Pure bounded queue. Terminal receipt and archive acknowledgement must be authenticated by caller; no I/O or execution.
export function createTaskQueue({capacity=16,concurrency=1,maxHistory=64}={}){
 if(!Number.isSafeInteger(capacity)||capacity<1||capacity>64||!Number.isSafeInteger(concurrency)||concurrency<1||concurrency>2||!Number.isSafeInteger(maxHistory)||maxHistory<1||maxHistory>256)throw Error("invalid limits");
 const tasks=new Map();let serial=0,interactiveStreak=0,paused=false;
 const validId=id=>typeof id==="string"&&/^[A-Za-z0-9_-]{1,80}$/.test(id)&&!/\s/.test(id);
 const live=()=>[...tasks.values()].filter(t=>["queued","running","cancel-requested","unknown-outcome"].includes(t.state));
 const active=()=>live().filter(t=>t.state!=="queued");
 const copy=t=>({...t});
 function get(id){if(!validId(id)||!tasks.has(id))throw Error("unknown task");return tasks.get(id);}
 function terminal(t,state){t.state=state;return copy(t);}
 return Object.freeze({
  submit(id,priority){if(!validId(id)||!Number.isSafeInteger(priority)||priority<0||priority>4)throw Error("invalid task");if(tasks.has(id)){const t=get(id);if(t.priority!==priority)throw Error("id conflict");return {state:"existing",task:copy(t)};}if(live().length>=capacity||tasks.size>=capacity+maxHistory)return {state:"full"};if(serial===Number.MAX_SAFE_INTEGER)throw Error("sequence exhausted");const t={id,priority,sequence:++serial,state:"queued"};tasks.set(id,t);return {state:"accepted",task:copy(t)};},
  claim(){if(active().length>=concurrency)return null;const q=live().filter(t=>t.state==="queued"&&(!paused||t.priority<=1));if(!q.length)return null;let pool=q;const lower=q.filter(t=>t.priority>1);if(interactiveStreak>=4&&lower.length)pool=lower;const t=pool.sort((a,b)=>a.priority-b.priority||a.sequence-b.sequence)[0];interactiveStreak=t.priority<=1?Math.min(4,interactiveStreak+1):0;t.state="running";return copy(t);},
  cancel(id){const t=get(id);if(t.state==="queued")return terminal(t,"cancelled");if(t.state==="running")t.state="cancel-requested";return copy(t);},
  unknown(id){const t=get(id);if(!["running","cancel-requested"].includes(t.state))throw Error("invalid transition");t.state="unknown-outcome";return copy(t);},
  settle(id,outcome){const t=get(id);if(!["running","cancel-requested","unknown-outcome"].includes(t.state)||!["completed","failed","cancelled"].includes(outcome))throw Error("invalid terminal receipt");return terminal(t,outcome);},
  pauseBackground(value){if(typeof value!=="boolean")throw Error("invalid pause");paused=value;},
  snapshot(){return [...tasks.values()].map(copy);},
  acknowledgeArchived(id){const t=get(id);if(!["completed","failed","cancelled"].includes(t.state))throw Error("not terminal");tasks.delete(id);return true;}
 });
}
