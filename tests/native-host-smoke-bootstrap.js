// Test-only add-on, never included in the product XPI.
var smokeRunning;
function install(){}
function uninstall(){}
function shutdown(){}
function startup(){
 if(smokeRunning)return;
 Zotero.debug('EFZ_SMOKE_HARNESS_START',1);
 smokeRunning=runSmoke().catch(e=>Zotero.debug('EFZ_SMOKE_HARNESS_ERROR '+String(e).slice(0,500),1));
}
async function runSmoke(){
 const out=PathUtils.join(PathUtils.profileDir,'efz-native-result.json');
 const steps=[];
 const check=(value,label)=>{if(!value)throw Error(label);steps.push(label);};
 let state="failed",error=null;
 try{
  await IOUtils.writeUTF8(out+'.stage','harness-started\n');
  await Zotero.initializationPromise;
  await IOUtils.writeUTF8(out+'.stage','zotero-initialized\n');
  await Zotero.uiReadyPromise;
  await IOUtils.writeUTF8(out+'.stage','ui-ready\n');
  const {AddonManager}=ChromeUtils.importESModule("resource://gre/modules/AddonManager.sys.mjs");
  const id="einstein-for-zotero@local.invalid";
  check(/^10\.0\.10$/.test(Zotero.version),"exact Zotero 10.0.10");
  const file=Components.classes["@mozilla.org/file/local;1"].createInstance(Components.interfaces.nsIFile);
  file.initWithPath(PathUtils.join(PathUtils.profileDir,"efz-dev-10.xpi"));
  const candidate=await AddonManager.getInstallForFile(file);
  await IOUtils.writeUTF8(out+'.stage','candidate-installing\n');
  try{await candidate.install();}catch(e){throw Error('Install failed: '+String(e)+'; AddonManager error='+String(candidate.error)+'; state='+String(candidate.state));}
  let installed=await AddonManager.getAddonByID(id);
  check(installed?.version==="0.0.8","exact XPI installed");
  if(!installed.isActive)await installed.enable();
  async function waitFor(predicate){
   for(let i=0;i<100;i++){
    if(await predicate())return true;
    await Zotero.Promise.delay(100);
   }
   return false;
  }
  const api="__einsteinForZoteroDevSettings";
  check(await waitFor(()=>typeof Zotero[api]?.mount==="function"),"native settings bridge active");
  const paneId="einstein-for-zotero-dev-settings";
  const prefKey="extensions.einstein-for-zotero.dev.settings.snapshot";
  check(await waitFor(()=>Zotero.PreferencePanes.pluginPanes.some(p=>p.id===paneId)),"native preference pane registered");
  let win=Zotero.Utilities.Internal.openPreferences(paneId);
  const form=()=>win.document.querySelector("#efz-dev-settings-root form");
  if(!await waitFor(()=>!!form()?.elements?.namedItem("detect"))){
   const root=win.document.querySelector("#efz-dev-settings-root");
   const pane=win.Zotero_Preferences?.panes?.get(paneId);
   throw Error("native form missing; pane="+Boolean(pane)+"; loaded="+Boolean(pane?.loaded)+"; root="+Boolean(root)+"; state="+(root?.getAttribute("data-efz-state")||"none")+"; scope="+Boolean(pane?.scope)+"; panel-stage="+(root?.getAttribute("data-efz-panel-stage")||"none")+"; error-type="+(root?.getAttribute("data-efz-error-type")||"none"));
  }
  check(true,"native expanded settings form mounted");
  const field=form().elements.namedItem("detect");
  field.checked=true;
  field.dispatchEvent(new win.Event("input",{bubbles:true}));
  form().querySelector('[type=submit]').click();
  check(await waitFor(()=>{try{return JSON.parse(Services.prefs.getStringPref(prefKey)).snapshot.extension.connections.autoDetectLocal===true;}catch{return false;}}),"native preference saved");
  win.close();
  await Zotero.Promise.delay(300);
  win=Zotero.Utilities.Internal.openPreferences(paneId);
  check(await waitFor(()=>form()?.elements?.namedItem("detect")?.checked===true),"native preference reopened with saved value");
  win.close();
  await installed.disable();
  check(await waitFor(()=>!(api in Zotero)),"disable removes bridge");
  await installed.enable();
  check(await waitFor(()=>typeof Zotero[api]?.mount==="function"),"enable restores bridge");
  await installed.uninstall();
  check(await waitFor(async()=>!await AddonManager.getAddonByID(id)),"uninstall removes add-on");
  check(await waitFor(()=>!(api in Zotero)),"uninstall removes bridge");
  check(Services.prefs.prefHasUserValue(prefKey),"uninstall retains saved settings");
  state="passed";
 }catch(e){error=String(e).slice(0,500);}
 finally{
  await IOUtils.writeUTF8(out,JSON.stringify({state,steps,error})+"\n");
  Zotero.debug('EFZ_SMOKE_RESULT '+state,1);
  try{Services.startup.quit(Services.startup.eAttemptQuit);}catch{}
 }
}
