// Experimental host entry, no external service or library access.
function nativeLifecycle(host,prompt){
  const pluginID="einstein-for-zotero@local.invalid";
  let menuID=null,enabled=false, uncertain=false;
  function startup(){
    if(enabled)return "already-started";
    if(menuID!==null||uncertain)return "cleanup-required";
    if(!host||typeof host.version!=="string"||! /^(9|10)\.0(\.\d+)?(?![\s\S])/.test(host.version)||!host.MenuManager||typeof host.MenuManager.registerMenu!=="function"||typeof host.MenuManager.unregisterMenu!=="function")return "unsupported";
    try{
      const id=host.MenuManager.registerMenu({menuID:"einstein-zotero-status",pluginID,target:"main/menubar/tools",menus:[{menuType:"menuitem",l10nID:"einstein-zotero-status-menu",onCommand:()=>{if(enabled)prompt();}}]});
      if(typeof id!=="string"||!id){uncertain=true;return "registration-unconfirmed";}
      menuID=id;enabled=true;return "started";
    }catch{uncertain=true;return "registration-failed";}
  }
  function shutdown(){
    enabled=false;
    if(uncertain)return "native-cleanup-required";
    if(menuID===null)return "stopped";
    try{host.MenuManager.unregisterMenu(menuID);menuID=null;return "stopped";}catch{return "cleanup-failed";}
  }
  return {startup,shutdown,status:()=>({enabled,cleanupPending:uncertain||(menuID!==null&&!enabled)})};
}
var einsteinLifecycle;
function startup({id}) {
  if (id !== 'einstein-for-zotero@local.invalid') return;
  if (!einsteinLifecycle) einsteinLifecycle = nativeLifecycle(Zotero, () => Services.prompt.alert(null, 'Einstein for Zotero', 'Development shell. No AI or workspace connected.'));
  Zotero.debug('Einstein for Zotero: ' + einsteinLifecycle.startup());
}
function shutdown() {
  if (einsteinLifecycle) Zotero.debug('Einstein for Zotero: ' + einsteinLifecycle.shutdown());
}
function install() {}
function uninstall() {}
