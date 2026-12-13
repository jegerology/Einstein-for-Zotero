// Replaces legacy nativeLifecycle harness after #23. Tests actual generated bundle in one realm.
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const files=["lifecycle.mjs","host-preflight.mjs","module-registry.mjs","standalone-core.mjs","settings-v2.mjs","ecosystem-ui-plan.mjs","integrated-settings.mjs","combined-settings-store.mjs","settings-controller.mjs","settings-panel.mjs","profile-preference-adapter.mjs","native-settings-entry.mjs","native-reader-preview.mjs"];
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const expected=files.map(name=>read(name).replace(/^import .*;\n/gm,'').replace(/^export (?=(class|function) )/gm,'')).join('\n')+'\n'+read('native-core-entry.js');
assert.equal(read('addon/bootstrap.js'),expected);
const context=vm.createContext({});
vm.runInContext(expected,context);
async function raceChecks(make){
 const id="einstein-for-zotero@local.invalid";
 const eq=(a,b)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw Error("mismatch "+JSON.stringify([a,b]));};
 let n=0,callbacks=[],shows=0,log=[],fail=false;
 const host={version:"10.0.10",MenuManager:{registerMenu(x){callbacks.push(x.menus[0].onCommand);log.push("start");return "menu-"+callbacks.length;},unregisterMenu(x){log.push(x);if(fail)throw Error("synthetic");}}};
 const e=make(host,()=>shows++);
 await e.start(id);const first=callbacks[0];first();eq(shows,1);await e.stop();first();eq(shows,1);n++;
 await e.start(id);first();eq(shows,1);callbacks[1]();eq(shows,2);await e.stop();n++;
 const p=e.start(id),q=e.stop();eq((await p).acceptCommands,false);callbacks[2]();eq(shows,2);await q;eq(e.status().core,null);n++;
 await e.start(id);fail=true;const old=callbacks[3];await e.stop();old();eq(shows,2);eq(e.status().core.phase,"cleanup-required");fail=false;await e.stop();await e.start(id);old();eq(shows,2);callbacks[4]();eq(shows,3);await e.stop();n++;
 const start=e.start(id),stop=e.stop(),restart=e.start(id);eq((await start).acceptCommands,false);await stop;eq((await restart).acceptCommands,true);callbacks[5]();eq(shows,3);callbacks[6]();eq(shows,4);await e.stop();n++;
 return n;
}
console.log('Passed '+await vm.runInContext('('+raceChecks.toString()+')(nativeCoreEntry)',context)+' race checks');
