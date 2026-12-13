import {nativeSettingsEntry} from './native-settings-entry.mjs';
async function registrationChecks(make){
 let n=0;const eq=(a,b)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw Error("mismatch "+JSON.stringify([a,b]));};const rejects=f=>{let c=false;try{f()}catch{c=true}if(!c)throw Error("expected rejection");};
 const key="__einsteinForZoteroDevSettings";
 const fixture=()=>{let failure=false,regFailure=false,resolve=null,defer=false,created=0,disposed=0,saves=0;const calls=[];
 const host={version:"10.0.1",PreferencePanes:{async register(x){calls.push(x);if(regFailure)throw Error("uncertain");if(defer)await new Promise(r=>resolve=r);return x.id;},unregister(id){calls.push(id);if(failure)throw Error("cleanup");}}};
 const inner={load:()=>({}),save:()=>{saves++;return {state:"saved"};}};
 const makeStore=()=>inner,attach=(root,s)=>{created++;root.save=s.save;return {dispose(){disposed++;}};};
 return {host,calls,makeStore,attach,mount:()=>{},failure:v=>failure=v,regFailure:v=>regFailure=v,defer:v=>defer=v,resolve:()=>resolve(),counts:()=>[created,disposed,saves]};};
 const create=f=>make(f.host,{},f.makeStore,f.attach,f.mount),root=()=>({id:"efz-dev-settings-root"});
 let f=fixture(),e=create(f);eq((await e.start()).phase,"running");eq(f.calls[0].src,"settings-pane.xhtml");eq(f.calls[0].scripts,["settings-pane.js"]);await e.start();eq(f.calls.length,1);n++;
 let a=root(),b=root();const h=f.host[key].mount(a);eq(f.host[key].mount(a),h);f.host[key].mount(b);eq(f.counts(),[2,0,0]);a.save(0,{});eq(f.counts(),[2,0,1]);h.dispose();h.dispose();eq(f.counts(),[2,1,1]);const savedApi=f.host[key];await e.stop();eq(f.counts(),[2,2,1]);eq(key in f.host,false);rejects(()=>savedApi.mount(root()));eq(b.save(0,{}),{state:"conflict"});n++;
 f=fixture();f.host[key]={foreign:true};e=create(f);eq((await e.start()).phase,"unsupported");await e.stop();eq(f.host[key],{foreign:true});eq(f.calls,[]);n++;
 f=fixture();f.host.version="11.0";e=create(f);eq((await e.start()).phase,"unsupported");eq(f.calls,[]);n++;
 f=fixture();e=create(f);f.regFailure(true);eq((await e.start()).uncertain,true);rejects(()=>f.host[key].mount(root()));await e.stop();eq(key in f.host,false);eq((await e.start()).phase,"cleanup-required");n++;
 f=fixture();e=create(f);await e.start();f.failure(true);eq((await e.stop()).phase,"cleanup-required");f.failure(false);eq((await e.stop()).phase,"idle");n++;
 f=fixture();e=create(f);f.defer(true);const start=e.start();await Promise.resolve();const stop=e.stop();rejects(()=>f.host[key].mount(root()));f.resolve();await start;eq((await stop).phase,"idle");eq(key in f.host,false);n++;
 f=fixture();e=create(f);await e.start();for(let i=0;i<8;i++)f.host[key].mount(root());rejects(()=>f.host[key].mount(root()));await e.stop();eq(f.counts(),[8,8,0]);n++;
 f=fixture();e=create(f);await e.start();const old=f.host[key];const first=root();old.mount(first);await e.stop();await e.start();rejects(()=>old.mount(root()));eq(first.save(0,{}),{state:'conflict'});f.host[key].mount(root());await e.stop();n++;
 return n;
}
console.log('Passed '+await registrationChecks(nativeSettingsEntry)+' checks');
