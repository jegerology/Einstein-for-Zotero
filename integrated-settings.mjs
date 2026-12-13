import {validate} from './settings-v2.mjs';
import {planEcosystemUI} from './ecosystem-ui-plan.mjs';
// Integration candidate: single owner for duplicate base settings; no authorization.
export function extensionDefaults(){
 return {connections:{mt:true,autoDetectLocal:false,autoReconnect:false,localOnly:true},display:{themeSource:"host",panelDock:"right",panelStartup:"closed",titleDisplay:"secondary",toolbar:["translate","notes","ecosystem-status"],contextMenu:["translate","notes","send-workspace"],tabs:["translation","research","notes","tasks","connections"]},links:{project:false,knowledge:false,report:false,task:false,backup:false,theme:false,crossNavigation:false}};
}
export function integratedSettings(baseSettings,extension,observed){
 const b=validate(baseSettings);
 const exact=(o,keys)=>o!==null&&typeof o==="object"&&!Array.isArray(o)&&Object.getPrototypeOf(o)===Object.prototype&&Reflect.ownKeys(o).length===keys.length&&keys.every(k=>{const d=Object.getOwnPropertyDescriptor(o,k);return d?.enumerable===true&&Object.hasOwn(d,"value");});
 const defaults=extensionDefaults();
 if(!exact(extension,Object.keys(defaults))||!Object.keys(defaults).every(k=>exact(extension[k],Object.keys(defaults[k]))))throw Error("invalid extension");
 if(!exact(observed,["services","vision","network"])||typeof observed.vision!=="boolean"||typeof observed.network!=="boolean")throw Error("invalid observed policy");
 const {connections,display,links}=extension;
 const m=b.modules;
 const composed={connections:{...connections,einstein:m.einstein,workspace:m.workspace,llm:m.ai},display:{...display,popupMode:b.translation.selectionMode},links};
 const p=planEcosystemUI(composed,observed.services);
 const localTranslation=m.translation&&(p.connections.mt.available||p.connections.llm.available);
 const enabled={translate:localTranslation,research:m.explorer&&b.explorer.mode!=="off"&&[b.explorer.sourceCrossref,b.explorer.sourceOpenAlex,b.explorer.sourcePubmed,b.explorer.sourceOrcid,b.explorer.sourceInstitution].some(Boolean)&&!connections.localOnly&&observed.network&&observed.services.networkGrant,notes:m.history,tasks:m.history,"send-workspace":p.connections.workspace.available&&observed.services.workspaceWriteGrant,"ecosystem-status":true};
 const decorate=a=>a.map(x=>({id:x.id,available:enabled[x.id]}));
 const tabMap={translation:"translate",research:"research",notes:"notes",tasks:"tasks",connections:"ecosystem-status"};
 return {schema:1,connections:p.connections,display:{...p.display,toolbar:b.reader.toolbar?decorate(p.display.toolbar):[],contextMenu:b.reader.selectionMenu?decorate(p.display.contextMenu):[],tabs:b.reader.sidePanel?p.display.tabs.map(id=>({id,available:enabled[tabMap[id]]})):[],translationMode:localTranslation?b.translation.selectionMode:"off",titleDisplay:localTranslation&&b.translation.titleMode!=="off"?p.display.titleDisplay:"original"},capabilities:{translation:localTranslation,ocr:localTranslation&&m.ai&&p.connections.llm.available&&observed.vision&&b.translation.ocrEnabled,research:enabled.research},linkCandidates:p.linkCandidates,networkDiscoveryCandidate:p.networkDiscoveryCandidate,autoReconnectCandidate:p.autoReconnectCandidate,writeAuthorized:false,transferAuthorized:false};
}
