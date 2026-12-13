// Native candidate, no service connections or library operations.
function nativeCoreEntry(host,showStatus){
 const pluginID="einstein-for-zotero@local.invalid";
 let core=null,acceptCommands=false,tail=Promise.resolve(),uncertain=false,epoch=0,activeToken=null;
 const schedule=fn=>{const task=tail.then(fn);tail=task.catch(()=>{});return task;};
 const state=()=>({core:core?.status()??null,uncertain,acceptCommands});
 return {
  start(id){const requestedEpoch=epoch;return schedule(async()=>{
   if(id!==pluginID||uncertain)return state();
   if(core){if(core.status().phase!=="idle")return state();core=null;}
   // Strict 9.0/10.0 development shell only.
   if(!host||typeof host.version!=="string"||! /^(9|10)\.0(\.\d+)?(?![\s\S])/.test(host.version)||typeof host.MenuManager?.registerMenu!=="function"||typeof host.MenuManager?.unregisterMenu!=="function")return state();
   const catalog=[{id:"diagnostics",version:"0.0.1",requires:[],contributions:["status-menu"]}];
   core=createStandaloneCore(host.version,{},catalog,{diagnostics:register=>{
    let menuId;const token={};
    try{menuId=host.MenuManager.registerMenu({menuID:"einstein-zotero-status",pluginID,target:"main/menubar/tools",menus:[{menuType:"menuitem",l10nID:"einstein-zotero-status-menu",onCommand:()=>{if(acceptCommands&&activeToken===token&&core?.status().phase==="running")showStatus(core.status());}}]});
    if(typeof menuId!=="string"||!menuId)throw Error("unconfirmed");}catch{uncertain=true;throw Error("native registration uncertain");}
    activeToken=token;
    register(()=>{acceptCommands=false;if(activeToken===token)activeToken=null;host.MenuManager.unregisterMenu(menuId);});
   }},["diagnostics"]);
   const s=await core.start();acceptCommands=requestedEpoch===epoch&&!uncertain&&s.phase==="running";return state();
  });},
  stop(){epoch++;acceptCommands=false;activeToken=null;return schedule(async()=>{acceptCommands=false;activeToken=null;if(core){await core.stop();if(core.status().phase==="idle"&&!uncertain)core=null;}return state();});},
  status:state
 };
}
var einsteinEntry, einsteinSettingsEntry, einsteinReaderEntry, einsteinReaderEpoch=0;
async function startup({id}) {
 if(id!=='einstein-for-zotero@local.invalid')return;
 const readerEpoch=einsteinReaderEpoch;
 if (!einsteinEntry) einsteinEntry=nativeCoreEntry(Zotero,s=>Services.prompt.alert(null,'Einstein for Zotero','Development diagnostics: '+s.phase+'; external services disabled.'));
 if (!einsteinSettingsEntry) einsteinSettingsEntry=nativeSettingsEntry(Zotero,Services.prefs,p=>createCombinedSettingsStore(createProfilePreferenceAdapter(p)),attachSettingsController,mountSettingsPanel);
 if (!einsteinReaderEntry) einsteinReaderEntry=createReaderPreview(Zotero,()=>{const snapshot=createCombinedSettingsStore(createProfilePreferenceAdapter(Services.prefs)).load();return snapshot.base.modules.reader&&snapshot.base.reader.selectionMenu;},Zotero.locale==="zh-CN"?"zh-CN":"en");
 await Promise.allSettled([einsteinEntry.start(id),einsteinSettingsEntry.start()]);
 if(readerEpoch===einsteinReaderEpoch)einsteinReaderEntry.start();
}
async function shutdown(){einsteinReaderEpoch++;try{einsteinReaderEntry?.stop();}finally{await Promise.allSettled([einsteinSettingsEntry?.stop(),einsteinEntry?.stop()]);}}
function install(){}
function uninstall(){}
