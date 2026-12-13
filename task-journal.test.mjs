import {replayTaskJournal,appendTaskEvent} from './task-journal.mjs';
function journalChecks(){
 let n=0;const eq=(a,b)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw Error("mismatch "+JSON.stringify([a,b]));};const throws=f=>{let c=false;try{f()}catch{c=true}if(!c)throw Error("expected rejection");};
 const e=(sequence,state,taskId="a",operation="translate")=>({schema:1,sequence,eventId:"event-"+sequence,taskId,operation,state,at:sequence});
 eq(replayTaskJournal([]),{schema:1,lastSequence:0,tasks:[],eventsRetained:0});n++;
 let a=[e(1,"queued"),e(2,"running"),e(3,"completed")];let r=replayTaskJournal(a);eq(r.eventsRetained,3);eq(r.tasks[0].recovery,"historical");n++;
 for(const state of ["running","cancel-requested","unknown-outcome"]){a=[e(1,"queued"),e(2,"running")];if(state!=="running")a.push(e(3,state));r=replayTaskJournal(a);eq(r.tasks[0].recovery,"reconcile-before-retry");eq(r.tasks[0].autoResume,false);}n++;
 eq(replayTaskJournal([e(1,"queued")]).tasks[0].recovery,"review-before-start");n++;
 throws(()=>replayTaskJournal([e(1,"completed")]));throws(()=>replayTaskJournal([e(1,"queued"),e(2,"completed")]));throws(()=>replayTaskJournal([e(1,"queued"),e(2,"running"),e(3,"completed"),e(4,"queued")]));n++;
 throws(()=>replayTaskJournal([e(2,"queued")]));throws(()=>replayTaskJournal([e(1,"queued"),{...e(2,"running"),eventId:"event-1"}]));throws(()=>replayTaskJournal([e(1,"queued"),e(2,"running","a","research")]));n++;
 throws(()=>replayTaskJournal([{...e(1,"queued"),text:"private"}]));throws(()=>replayTaskJournal([e(1,"queued"),{...e(2,"running"),at:0}]));n++;
 a=[e(1,"queued")];eq(appendTaskEvent(a,e(2,"running"),0),{state:"conflict",lastSequence:1});const b=appendTaskEvent(a,e(2,"running"),1);eq(b.persisted,false);eq(a.length,1);b.events[0].state="failed";eq(a[0].state,"queued");n++;
 a=Array.from({length:512},(_,i)=>e(i+1,"queued","task-"+i));eq(appendTaskEvent(a,e(513,"queued","extra"),512).state,"segment-full");eq(a.length,512);n++;
 a=[e(1,"queued"),e(2,"queued","b","research"),e(3,"cancelled"),e(4,"running","b","research"),e(5,"failed","b","research")];r=replayTaskJournal(a);eq(r.tasks.map(t=>t.state),["cancelled","failed"]);eq(r.eventsRetained,5);n++;
 return n;
}
console.log('Passed '+journalChecks()+' checks');
