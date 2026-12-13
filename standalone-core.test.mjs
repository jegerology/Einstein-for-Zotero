import {createStandaloneCore} from './standalone-core.mjs';
async function integrationChecks(make){
 let n=0;const eq=(a,b)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw Error("mismatch "+JSON.stringify([a,b]));};const rejects=async f=>{let caught=false;try{await f();}catch{caught=true;}if(!caught)throw Error("expected rejection");};
 const d=(id,requires=[])=>({id,version:"1.0.0",requires,contributions:[]});
 const all=[d("reader"),d("export",["reader"]),d("history"),d("templates")];
 const f=()=>{const log=[];const callbacks=Object.fromEntries(all.map(m=>[m.id,reg=>{log.push("start:"+m.id);reg(()=>log.push("stop:"+m.id));}]));return {log,callbacks};};
 const obs={itemRead:true,readerEvents:true};
 let x=f(),c=make("9.0.5",obs,all,x.callbacks,["reader","export","history"]);let s=await c.start();eq(s.phase,"running");eq(x.log,["start:reader","start:export","start:history"]);eq(s.externalServicesStarted,false);await c.stop();eq(x.log.slice(3),["stop:history","stop:export","stop:reader"]);n++;
 x=f();c=make("10.0.10",{},all,x.callbacks,["reader","export","history"]);s=await c.start();eq(s.phase,"degraded");eq(x.log,["start:history"]);eq(s.modules.find(m=>m.id==="reader").reason,"host-capability-missing");await c.stop();n++;
 x=f();x.callbacks.reader=reg=>{reg(()=>x.log.push("rollback"));throw Error("synthetic");};c=make("10.0.10",obs,all,x.callbacks,["reader","export","history"]);s=await c.start();eq(s.modules.find(m=>m.id==="export").reason,"dependency-unavailable");eq(x.log,["rollback","start:history"]);await c.stop();n++;
 x=f();c=make("11.0",obs,all,x.callbacks,["history"]);eq((await c.start()).phase,"unsupported");eq(x.log,[]);await c.stop();n++;
 x=f();await rejects(()=>make("10.0",obs,[d("ai")],{ai:()=>{}},["ai"]));await rejects(()=>make("10.0",obs,all,x.callbacks,["export"]));n++;
 x=f();let fail=true;x.callbacks.history=reg=>reg(()=>{if(fail)throw Error("synthetic");});c=make("10.0",obs,all,x.callbacks,["history"]);await c.start();eq((await c.stop()).phase,"cleanup-required");await rejects(()=>c.start());fail=false;eq((await c.stop()).phase,"idle");eq((await c.start()).phase,"running");await c.stop();n++;
 x=f();let release;x.callbacks.history=()=>new Promise(resolve=>{release=resolve;});c=make("10.0",obs,all,x.callbacks,["history"]);const pending=c.start();await rejects(()=>c.stop());release();await pending;await c.stop();n++;
 x=f();c=make("10.0",obs,all,x.callbacks,[]);eq((await c.start()).phase,"running");eq(x.log,[]);await rejects(()=>c.start());await c.stop();n++;
 return n;
}
console.log('Passed '+await integrationChecks(createStandaloneCore)+' integration checks');
