import {createCombinedSettingsStore} from './combined-settings-store.mjs';
function combinedChecks(make){
 let n=0;const eq=(a,b)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw Error("mismatch "+JSON.stringify([a,b]));};const throws=f=>{let ok=false;try{f()}catch{ok=true}if(!ok)throw Error("expected rejection");};
 const fixture=()=>{let raw=null,writes=0;return {read:()=>raw,compareAndSet:(a,b)=>{writes++;if(a!==raw)return false;raw=b;return true;},force:v=>raw=v,writes:()=>writes};};
 let a=fixture(),s=make(a),d=s.load();eq(d.revision,0);eq(d.extension.connections.mt,true);eq(d.base.modules.ai,false);eq(a.writes(),0);n++;
 d.base.appearance.theme="dark";d.extension.display.panelDock="left";eq(s.save(0,d),{state:"saved",revision:1});eq(s.load().base.appearance.theme,"dark");eq(s.load().extension.display.panelDock,"left");n++;
 eq(make(a).save(0,d),{state:"conflict",revision:1});eq(a.writes(),1);n++;
 d=s.load();d.extension.connections.llm=true;throws(()=>s.save(1,d));eq(a.writes(),1);n++;
 d=s.load();d.extension.display.toolbar=["translate","translate"];throws(()=>s.save(1,d));eq(a.writes(),1);n++;
 d=s.load();d.base.modules.ai=true;d.extension.connections.mt=false;eq(s.save(1,d),{state:"saved",revision:2});eq(s.load().base.modules.ai,true);eq(s.load().extension.connections.mt,false);n++;
 d=s.load();d.extension.display.tabs.push("invalid");eq(s.load().extension.display.tabs.includes("invalid"),false);n++;
 a.force("{broken");throws(()=>s.load());throws(()=>s.save(2,d));eq(a.read(),"{broken");n++;
 a=fixture();s=make({...a,compareAndSet:(old,next)=>{a.compareAndSet(old,next);throw Error("lost ack");}});eq(s.save(0,s.load()),{state:"unknown-outcome"});eq(s.load().revision,1);n++;
 a=fixture();s=make({...a,compareAndSet:()=>true});eq(s.save(0,s.load()),{state:"unknown-outcome"});n++;
 a=fixture();s=make(a);d=s.load();d.revision=2;throws(()=>s.save(0,d));a.force(JSON.stringify({schema:2,snapshot:d}));throws(()=>s.load());eq(a.writes(),0);n++;
 return n;
}
console.log('Passed '+combinedChecks(createCombinedSettingsStore)+' checks');
