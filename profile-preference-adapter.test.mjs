import {createProfilePreferenceAdapter} from './profile-preference-adapter.mjs';
import {createCombinedSettingsStore} from './combined-settings-store.mjs';
function preferenceChecks(adapter,store){
 let n=0;
 const eq=(a,b)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw Error("mismatch "+JSON.stringify([a,b]));};
 const throws=f=>{let c=false;try{f()}catch{c=true}if(!c)throw Error("expected rejection");};
 const key="extensions.einstein-for-zotero.dev.settings.snapshot";
 const fixture=()=>{let raw=null,type=0,user=false,locked=false,writes=0,mutate=false;const check=k=>eq(k,key);return {prefs:{getPrefType:k=>{check(k);return type;},prefHasUserValue:k=>{check(k);return user;},prefIsLocked:k=>{check(k);return locked;},getStringPref:k=>{check(k);return raw;},setStringPref:(k,v)=>{check(k);writes++;type=32;user=true;raw=mutate?"changed":v;}},force:(v,t=32,u=true)=>{raw=v;type=t;user=u;},lock:v=>locked=v,mutate:v=>mutate=v,writes:()=>writes,raw:()=>raw};};
 let f=fixture(),a=adapter(f.prefs),s=store(a),d=s.load();eq(d.revision,0);eq(f.writes(),0);n++;
 d.base.appearance.theme="dark";d.extension.display.panelDock="left";eq(s.save(0,d),{state:"saved",revision:1});eq(s.load().extension.display.panelDock,"left");eq(f.writes(),1);n++;
 const s2=store(adapter(f.prefs));eq(s2.save(0,d),{state:"conflict",revision:1});eq(f.writes(),1);n++;
 f.lock(true);d=s.load();d.base.appearance.theme="light";eq(s.save(1,d),{state:"unknown-outcome"});eq(f.writes(),1);eq(s.load().base.appearance.theme,"dark");n++;
 f=fixture();f.force("{bad");s=store(adapter(f.prefs));throws(()=>s.load());throws(()=>s.save(0,d));eq(f.raw(),"{bad");eq(f.writes(),0);n++;
 for(const [v,t,u] of [[1,64,true],["default",32,false],["a".repeat(65537),32,true]]){f=fixture();f.force(v,t,u);throws(()=>adapter(f.prefs).read());eq(f.writes(),0);}n++;
 f=fixture();a=adapter(f.prefs);eq(a.compareAndSet("wrong","next"),false);eq(f.writes(),0);throws(()=>a.compareAndSet(null,""));throws(()=>a.compareAndSet(null,"x".repeat(65537)));n++;
 f=fixture();f.mutate(true);s=store(adapter(f.prefs));eq(s.save(0,s.load()),{state:"unknown-outcome"});eq(f.raw(),"changed");eq(f.writes(),1);n++;
 throws(()=>adapter({}));n++;
 return n;
}
console.log('Passed '+preferenceChecks(createProfilePreferenceAdapter,createCombinedSettingsStore)+' checks');
