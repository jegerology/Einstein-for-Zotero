import {createTaskQueue} from './task-queue.mjs';
function queueChecks(make){
 let n=0;const eq=(a,b)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw Error("mismatch "+JSON.stringify([a,b]));};const throws=f=>{let c=false;try{f()}catch{c=true}if(!c)throw Error("expected rejection");};
 let q=make();q.submit("long",4);q.submit("short",0);eq(q.claim().id,"short");eq(q.claim(),null);q.settle("short","completed");eq(q.claim().id,"long");n++;
 q=make({capacity:2});q.submit("a",0);q.submit("b",1);eq(q.submit("c",0).state,"full");eq(q.submit("a",0).state,"existing");throws(()=>q.submit("a",1));n++;
 q=make();q.submit("a",0);q.claim();eq(q.cancel("a").state,"cancel-requested");q.submit("b",0);eq(q.claim(),null);q.settle("a","cancelled");eq(q.claim().id,"b");n++;
 q=make();q.submit("a",0);q.claim();q.unknown("a");q.submit("b",0);eq(q.claim(),null);throws(()=>q.acknowledgeArchived("a"));q.settle("a","completed");eq(q.claim().id,"b");n++;
 q=make();q.submit("a",4);q.pauseBackground(true);eq(q.claim(),null);q.submit("b",1);eq(q.claim().id,"b");q.settle("b","completed");q.pauseBackground(false);eq(q.claim().id,"a");n++;
 q=make();q.submit("background",4);for(let i=0;i<5;i++)q.submit("i"+i,0);for(let i=0;i<4;i++){eq(q.claim().id,"i"+i);q.settle("i"+i,"completed");}eq(q.claim().id,"background");n++;
 q=make({concurrency:2});for(let i=0;i<3;i++)q.submit("i"+i,1);eq(q.claim().id,"i0");eq(q.claim().id,"i1");eq(q.claim(),null);n++;
 q=make();q.submit("a",0);eq(q.cancel("a").state,"cancelled");eq(q.claim(),null);throws(()=>q.settle("a","completed"));eq(q.snapshot().length,1);q.acknowledgeArchived("a");eq(q.snapshot(),[]);n++;
 q=make({capacity:1,maxHistory:1});for(const id of ["a","b"]){q.submit(id,0);q.claim();q.settle(id,"completed");}eq(q.submit("c",0).state,"full");q.acknowledgeArchived("a");eq(q.submit("c",0).state,"accepted");n++;
 q=make();throws(()=>q.submit("../a",0));throws(()=>q.submit("a",5));throws(()=>q.settle("x","completed"));q.submit("a",0);q.snapshot()[0].state="completed";eq(q.claim().id,"a");n++;
 return n;
}
console.log('Passed '+queueChecks(createTaskQueue)+' checks');
