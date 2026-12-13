// Pure UI/connection candidate plan; trusted observations only. No actual grants or transfer.
export function planEcosystemUI(prefs, observed) {
 const exact=(o,ks)=>o!==null&&typeof o==="object"&&!Array.isArray(o)&&Object.getPrototypeOf(o)===Object.prototype&&Reflect.ownKeys(o).length===ks.length&&ks.every(k=>{const d=Object.getOwnPropertyDescriptor(o,k);return d?.enumerable===true&&Object.hasOwn(d,"value");});
 const services=["einstein","workspace","llm","mt"];
 const actions=["translate","research","notes","tasks","send-workspace","ecosystem-status"];
 const tabs=["translation","research","notes","tasks","connections"];
 const list=(a,allowed)=>Array.isArray(a)&&a.length<=allowed.length&&Array.from(a).every(x=>allowed.includes(x))&&new Set(a).size===a.length;
 const bool=v=>typeof v==="boolean";
 if(!exact(prefs,["connections","display","links"])||!exact(prefs.connections,[...services,"autoDetectLocal","autoReconnect","localOnly"])||Object.values(prefs.connections).some(v=>!bool(v)))throw Error("invalid connections");
 const d=prefs.display;
 if(!exact(d,["themeSource","panelDock","panelStartup","titleDisplay","popupMode","toolbar","contextMenu","tabs"])||!["host","ecosystem","local"].includes(d.themeSource)||!["left","right"].includes(d.panelDock)||!["closed","remember"].includes(d.panelStartup)||!["original","secondary","column"].includes(d.titleDisplay)||!["off","manual","automatic"].includes(d.popupMode)||!list(d.toolbar,actions)||!list(d.contextMenu,actions)||!list(d.tabs,tabs))throw Error("invalid display");
 const linkNames=["project","knowledge","report","task","backup","theme","crossNavigation"];
 if(!exact(prefs.links,linkNames)||Object.values(prefs.links).some(v=>!bool(v)))throw Error("invalid linkage");
 if(!exact(observed,[...services,"themeCompatible","networkGrant","workspaceWriteGrant","einsteinBackupGrant","einsteinTaskGrant"])||services.some(k=>!["ready","offline","untrusted","unavailable"].includes(observed[k]))||["themeCompatible","networkGrant","workspaceWriteGrant","einsteinBackupGrant","einsteinTaskGrant"].some(k=>!bool(observed[k])))throw Error("invalid observations");
 const ready=k=>prefs.connections[k]&&observed[k]==="ready";
 // ready denotes trusted, already-authorized local service status from future adapter.
 const availability={translate:ready("mt")||ready("llm"),research:ready("llm")&&!prefs.connections.localOnly&&observed.networkGrant,notes:true,tasks:true,"send-workspace":ready("workspace")&&observed.workspaceWriteGrant,"ecosystem-status":true};
 const linkCandidates={project:prefs.links.project&&availability["send-workspace"],knowledge:prefs.links.knowledge&&availability["send-workspace"],report:prefs.links.report&&availability["send-workspace"],task:prefs.links.task&&ready("einstein")&&observed.einsteinTaskGrant,backup:prefs.links.backup&&ready("einstein")&&observed.einsteinBackupGrant,theme:prefs.links.theme&&ready("einstein")&&observed.themeCompatible,crossNavigation:prefs.links.crossNavigation&&ready("workspace")};
 const themeSource=d.themeSource==="ecosystem"&&!linkCandidates.theme?"host":d.themeSource;
 const translationMode=availability.translate?d.popupMode:"off";
 const decorate=items=>items.map(id=>({id,available:availability[id]}));
 return {schema:1,state:"candidate-only",connections:Object.fromEntries(services.map(k=>[k,{enabled:prefs.connections[k],status:observed[k],available:ready(k)}])),display:{themeSource,panelDock:d.panelDock,panelStartup:d.panelStartup,titleDisplay:d.titleDisplay,translationMode,toolbar:decorate(d.toolbar),contextMenu:decorate(d.contextMenu),tabs:[...d.tabs],recoveryEntryRequired:true},linkCandidates,networkDiscoveryCandidate:prefs.connections.autoDetectLocal,autoReconnectCandidate:prefs.connections.autoReconnect,writeAuthorized:false,transferAuthorized:false};
}
