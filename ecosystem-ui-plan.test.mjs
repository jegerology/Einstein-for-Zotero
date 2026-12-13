import {planEcosystemUI} from './ecosystem-ui-plan.mjs';
function uiChecks(){
 let n=0;const eq=(a,b)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw Error("mismatch "+JSON.stringify([a,b]));};const throws=f=>{let ok=false;try{f()}catch{ok=true}if(!ok)throw Error("expected rejection");};
 const p=()=>({connections:{einstein:false,workspace:false,llm:false,mt:true,autoDetectLocal:true,autoReconnect:true,localOnly:true},display:{themeSource:"ecosystem",panelDock:"right",panelStartup:"closed",titleDisplay:"secondary",popupMode:"automatic",toolbar:["translate","notes"],contextMenu:["translate","send-workspace"],tabs:["translation","notes"]},links:{project:true,knowledge:true,report:true,task:true,backup:true,theme:true,crossNavigation:true}});
 const o=()=>({einstein:"offline",workspace:"offline",llm:"offline",mt:"ready",themeCompatible:false,networkGrant:false,workspaceWriteGrant:false,einsteinBackupGrant:false,einsteinTaskGrant:false});
 let r=planEcosystemUI(p(),o());eq(r.display.translationMode,"automatic");eq(r.display.toolbar[0].available,true);eq(r.display.themeSource,"host");n++;
 r=planEcosystemUI(p(),{...o(),mt:"offline"});eq(r.display.translationMode,"off");eq(r.display.toolbar[0].available,false);eq(r.display.toolbar[1].available,true);n++;
 let a=p();a.connections.llm=true; r=planEcosystemUI(a,{...o(),llm:"ready",mt:"offline",networkGrant:true});eq(r.display.translationMode,"automatic");eq(r.linkCandidates.report,false);n++;
 a=p();a.connections.einstein=true;r=planEcosystemUI(a,{...o(),einstein:"ready",themeCompatible:true});eq(r.display.themeSource,"ecosystem");eq(r.linkCandidates.backup,false);eq(r.linkCandidates.task,false);n++;
 a=p();a.connections.workspace=true;r=planEcosystemUI(a,{...o(),workspace:"ready"});eq(r.linkCandidates.project,false);r=planEcosystemUI(a,{...o(),workspace:"ready",workspaceWriteGrant:true});eq(r.linkCandidates.project,true);eq(r.writeAuthorized,false);eq(r.transferAuthorized,false);n++;
 a=p();a.display.toolbar=[];a.display.contextMenu=[];a.display.tabs=[];r=planEcosystemUI(a,o());eq(r.display.recoveryEntryRequired,true);eq(r.display.toolbar,[]);n++;
 a=p();a.display.toolbar=["translate","translate"];throws(()=>planEcosystemUI(a,o()));a=p();a.display.tabs=["unknown"];throws(()=>planEcosystemUI(a,o()));n++;
 a=p();a.connections.endpoint="http://example.invalid";throws(()=>planEcosystemUI(a,o()));throws(()=>planEcosystemUI(p(),{...o(),mt:"claimed"}));n++;
 a=p();a.connections.mt=false;r=planEcosystemUI(a,o());eq(r.display.translationMode,"off");n++;
 a=p();a.display.toolbar=["notes","translate"];r=planEcosystemUI(a,o());eq(r.display.toolbar.map(x=>x.id),["notes","translate"]);r.display.tabs.push("tasks");eq(a.display.tabs,["translation","notes"]);n++;
 return n;
}
console.log('Passed '+uiChecks()+' checks');
