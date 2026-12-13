import {createSelectionGate} from './selection-gate.mjs';
function runChecks(make){
  let n=0;const eq=(a,b)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw Error('assertion failed: '+JSON.stringify([a,b]));};const throws=f=>{let yes=false;try{f()}catch{yes=true}if(!yes)throw Error('expected rejection');};
  let g=make();eq(g.claim(),null);eq(g.status(),{closed:false,activeId:null,pendingId:null});n++;
  g=make();let a=g.offer(10);eq(g.claim(),{id:a.id,bytes:10});eq(g.finish(a.id),{accepted:true,display:true});n++;
  g=make();a=g.offer(10);g.claim();let b=g.offer(20);eq(b.cancelId,a.id);eq(g.claim(),null);eq(g.finish(a.id),{accepted:true,display:false});eq(g.claim(),{id:b.id,bytes:20});n++;
  g=make();a=g.offer(1);b=g.offer(2);eq(g.claim(),{id:b.id,bytes:2});eq(g.finish(a.id),{accepted:false,display:false});n++;
  g=make();a=g.offer(1);g.claim();b=g.offer(2);let c=g.offer(3);eq(g.finish(a.id),{accepted:true,display:false});eq(g.claim(),{id:c.id,bytes:3});n++;
  g=make();a=g.offer(1);g.claim();eq(g.invalidate(),a.id);eq(g.finish(a.id),{accepted:true,display:false});eq(g.claim(),null);n++;
  g=make();a=g.offer(1);g.claim();g.offer(2);eq(g.close(),a.id);eq(g.finish(a.id),{accepted:true,display:false});eq(g.claim(),null);throws(()=>g.offer(1));n++;
  g=make(10);for(const v of [0,-1,11,1.5,NaN,'1',Infinity])throws(()=>g.offer(v));eq(g.claim(),null);throws(()=>make(0));n++;
  g=make();a=g.offer(1);const q=g.claim();q.id=99;eq(g.finish(a.id),{accepted:true,display:true});eq(g.finish(a.id),{accepted:false,display:false});n++;
  g=make();a=g.offer(1);g.claim();for(let i=0;i<10000;i++)b=g.offer(2);eq(g.status(),{closed:false,activeId:a.id,pendingId:b.id});eq(g.finish(a.id),{accepted:true,display:false});eq(g.claim(),{id:b.id,bytes:2});n++;
  return n;
}
console.log('Passed '+runChecks(createSelectionGate)+' synthetic checks');
