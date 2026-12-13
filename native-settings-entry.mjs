// Experimental native pane registration; actual Zotero compatibility unverified.
export function nativeSettingsEntry(host,prefs,makeStore,attach,mount){
 const key="__einsteinForZoteroDevSettings",id="einstein-for-zotero-dev-settings",pluginID="einstein-for-zotero@local.invalid";
 let phase="idle",accept=false,registered=false,exposed=false,uncertain=false,tail=Promise.resolve(),epoch=0,writing=false;
 const panels=new Map();
 const schedule=fn=>{const p=tail.then(fn);tail=p.catch(()=>{});return p;};
 const state=()=>({phase,accept,registered,uncertain,panels:panels.size});
 let store,api=null;
 const makeAPI=token=>Object.freeze({
  mount(root){
   if(!accept||epoch!==token||!root||root.id!=="efz-dev-settings-root")throw Error("settings unavailable");
   if(panels.has(root))return panels.get(root).handle;
   if(panels.size>=8)throw Error("settings window limit");
   const controller=attach(root,store,mount);
   const handle=Object.freeze({dispose(){const item=panels.get(root);if(item?.handle!==handle)return;controller.dispose();panels.delete(root);}});
   panels.set(root,{controller,handle});return handle;
  }
 });
 return {
  start(){const requested=epoch;return schedule(async()=>{
   if(phase!=="idle"||requested!==epoch)return state();
   if(!host||typeof host.version!=="string"||! /^(9|10)\.0(\.\d+)?(?![\s\S])/.test(host.version)||!host.PreferencePanes||typeof host.PreferencePanes.register!=="function"||typeof host.PreferencePanes.unregister!=="function"||key in host){phase="unsupported";return state();}
   try{
    const inner=makeStore(prefs);
    store={load:()=>inner.load(),save:(revision,draft)=>{if(!accept||requested!==epoch||writing)return {state:"conflict"};writing=true;try{return inner.save(revision,draft);}finally{writing=false;}}};
    api=makeAPI(requested);
    Object.defineProperty(host,key,{value:api,configurable:true,writable:false,enumerable:false});exposed=true;
   }catch{phase="unsupported";return state();}
   phase="starting";
   // Permit lazy pane mounting during host refresh; stop invalidates this immediately.
   accept=requested===epoch;
   try{
    const actual=await host.PreferencePanes.register({pluginID,id,src:"settings-pane.xhtml",scripts:["settings-pane.js"],label:"Einstein for Zotero (Dev)"});
    if(actual!==id)throw Error("unconfirmed pane registration");
    registered=true;phase="running";accept=requested===epoch;
   }catch{accept=false;uncertain=true;phase="cleanup-required";}
   return state();
  });},
  stop(){epoch++;accept=false;return schedule(async()=>{
   let failed=false;
   for(const {handle} of [...panels.values()])try{handle.dispose();}catch{failed=true;}
   if(registered){try{await host.PreferencePanes.unregister(id);registered=false;}catch{failed=true;}}
   if(exposed){try{if(host[key]!==api||!delete host[key])throw Error("namespace changed");exposed=false;}catch{failed=true;}}
   phase=failed||uncertain?"cleanup-required":"idle";if(phase==="idle")store=null;
   return state();
  });},
  status:state
 };
}
