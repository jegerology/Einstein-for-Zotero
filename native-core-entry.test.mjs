import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const context=vm.createContext({});
vm.runInContext(readFileSync(new URL('addon/bootstrap.js',import.meta.url),'utf8'),context);
async function nativeChecks(make){
 let n=0;const eq=(a,b)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw Error("mismatch "+JSON.stringify([a,b]));};
 const id="einstein-for-zotero@local.invalid";
 const fixture=(version="10.0.10")=>{let menu,fail=false,registration="ok";const log=[];const host={version,MenuManager:{registerMenu(x){menu=x;log.push("register");if(registration==="throw")throw Error("failed");return registration==="unknown"?null:"registered";},unregisterMenu(k){log.push(k);if(fail)throw Error("failed");}}};return {host,log,command:()=>menu?.menus[0].onCommand(),fail:v=>{fail=v},registration:v=>{registration=v}};};
 let f=fixture(),count=0,e=make(f.host,()=>count++);eq((await e.start(id)).core.phase,"running");await e.start(id);f.command();eq(count,1);eq(f.log,["register"]);await e.stop();f.command();eq(count,1);eq(f.log,["register","registered"]);n++;
 f=fixture("9.0.5");e=make(f.host,()=>{});eq((await e.start(id)).core.adapter,"zotero9");await e.stop();n++;
 f=fixture("11.0");e=make(f.host,()=>{});eq((await e.start(id)).core,null);eq(f.log,[]);n++;
 f=fixture();e=make(f.host,()=>{});await e.start("other");eq(f.log,[]);n++;
 f=fixture();e=make(f.host,()=>count++);await e.start(id);f.fail(true);eq((await e.stop()).core.phase,"cleanup-required");await e.start(id);eq(f.log,["register","registered"]);f.fail(false);eq((await e.stop()).core,null);await e.start(id);await e.stop();n++;
 for(const mode of ["throw","unknown"]){f=fixture();f.registration(mode);e=make(f.host,()=>{throw Error("unexpected");});const x=await e.start(id);eq(x.uncertain,true);eq(x.core.phase,"degraded");f.command();await e.stop();await e.start(id);eq(f.log,["register"]);}n++;
 f=fixture();e=make(f.host,()=>{});const a=e.start(id),b=e.stop();await a;await b;eq(e.status().core,null);eq(f.log,["register","registered"]);n++;
 return n;
}
// Fixtures must share the module realm for strict plain-object validation.
console.log('Passed '+await vm.runInContext('('+nativeChecks.toString()+')(nativeCoreEntry)',context)+' checks');
