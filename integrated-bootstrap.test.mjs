import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const bundle=readFileSync(new URL('addon/bootstrap.js',import.meta.url),'utf8');
async function bootChecks(load){
 const id="einstein-for-zotero@local.invalid",key="__einsteinForZoteroDevSettings";
 const eq=(a,b)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw Error("mismatch "+JSON.stringify([a,b]));};
 let n=0;
 function fixture({pane=true,menu=true,reader=false,version="10.0.1"}={}){
  const calls=[];let reads=0,writes=0;
  const host={version};
  if(pane)host.PreferencePanes={async register(x){calls.push("pane:"+x.id);return x.id;},unregister(x){calls.push("unpane:"+x);}};
  if(reader)host.Reader={registerEventListener(t,h){calls.push("reader:"+t);},unregisterEventListener(t,h){calls.push("unreader:"+t);}};
  if(menu)host.MenuManager={registerMenu(x){calls.push("menu:"+x.menuID);return x.menuID;},unregisterMenu(x){calls.push("unmenu:"+x);}};
  const prefs={prefHasUserValue(){reads++;return false;},getPrefType(){reads++;return 0;},getStringPref(){reads++;throw Error("unexpected");},setStringPref(){writes++;},prefIsLocked(){return false;}};
  const hooks=load(host,{prefs,prompt:{alert(){}}});
  return {host,hooks,calls,counts:()=>[reads,writes]};
 }
 let f=fixture();await f.hooks.startup({id});eq(f.calls.filter(x=>x.startsWith("pane:")).length,1);eq(f.calls.filter(x=>x.startsWith("menu:")).length,1);eq(f.counts(),[0,0]);eq(typeof f.host[key].mount,"function");await f.hooks.startup({id});eq(f.calls.length,2);await f.hooks.shutdown();eq(key in f.host,false);eq(f.calls.length,4);eq(f.counts(),[0,0]);n++;
 f=fixture({pane:false});await f.hooks.startup({id});eq(f.calls,["menu:einstein-zotero-status"]);await f.hooks.shutdown();eq(f.calls.length,2);n++;
 f=fixture({menu:false});await f.hooks.startup({id});eq(f.calls,["pane:einstein-for-zotero-dev-settings"]);await f.hooks.shutdown();eq(f.calls.length,2);n++;
 f=fixture();await f.hooks.startup({id:"foreign"});eq(f.calls,[]);eq(f.counts(),[0,0]);await f.hooks.shutdown();n++;
 f=fixture({version:"11.0"});await f.hooks.startup({id});eq(f.calls,[]);eq(key in f.host,false);await f.hooks.shutdown();n++;
 f=fixture({reader:true});await f.hooks.startup({id});eq(f.calls.filter(x=>x==='reader:renderTextSelectionPopup').length,1);eq(f.counts(),[0,0]);await f.hooks.shutdown();eq(f.calls.filter(x=>x==='unreader:renderTextSelectionPopup').length,1);n++;
 f=fixture({reader:true});const start=f.hooks.startup({id}),stop=f.hooks.shutdown();await Promise.all([start,stop]);eq(f.calls.filter(x=>x.startsWith('reader:')).length,0);n++;
 return n;
}
const load=(host,services)=>{const context=vm.createContext({Zotero:host,Services:services});vm.runInContext(bundle,context);return {startup:context.startup,shutdown:context.shutdown};};
console.log('Passed '+await bootChecks(load)+' combined bootstrap checks');
