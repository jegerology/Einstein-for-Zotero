// Node-compatible test runner, not yet executed in Node.
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const sandbox=vm.createContext({});
vm.runInContext(readFileSync(new URL('./addon/bootstrap.js',import.meta.url),'utf8'),sandbox);
function checks(make){
 let n=0;
 const eq=(a,b)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw Error("mismatch "+JSON.stringify([a,b]));};
 const fixture=(version="10.0.10")=>{let calls=[],menu;const host={version,MenuManager:{registerMenu(m){menu=m;calls.push("register");return "test-id";},unregisterMenu(id){calls.push(id);}}};return {host,calls,menu:()=>menu};};
 let f=fixture(), count=0, b=make(f.host,()=>count++);eq(b.startup(),"started");eq(b.startup(),"already-started");eq(f.calls,["register"]);f.menu().menus[0].onCommand();eq(count,1);eq(b.shutdown(),"stopped");f.menu().menus[0].onCommand();eq(count,1);eq(b.shutdown(),"stopped");eq(f.calls,["register","test-id"]);n++;
 for(const v of ["8.0","11.0","10.1","9.0-beta.1","10.0.1\n"]){f=fixture(v);b=make(f.host,()=>{});eq(b.startup(),"unsupported");eq(f.calls,[]);}n++;
 f=fixture("9.0.5");b=make(f.host,()=>{});eq(b.startup(),"started");eq(b.shutdown(),"stopped");n++;
 b=make({version:"10.0.10"},()=>{});eq(b.startup(),"unsupported");n++;
 f=fixture();f.host.MenuManager.registerMenu=()=>{throw Error("simulated");};b=make(f.host,()=>{});eq(b.startup(),"registration-failed");eq(b.status().enabled,false);n++;
 f=fixture();let fail=true;f.host.MenuManager.unregisterMenu=()=>{if(fail)throw Error("simulated");};b=make(f.host,()=>{});b.startup();eq(b.shutdown(),"cleanup-failed");eq(b.status(),{enabled:false,cleanupPending:true});eq(b.startup(),"cleanup-required");fail=false;eq(b.shutdown(),"stopped");eq(b.status().cleanupPending,false);n++;
 return n;
}
console.log('Passed '+checks(sandbox.nativeLifecycle)+' checks');
