import {defaults} from './settings-v2.mjs';
import {extensionDefaults,integratedSettings} from './integrated-settings.mjs';
function checks(make,def,ext){
 let n=0;const eq=(a,b)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw Error("mismatch "+JSON.stringify([a,b]));};const throws=f=>{let c=false;try{f()}catch{c=true}if(!c)throw Error("expected rejection");};
 const o=()=>({services:{einstein:"offline",workspace:"offline",llm:"offline",mt:"ready",themeCompatible:false,networkGrant:false,workspaceWriteGrant:false,einsteinBackupGrant:false,einsteinTaskGrant:false},vision:false,network:false});
 let b=def(),e=ext(),p=make(b,e,o());eq(p.capabilities.translation,true);eq(p.display.translationMode,"manual");eq(p.connections.llm.enabled,false);n++;
 b.modules.translation=false;p=make(b,e,o());eq(p.capabilities.translation,false);eq(p.display.toolbar[0].available,false);eq(p.display.titleDisplay,"original");n++;
 b=def();b.translation.selectionMode="off";p=make(b,e,o());eq(p.display.translationMode,"off");eq(p.capabilities.translation,true);n++;
 b=def();b.modules.ai=true;e=ext();e.connections.mt=false;let v=o();v.services.llm="ready";p=make(b,e,v);eq(p.capabilities.translation,true);eq(p.capabilities.ocr,false);b.translation.ocrEnabled=true;v.vision=true;eq(make(b,e,v).capabilities.ocr,true);n++;
 b=def();e=ext();v=o();v.services.mt="untrusted";eq(make(b,e,v).capabilities.translation,false);n++;
 b=def();b.reader.toolbar=false;b.reader.selectionMenu=false;b.reader.sidePanel=false;p=make(b,ext(),o());eq(p.display.toolbar,[]);eq(p.display.contextMenu,[]);eq(p.display.tabs,[]);eq(p.display.recoveryEntryRequired,true);n++;
 b=def();e=ext();e.display.themeSource="ecosystem";e.links.theme=true;v=o();v.services.einstein="ready";v.services.themeCompatible=true;eq(make(b,e,v).display.themeSource,"host");b.modules.einstein=true;eq(make(b,e,v).display.themeSource,"ecosystem");n++;
 b=def();e=ext();e.links.project=true;v=o();v.services.workspace="ready";v.services.workspaceWriteGrant=true;eq(make(b,e,v).linkCandidates.project,false);b.modules.workspace=true;p=make(b,e,v);eq(p.linkCandidates.project,true);eq(p.writeAuthorized,false);eq(p.transferAuthorized,false);n++;
 b=def();b.modules.ai=true;e=ext();e.connections.localOnly=false;v=o();v.services.llm="ready";v.services.networkGrant=true;v.network=true;eq(make(b,e,v).capabilities.research,true);b.modules.explorer=false;eq(make(b,e,v).capabilities.research,false);n++;
 e=ext();e.connections.llm=true;throws(()=>make(def(),e,o()));e=ext();e.display.popupMode="automatic";throws(()=>make(def(),e,o()));n++;
 e=ext();e.display.panelDock="left";e.display.toolbar=["notes","translate"];p=make(def(),e,o());eq(p.display.panelDock,"left");eq(p.display.toolbar.map(x=>x.id),["notes","translate"]);n++;
 b=def();e=ext();e.connections.localOnly=false;v=o();v.services.llm="offline";v.services.networkGrant=true;v.network=true;eq(b.modules.ai,false);eq(make(b,e,v).capabilities.research,true);eq(make(b,e,v).display.tabs.find(x=>x.id==="research").available,true);n++;
 v.services.networkGrant=false;eq(make(b,e,v).capabilities.research,false);v.services.networkGrant=true;v.network=false;eq(make(b,e,v).capabilities.research,false);v.network=true;e.connections.localOnly=true;eq(make(b,e,v).capabilities.research,false);n++;
 e.connections.localOnly=false;b.explorer.mode="off";eq(make(b,e,v).capabilities.research,false);b.explorer.mode="manual";for(const k of ["sourceCrossref","sourceOpenAlex","sourcePubmed","sourceOrcid","sourceInstitution"])b.explorer[k]=false;eq(make(b,e,v).capabilities.research,false);n++;
 return n;
}
console.log('Passed '+checks(integratedSettings,defaults,extensionDefaults)+' checks');
