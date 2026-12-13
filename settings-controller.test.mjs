import {attachSettingsController} from './settings-controller.mjs';
import {createCombinedSettingsStore} from './combined-settings-store.mjs';
function controllerChecks(make,createStore){
 const eq=(a,b)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw Error("mismatch "+JSON.stringify([a,b]));};
 const fixture=()=>{let raw=null,writes=0,mounted,disposals=0,mode="normal";const adapter={read:()=>raw,compareAndSet:(old,next)=>{writes++;if(old!==raw)return false;raw=next;if(mode==="lost")throw Error("lost acknowledgement");return true;}};const store=createStore(adapter);const mount=(root,initial,save,reload)=>{mounted={initial,save,reload};return {dispose(){disposals++;}};};return {store,mount,panel:()=>mounted,writes:()=>writes,disposals:()=>disposals,mode:v=>mode=v};};
 let n=0,x=fixture(),c=make({},x.store,x.mount),p=x.panel(),d=p.initial;d.base.appearance.theme="dark";d.extension.display.panelDock="left";eq(p.save(0,d),{state:"saved",revision:1});eq(x.store.load().extension.display.panelDock,"left");eq(c.status().activeRevision,1);n++;
 d=x.store.load();d.base.appearance.theme="light";eq(x.store.save(1,d),{state:"saved",revision:2});d.revision=1;eq(p.save(1,d),{state:"conflict"});eq(c.status().blocked,true);const before=x.writes();eq(p.save(1,d),{state:"conflict"});eq(x.writes(),before);n++;
 eq(c.reload(false),{state:"review-required"});eq(x.disposals(),0);eq(c.reload(true),{state:"reloaded",revision:2});eq(x.disposals(),1);eq(x.panel().initial.base.appearance.theme,"light");n++;
 c.dispose();c.dispose();eq(x.disposals(),2);eq(x.panel().save(2,x.panel().initial),{state:"conflict"});n++;
 x=fixture();c=make({},x.store,x.mount);x.mode("lost");p=x.panel();eq(p.save(0,p.initial),{state:"unknown-outcome"});eq(c.status().blocked,true);eq(x.store.load().revision,1);eq(p.save(0,p.initial),{state:"conflict"});eq(x.writes(),1);eq(c.reload(true),{state:"reloaded",revision:1});n++;
 x=fixture();c=make({},x.store,x.mount);p=x.panel();p.initial.base.appearance.fontPercent=999;eq(p.save(0,p.initial),{state:"unknown-outcome"});eq(x.writes(),0);eq(c.status().blocked,true);n++;
 x=fixture();c=make({},x.store,x.mount);p=x.panel();eq(c.reload(true),{state:'reloaded',revision:0});eq(p.save(0,p.initial),{state:'conflict'});eq(p.reload(true),{state:'stale'});eq(x.writes(),0);eq(x.panel().save(0,x.panel().initial),{state:'saved',revision:1});n++;
 x=fixture();c=make({},x.store,x.mount);p=x.panel();eq(p.reload(false),{state:'review-required'});eq(x.disposals(),0);eq(p.reload(true),{state:'reloaded',revision:0});eq(x.disposals(),1);eq(p.reload(true),{state:'stale'});n++;
 return n;
}
console.log('Passed '+controllerChecks(attachSettingsController,createCombinedSettingsStore)+' checks');
