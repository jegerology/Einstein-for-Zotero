import {createSettingsStore} from './settings-store.mjs';
import {defaults} from './settings-v2.mjs';
function storeChecks(make,defaultSettings){
 let n=0;const eq=(a,b)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw Error("mismatch "+JSON.stringify([a,b]));};const throws=f=>{let ok=false;try{f()}catch{ok=true}if(!ok)throw Error("expected rejection");};
 const fixture=()=>{let raw=null,count=0;return {read:()=>raw,compareAndSet:(old,next)=>{count++;if(raw!==old)return false;raw=next;return true;},set:v=>{raw=v;},writes:()=>count};};
 let a=fixture(),s=make(a);eq(s.load(),{revision:0,settings:defaultSettings()});eq(a.writes(),0);n++;
 let p=defaultSettings();p.appearance.theme="dark";eq(s.save(0,p),{state:"saved",revision:1});eq(s.load(),{revision:1,settings:p});n++;
 const s2=make(a);eq(s2.save(0,defaultSettings()),{state:"conflict",revision:1});eq(a.writes(),1);n++;
 let q=s.load();q.settings.appearance.theme="light";eq(s.load().settings.appearance.theme,"dark");n++;
 a.set("{bad");throws(()=>s.load());throws(()=>s.save(0,p));eq(a.writes(),1);eq(a.read(),"{bad");n++;
 a=fixture();s=make(a);p=defaultSettings();p.ai.apiKey="synthetic";throws(()=>s.save(0,p));eq(a.writes(),0);n++;
 a=fixture();s=make({...a,compareAndSet:()=>false});eq(s.save(0,defaultSettings()),{state:"conflict"});n++;
 a=fixture();s=make({...a,compareAndSet:(old,next)=>{a.compareAndSet(old,next);throw Error("lost acknowledgement");}});eq(s.save(0,defaultSettings()),{state:"unknown-outcome"});eq(s.load().revision,1);n++;
 a=fixture();s=make({...a,compareAndSet:()=>true});eq(s.save(0,defaultSettings()),{state:"unknown-outcome"});n++;
 a=fixture();a.set(JSON.stringify({schema:1,revision:1,settings:defaultSettings()}));s=make(a);throws(()=>s.save(1,defaultSettings()));eq(a.writes(),0);n++;
 return n;
}
console.log('Passed '+storeChecks(createSettingsStore,defaults)+' checks');
