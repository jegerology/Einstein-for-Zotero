// Host-independent lifecycle for trusted, bundled modules only.
// Adapter callbacks are not a sandbox. No I/O, network or host globals here.
class Lifecycle {
  #modules = new Map();
  #busy = false;
  #activation = [];
  constructor(definitions) {
    if (!Array.isArray(definitions) || definitions.length > 64) throw new Error('invalid modules');
    for (const d of definitions) {
      if (!d || typeof d.id !== 'string' || !/^[a-z][a-z0-9-]{0,63}$/.test(d.id) ||
          this.#modules.has(d.id) || typeof d.start !== 'function') throw new Error('invalid module');
      this.#modules.set(d.id, {start:d.start, state:'disabled', cleanup:[]});
    }
  }
  status() {
    return Array.from(this.#modules, ([id,m]) => ({id,state:m.state,pendingCleanup:m.cleanup.length}));
  }
  async #exclusive(fn) {
    if (this.#busy) throw new Error('lifecycle busy');
    this.#busy = true;
    try { return await fn(); } finally { this.#busy = false; }
  }
  async #clean(m) {
    // Keep failed disposers for explicit retry; attempt all, in reverse order.
    const failed = [];
    for (const dispose of m.cleanup.slice().reverse()) {
      try { await dispose(); } catch { failed.unshift(dispose); }
    }
    m.cleanup = failed;
    return failed.length === 0;
  }
  async #enable(m) {
    if (m.state === 'enabled') return;
    if (m.cleanup.length) throw new Error('cleanup required');
    m.state = 'starting';
    this.#activation.push(m);
    let open = true;
    try {
      await m.start(dispose => {
        if (!open || typeof dispose !== 'function') throw new Error('invalid disposer');
        m.cleanup.push(dispose);
      });
      open = false;
      m.state = 'enabled';
    } catch {
      open = false;
      m.state = await this.#clean(m) ? 'failed' : 'cleanup-failed';
      if (!m.cleanup.length) this.#activation = this.#activation.filter(x => x !== m);
    }
  }
  async #disable(m) {
    m.state = 'stopping';
    m.state = await this.#clean(m) ? 'disabled' : 'cleanup-failed';
    if (!m.cleanup.length) this.#activation = this.#activation.filter(x => x !== m);
  }
  #get(id) {
    const m = this.#modules.get(id);
    if (!m) throw new Error('unknown module');
    return m;
  }
  enable(id) { return this.#exclusive(async () => { await this.#enable(this.#get(id)); return this.status(); }); }
  disable(id) { return this.#exclusive(async () => { await this.#disable(this.#get(id)); return this.status(); }); }
  start(ids) {
    return this.#exclusive(async () => {
      if (!Array.isArray(ids) || new Set(ids).size !== ids.length) throw new Error('invalid selection');
      const selected = ids.map(id => this.#get(id));
      if (selected.some(m => m.state !== 'enabled' && m.cleanup.length)) throw new Error('cleanup required');
      for (const m of selected) await this.#enable(m);
      return this.status();
    });
  }
  stop() {
    return this.#exclusive(async () => {
      for (const m of this.#activation.slice().reverse()) await this.#disable(m);
      for (const m of this.#modules.values()) if (m.state === 'failed') m.state = 'disabled';
      return this.status();
    });
  }
}

// Pure preflight; supplied facts are adapter observations, not proof of native compatibility.
const allowed = ['itemRead','readerEvents','selectionPosition','navigate','noteCreate'];
function hostPreflight(version, observed) {
  const unavailable = reason => ({supported:false,adapter:null,reason,features:Object.fromEntries(allowed.map(k=>[k,false]))});
  if (typeof version !== 'string' || version.length > 32 || !/^(9|10)\.(0|[1-9]\d*)(\.(0|[1-9]\d*)){0,2}(?![\s\S])/.test(version)) return unavailable('unsupported-version');
  if (!observed || typeof observed !== 'object' || Array.isArray(observed) || Object.getPrototypeOf(observed)!==Object.prototype || Object.keys(observed).some(k=>!allowed.includes(k)) || Object.values(observed).some(v=>typeof v!=='boolean')) return unavailable('invalid-observation');
  const features=Object.fromEntries(allowed.map(k=>[k,Object.hasOwn(observed,k)&&observed[k]===true]));
  // Position/navigate require host read; note creation is never authorized here.
  if (!features.itemRead) {features.selectionPosition=false;features.navigate=false;features.noteCreate=false;}
  if (!features.readerEvents) features.selectionPosition=false;
  return {supported:true,adapter:version.startsWith('9.')?'zotero9':'zotero10',reason:'candidate-only',features};
}

// Pure candidate contract, not native host behavior or authorization.
function registryPlan(definitions, requested) {
 const exact=(o,keys)=>o!==null&&typeof o==="object"&&!Array.isArray(o)&&Object.getPrototypeOf(o)===Object.prototype&&Reflect.ownKeys(o).length===keys.length&&keys.every(k=>{const d=Object.getOwnPropertyDescriptor(o,k);return d?.enumerable===true&&Object.hasOwn(d,"value");});
 const id=v=>typeof v==="string"&&/^[a-z][a-z0-9-]{0,63}(?![\s\S])/.test(v);
 const ids=(a,max)=>Array.isArray(a)&&a.length<=max&&Array.from(a).every(id)&&new Set(a).size===a.length;
 if(!Array.isArray(definitions)||definitions.length>64||!ids(requested,64))throw Error("invalid catalog");
 const map=new Map(),contributions=new Set();
 for(const d of definitions){
  if(!exact(d,["id","version","requires","contributions"])||!id(d.id)||typeof d.version!=="string"||d.version.length>32||!/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?![\s\S])/.test(d.version)||!ids(d.requires,16)||!ids(d.contributions,32)||map.has(d.id))throw Error("invalid module");
  for(const c of d.contributions){if(contributions.has(c))throw Error("duplicate contribution");contributions.add(c);}
  map.set(d.id,{id:d.id,version:d.version,requires:[...d.requires],contributions:[...d.contributions]});
 }
 const active=new Set(),visited=new Set(),all=[];
 function visit(k){if(active.has(k))throw Error("dependency cycle");if(visited.has(k))return;const d=map.get(k);if(!d)throw Error("missing dependency");active.add(k);for(const dep of [...d.requires].sort())visit(dep);active.delete(k);visited.add(k);all.push(k);}
 for(const k of [...map.keys()].sort())visit(k);
 const selected=new Set(requested);
 for(const k of selected){const d=map.get(k);if(!d)throw Error("unknown selection");if(d.requires.some(dep=>!selected.has(dep)))throw Error("explicit dependency selection required");}
 const order=all.filter(k=>selected.has(k));
 return {state:"candidate-only",startOrder:order,stopOrder:[...order].reverse(),inactive:[...map.keys()].filter(k=>!selected.has(k)).sort(),executionAuthorized:false};
}

// Trusted callbacks only; not native bootstrap or authorization.
function createStandaloneCore(version, observed, catalog, callbacks, requested) {
 const local=["reader","export","history","templates","diagnostics"];
 const pre=hostPreflight(version,observed);
 const plan=registryPlan(catalog,requested);
 if(catalog.some(m=>!local.includes(m.id)))throw Error("external or unknown module in standalone core");
 if(!callbacks||Object.getPrototypeOf(callbacks)!==Object.prototype||Object.keys(callbacks).length!==catalog.length||catalog.some(m=>!Object.hasOwn(callbacks,m.id)||typeof callbacks[m.id]!=="function"))throw Error("invalid trusted callback map");
 const byId=new Map(catalog.map(m=>[m.id,{requires:[...m.requires]}]));
 const life=new Lifecycle(catalog.map(m=>({id:m.id,start:callbacks[m.id]})));
 let busy=false,phase="idle",reasons={};
 const status=()=>({phase,hostSupported:pre.supported,adapter:pre.adapter,modules:life.status().map(m=>({...m,reason:reasons[m.id]??null})),externalServicesStarted:false});
 async function exclusive(fn){if(busy)throw Error("core busy");busy=true;try{return await fn();}finally{busy=false;}}
 function available(id){if(id==="reader")return pre.features.itemRead&&pre.features.readerEvents;if(id==="export")return pre.features.itemRead;return true;}
 return {status,start:()=>exclusive(async()=>{
   if(phase!=="idle")throw Error("stop before restart");
   reasons={};
   if(!pre.supported){phase="unsupported";return status();}
   phase="starting";
   for(const id of plan.startOrder){
    if(!available(id)){reasons[id]="host-capability-missing";continue;}
    if(byId.get(id).requires.some(dep=>life.status().find(m=>m.id===dep)?.state!=="enabled")){reasons[id]="dependency-unavailable";continue;}
    await life.enable(id);
    const m=life.status().find(x=>x.id===id);
    if(m.state!=="enabled")reasons[id]="module-start-failed";
   }
   phase=Object.keys(reasons).length?"degraded":"running";
   return status();
 }),stop:()=>exclusive(async()=>{
   await life.stop();
   const remaining=life.status().some(m=>m.pendingCleanup>0);
   phase=remaining?"cleanup-required":"idle";if(!remaining)reasons={};
   return status();
 })};
}

// Pure settings contract. Trusted parsed data only; no storage, UI, auth or network.
const rules = {
  "general": {
    "language": [
      "enum",
      "auto",
      [
        "auto",
        "zh-CN",
        "en"
      ]
    ],
    "advanced": [
      "bool",
      false
    ],
    "showConnection": [
      "bool",
      true
    ]
  },
  "appearance": {
    "theme": [
      "enum",
      "host",
      [
        "host",
        "system",
        "light",
        "dark"
      ]
    ],
    "accent": [
      "enum",
      "host",
      [
        "host",
        "slate",
        "blue",
        "teal",
        "violet"
      ]
    ],
    "density": [
      "enum",
      "comfortable",
      [
        "compact",
        "comfortable"
      ]
    ],
    "fontPercent": [
      "int",
      100,
      85,
      150
    ],
    "panelWidth": [
      "int",
      360,
      260,
      720
    ],
    "opacityPercent": [
      "int",
      100,
      85,
      100
    ],
    "reducedMotion": [
      "bool",
      true
    ],
    "highContrast": [
      "bool",
      false
    ]
  },
  "reader": {
    "selectionMenu": [
      "bool",
      true
    ],
    "sidePanel": [
      "bool",
      true
    ],
    "sourceLinks": [
      "bool",
      true
    ],
    "annotationActions": [
      "bool",
      true
    ],
    "wordLookup": [
      "bool",
      false
    ],
    "toolbar": [
      "bool",
      true
    ]
  },
  "translation": {
    "selectionMode": [
      "enum",
      "manual",
      [
        "off",
        "manual",
        "automatic"
      ]
    ],
    "targetLanguage": [
      "enum",
      "zh-CN",
      [
        "zh-CN",
        "zh-TW",
        "en",
        "ja",
        "ko",
        "fr",
        "de",
        "es",
        "ru",
        "pt"
      ]
    ],
    "layout": [
      "enum",
      "bilingual",
      [
        "bilingual",
        "translation-only",
        "popup"
      ]
    ],
    "debounceMs": [
      "int",
      300,
      200,
      1500
    ],
    "selectionMaxBytes": [
      "int",
      16384,
      256,
      65536
    ],
    "titleMode": [
      "enum",
      "manual",
      [
        "off",
        "manual",
        "visible"
      ]
    ],
    "abstractMode": [
      "enum",
      "manual",
      [
        "off",
        "manual",
        "on-open"
      ]
    ],
    "pageEnabled": [
      "bool",
      true
    ],
    "fullTextEnabled": [
      "bool",
      true
    ],
    "captionEnabled": [
      "bool",
      true
    ],
    "annotationEnabled": [
      "bool",
      true
    ],
    "ocrEnabled": [
      "bool",
      false
    ],
    "batchEnabled": [
      "bool",
      true
    ],
    "glossaryRef": [
      "ref",
      "default"
    ],
    "providerRef": [
      "ref",
      "default"
    ],
    "modelRef": [
      "ref",
      "default"
    ],
    "preserveTerminology": [
      "bool",
      true
    ]
  },
  "explorer": {
    "mode": [
      "enum",
      "manual",
      [
        "off",
        "manual",
        "on-open"
      ]
    ],
    "sourceOpenAlex": [
      "bool",
      true
    ],
    "sourceCrossref": [
      "bool",
      true
    ],
    "sourcePubmed": [
      "bool",
      true
    ],
    "sourceOrcid": [
      "bool",
      true
    ],
    "sourceInstitution": [
      "bool",
      false
    ],
    "maxWorks": [
      "int",
      30,
      5,
      100
    ],
    "maxAuthors": [
      "int",
      10,
      1,
      30
    ],
    "freshnessDays": [
      "int",
      14,
      1,
      90
    ],
    "includeReferences": [
      "bool",
      true
    ],
    "includeCiting": [
      "bool",
      true
    ],
    "includeExperts": [
      "bool",
      true
    ],
    "includeTimeline": [
      "bool",
      true
    ]
  },
  "ai": {
    "providerRef": [
      "ref",
      "default"
    ],
    "modelRef": [
      "ref",
      "default"
    ],
    "stream": [
      "bool",
      true
    ],
    "maxContextKiB": [
      "int",
      64,
      4,
      1024
    ],
    "temperaturePercent": [
      "int",
      20,
      0,
      100
    ]
  },
  "performance": {
    "interactiveConcurrency": [
      "int",
      1,
      1,
      2
    ],
    "backgroundConcurrency": [
      "int",
      1,
      1,
      2
    ],
    "queueLimit": [
      "int",
      16,
      1,
      64
    ],
    "timeoutSeconds": [
      "int",
      60,
      5,
      300
    ],
    "backgroundMode": [
      "enum",
      "manual",
      [
        "paused",
        "manual",
        "idle"
      ]
    ],
    "cacheMiB": [
      "int",
      256,
      0,
      2048
    ],
    "cacheDays": [
      "int",
      30,
      1,
      365
    ],
    "diagnostics": [
      "bool",
      false
    ]
  },
  "storage": {
    "keepTaskHistory": [
      "bool",
      true
    ],
    "historyDays": [
      "int",
      365,
      7,
      3650
    ],
    "autoExportReports": [
      "bool",
      false
    ],
    "archiveMode": [
      "enum",
      "reference",
      [
        "reference",
        "explicit-copy"
      ]
    ]
  },
  "modules": {
    "reader": [
      "bool",
      true
    ],
    "translation": [
      "bool",
      true
    ],
    "explorer": [
      "bool",
      true
    ],
    "einstein": [
      "bool",
      false
    ],
    "workspace": [
      "bool",
      false
    ],
    "ai": [
      "bool",
      false
    ],
    "export": [
      "bool",
      true
    ],
    "history": [
      "bool",
      true
    ]
  },
  "privacy": {
    "previewContext": [
      "bool",
      true
    ],
    "redactDiagnostics": [
      "bool",
      true
    ],
    "warnSync": [
      "bool",
      true
    ]
  }
};
function ownRecord(v){return v!==null&&typeof v==="object"&&!Array.isArray(v)&&Object.getPrototypeOf(v)===Object.prototype&&Reflect.ownKeys(v).every(k=>typeof k==="string"&&Object.getOwnPropertyDescriptor(v,k)?.enumerable===true&&Object.hasOwn(Object.getOwnPropertyDescriptor(v,k),"value"));}
function valid(v,r){switch(r[0]){case "bool":return typeof v==="boolean";case "int":return Number.isSafeInteger(v)&&v>=r[2]&&v<=r[3];case "enum":return r[2].includes(v);case "ref":return typeof v==="string"&&/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/.test(v)&&!/\s/.test(v);default:return false;}}
function defaults(){return Object.fromEntries(Object.entries(rules).map(([s,fields])=>[s,Object.fromEntries(Object.entries(fields).map(([k,r])=>[k,r[1]]))]));}
function validate(snapshot){if(!ownRecord(snapshot)||Object.keys(snapshot).length!==Object.keys(rules).length)throw Error("invalid settings");const result=defaults();for(const [s,fields] of Object.entries(rules)){if(!Object.hasOwn(snapshot,s)||!ownRecord(snapshot[s])||Object.keys(snapshot[s]).length!==Object.keys(fields).length)throw Error("invalid section");for(const [k,r] of Object.entries(fields)){if(!Object.hasOwn(snapshot[s],k)||!valid(snapshot[s][k],r))throw Error("invalid preference");result[s][k]=snapshot[s][k];}}return result;}
function resetSection(snapshot,section){const copy=validate(snapshot);if(!Object.hasOwn(rules,section))throw Error("unknown section");copy[section]=defaults()[section];return copy;}
function exportSettings(snapshot){return {schema:2,kind:"portable-settings",settings:validate(snapshot)};}
function planImport(bundle){if(!ownRecord(bundle)||Object.keys(bundle).length!==3||!Object.hasOwn(bundle,"schema")||bundle.schema!==2||!Object.hasOwn(bundle,"kind")||bundle.kind!=="portable-settings"||!Object.hasOwn(bundle,"settings"))throw Error("unsupported bundle");const requested=validate(bundle.settings);const candidate=validate(requested);for(const k of ["einstein","workspace","ai"])candidate.modules[k]=false;candidate.translation.selectionMode=candidate.translation.selectionMode==="automatic"?"manual":candidate.translation.selectionMode;candidate.translation.titleMode=candidate.translation.titleMode==="visible"?"manual":candidate.translation.titleMode;candidate.translation.abstractMode=candidate.translation.abstractMode==="on-open"?"manual":candidate.translation.abstractMode;candidate.explorer.mode=candidate.explorer.mode==="on-open"?"manual":candidate.explorer.mode;candidate.performance.backgroundMode="paused";candidate.storage.autoExportReports=false;candidate.performance.diagnostics=false;for(const k of ["previewContext","redactDiagnostics","warnSync"])candidate.privacy[k]=true;return {state:"review-required",requested,candidate,requiresReauthorization:true};}
function effective(snapshot,policy){const s=validate(snapshot);if(!ownRecord(policy)||Object.keys(policy).length!==3||!["localInference","network","vision"].every(k=>Object.hasOwn(policy,k)&&typeof policy[k]==="boolean"))throw Error("invalid observed policy");return {selectionTranslation:s.modules.translation&&s.modules.ai&&policy.localInference?s.translation.selectionMode:"off",researchExplorer:s.modules.explorer&&policy.network?s.explorer.mode:"off",ocr:s.modules.translation&&s.modules.ai&&s.translation.ocrEnabled&&policy.localInference&&policy.vision};}

// Pure UI/connection candidate plan; trusted observations only. No actual grants or transfer.
function planEcosystemUI(prefs, observed) {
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
 const availability={translate:ready("mt")||ready("llm"),research:!prefs.connections.localOnly&&observed.networkGrant,notes:true,tasks:true,"send-workspace":ready("workspace")&&observed.workspaceWriteGrant,"ecosystem-status":true};
 const linkCandidates={project:prefs.links.project&&availability["send-workspace"],knowledge:prefs.links.knowledge&&availability["send-workspace"],report:prefs.links.report&&availability["send-workspace"],task:prefs.links.task&&ready("einstein")&&observed.einsteinTaskGrant,backup:prefs.links.backup&&ready("einstein")&&observed.einsteinBackupGrant,theme:prefs.links.theme&&ready("einstein")&&observed.themeCompatible,crossNavigation:prefs.links.crossNavigation&&ready("workspace")};
 const themeSource=d.themeSource==="ecosystem"&&!linkCandidates.theme?"host":d.themeSource;
 const translationMode=availability.translate?d.popupMode:"off";
 const decorate=items=>items.map(id=>({id,available:availability[id]}));
 return {schema:1,state:"candidate-only",connections:Object.fromEntries(services.map(k=>[k,{enabled:prefs.connections[k],status:observed[k],available:ready(k)}])),display:{themeSource,panelDock:d.panelDock,panelStartup:d.panelStartup,titleDisplay:d.titleDisplay,translationMode,toolbar:decorate(d.toolbar),contextMenu:decorate(d.contextMenu),tabs:[...d.tabs],recoveryEntryRequired:true},linkCandidates,networkDiscoveryCandidate:prefs.connections.autoDetectLocal,autoReconnectCandidate:prefs.connections.autoReconnect,writeAuthorized:false,transferAuthorized:false};
}

// Integration candidate: single owner for duplicate base settings; no authorization.
function extensionDefaults(){
 return {connections:{mt:true,autoDetectLocal:false,autoReconnect:false,localOnly:true},display:{themeSource:"host",panelDock:"right",panelStartup:"closed",titleDisplay:"secondary",toolbar:["translate","notes","ecosystem-status"],contextMenu:["translate","notes","send-workspace"],tabs:["translation","research","notes","tasks","connections"]},links:{project:false,knowledge:false,report:false,task:false,backup:false,theme:false,crossNavigation:false}};
}
function integratedSettings(baseSettings,extension,observed){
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

// Single snapshot candidate; backend must provide actual atomic CAS.
function createCombinedSettingsStore(adapter){
 if(!adapter||typeof adapter.read!=="function"||typeof adapter.compareAndSet!=="function")throw Error("invalid adapter");
 const copy=v=>JSON.parse(JSON.stringify(v));
 const exact=(o,ks)=>o!==null&&typeof o==="object"&&!Array.isArray(o)&&Object.getPrototypeOf(o)===Object.prototype&&Reflect.ownKeys(o).length===ks.length&&ks.every(k=>{const d=Object.getOwnPropertyDescriptor(o,k);return d?.enumerable===true&&Object.hasOwn(d,"value");});
 const offline={services:{einstein:"offline",workspace:"offline",llm:"offline",mt:"offline",themeCompatible:false,networkGrant:false,workspaceWriteGrant:false,einsteinBackupGrant:false,einsteinTaskGrant:false},vision:false,network:false};
 function checked(s,minimum=0){
  if(!exact(s,["revision","base","extension"])||!Number.isSafeInteger(s.revision)||s.revision<minimum)throw Error("invalid snapshot");
  const base=validate(s.base);
  integratedSettings(base,s.extension,offline);
  return {revision:s.revision,base,extension:copy(s.extension)};
 }
 function decode(raw){
  if(raw===null)return {revision:0,base:defaults(),extension:extensionDefaults()};
  if(typeof raw!=="string"||raw.length>65536)throw Error("invalid stored settings");
  const p=JSON.parse(raw);
  if(!exact(p,["schema","snapshot"])||p.schema!==1)throw Error("unsupported stored settings");
  return checked(p.snapshot,1);
 }
 return {
  load(){return decode(adapter.read());},
  save(expected,draft){
   if(!Number.isSafeInteger(expected)||expected<0||expected>=Number.MAX_SAFE_INTEGER)throw Error("invalid revision");
   const s=checked(draft);
   if(s.revision!==expected)throw Error("draft revision mismatch");
   const raw=adapter.read(),current=decode(raw);
   if(current.revision!==expected)return {state:"conflict",revision:current.revision};
   s.revision=expected+1;const next=JSON.stringify({schema:1,snapshot:s});
   let result;try{result=adapter.compareAndSet(raw,next);}catch{return {state:"unknown-outcome"};}
   if(result===false)return {state:"conflict"};
   if(result!==true)return {state:"unknown-outcome"};
   try{if(adapter.read()!==next)return {state:"unknown-outcome"};}catch{return {state:"unknown-outcome"};}
   return {state:"saved",revision:s.revision};
  }
 };
}

// Connect a trusted mount adapter to the unified settings store. No native registration.
function attachSettingsController(root,store,mount){
 if(!root||typeof mount!=="function"||!store||typeof store.load!=="function"||typeof store.save!=="function")throw Error("invalid adapter");
 let panel=null,disposed=false,blocked=false,activeRevision=null,generation=0;
 function show(snapshot){
  const token=++generation;
  if(panel)panel.dispose();
  panel=null;blocked=false;activeRevision=snapshot.revision;
  panel=mount(root,snapshot,(expected,draft)=>{
   if(disposed||token!==generation||blocked||expected!==activeRevision)return {state:"conflict"};
   let result;
   try{result=store.save(expected,draft);}catch{blocked=true;return {state:"unknown-outcome"};}
   if(result?.state==="saved"&&result.revision===expected+1){activeRevision=result.revision;return result;}
   blocked=true;
   return result?.state==="conflict"?{state:"conflict"}:{state:"unknown-outcome"};
  },explicitDiscard=>{
   if(disposed||token!==generation)return {state:"stale"};
   if(explicitDiscard!==true)return {state:"review-required"};
   const snapshot=store.load();show(snapshot);
   return {state:"reloaded",revision:activeRevision};
  });
 }
 show(store.load());
 return {
  status(){return {disposed,blocked,activeRevision};},
  reload(explicitDiscard){
   if(disposed)throw Error("disposed");
   if(explicitDiscard!==true)return {state:"review-required"};
   const snapshot=store.load();show(snapshot);
   return {state:"reloaded",revision:activeRevision};
  },
  dispose(){if(disposed)return;disposed=true;blocked=true;panel?.dispose();panel=null;}
 };
}

// Standalone DOM candidate. Host supplies validated settings and synchronous save adapter.
function mountSettingsPanel(root, initial, save, reload) {
  if (!root || typeof root.replaceChildren !== 'function' || typeof save !== 'function') throw Error('invalid panel adapter');
  const stage = value => root.setAttribute('data-efz-panel-stage',value);
  stage('copy-settings');
  const copy = v => JSON.parse(JSON.stringify(v));
  let committed = copy(initial), draft = copy(initial), closed = false, blocked = false, confirmReload = false;
  stage('create-panel');
  const panel = root.ownerDocument.createElementNS('http://www.w3.org/1999/xhtml','section');
  panel.className = 'efz-settings';
  stage('parse-static-html');
  const markup = `<style>
.efz-settings{font:14px system-ui,sans-serif;color:CanvasText;background:Canvas;max-width:760px;padding:20px;box-sizing:border-box}
.efz-settings h2{margin:0 0 6px;font-size:20px}.efz-settings p{margin:0 0 16px;line-height:1.5}
.efz-settings fieldset{border:1px solid GrayText;border-radius:8px;padding:12px;margin:0 0 14px;min-width:0}
.efz-settings legend{font-weight:600;padding:0 6px}.efz-settings label{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:7px 0;flex-wrap:wrap}
.efz-settings select,.efz-settings input,.efz-settings button{font:inherit;max-width:100%}.efz-settings button{padding:6px 14px;border-radius:5px;cursor:pointer}
.efz-settings :focus-visible{outline:2px solid Highlight;outline-offset:3px}.efz-settings footer{display:flex;gap:10px;flex-wrap:wrap;align-items:center}.efz-settings output{display:block;min-height:1.5em;margin-top:12px}
@media(max-width:400px){.efz-settings{padding:10px}.efz-settings label{align-items:flex-start}}
</style><h2>Einstein for Zotero</h2><p>设置预览 · 独立运行，生态连接可选（连接与检索功能尚待原生接入）</p>
<form><fieldset><legend>外观与布局</legend>
<label>主题<select name="theme"><option value="host">跟随 Zotero</option><option value="system">跟随系统</option><option value="light">浅色</option><option value="dark">深色</option></select></label>
<label>侧栏位置<select name="dock"><option value="left">左侧</option><option value="right">右侧</option></select></label>
<label>字体大小 (%)<input name="font" type="number" min="85" max="150" step="1" required="required"/></label>
</fieldset><fieldset><legend>翻译与连接</legend>
<label>离线翻译器<input name="mt" type="checkbox"/></label><label>本地 LLM<input name="ai" type="checkbox"/></label>
<label>Einstein<input name="einstein" type="checkbox"/></label><label>WJ<input name="workspace" type="checkbox"/></label>
<label>仅本地模式<input name="local" type="checkbox"/></label>
<label>自动检测本地服务<input name="detect" type="checkbox"/></label>
<label>自动重连已授权服务<input name="reconnect" type="checkbox"/></label>
<label>启用翻译模块<input name="translationModule" type="checkbox"/></label>
<label>划线翻译<select name="selection"><option value="off">关闭</option><option value="manual">手动</option><option value="automatic">自动</option></select></label>
</fieldset><fieldset><legend>科研探索</legend><p>书目元数据检索不需要 LLM。网络请求仍需独立授权；仅本地模式下不会发起在线检索。</p>
<label>启用科研探索<input name="explorerModule" type="checkbox"/></label>
<label>检索模式<select name="explorerMode"><option value="off">关闭</option><option value="manual">手动</option><option value="on-open">打开时（待接入）</option></select></label>
<label>Crossref<input name="crossref" type="checkbox"/></label>
<label>OpenAlex（待接入）<input name="openalex" type="checkbox"/></label>
<label>PubMed（待接入）<input name="pubmed" type="checkbox"/></label>
<label>ORCID（待接入）<input name="orcid" type="checkbox"/></label>
</fieldset><footer><button type="submit">保存</button><button type="button" name="cancel">取消修改</button><button type="button" name="reload" hidden="hidden">重新加载</button></footer><output role="status" aria-live="polite"></output></form>`;
  // Parse only bundled constant markup as HTML, not a XUL/XML innerHTML fragment.
  const doc=root.ownerDocument;
  const parser=new doc.defaultView.DOMParser();
  const html=parser.parseFromString(markup,'text/html');
  for(const node of [...html.head.childNodes,...html.body.childNodes])panel.appendChild(doc.importNode(node,true));
  stage('resolve-controls');
  const form = panel.querySelector('form');
  if(!form||typeof form.elements?.namedItem!=='function')throw Error('missing HTML form');
  const out = form.querySelector('output');
  if(!out)throw Error('missing status control');
  const field = name => form.elements.namedItem(name);
  const bindings = {theme:['base','appearance','theme'],dock:['extension','display','panelDock'],font:['base','appearance','fontPercent'],mt:['extension','connections','mt'],ai:['base','modules','ai'],einstein:['base','modules','einstein'],workspace:['base','modules','workspace'],local:['extension','connections','localOnly'],selection:['base','translation','selectionMode'],detect:['extension','connections','autoDetectLocal'],reconnect:['extension','connections','autoReconnect'],translationModule:['base','modules','translation'],explorerModule:['base','modules','explorer'],explorerMode:['base','explorer','mode'],crossref:['base','explorer','sourceCrossref'],openalex:['base','explorer','sourceOpenAlex'],pubmed:['base','explorer','sourcePubmed'],orcid:['base','explorer','sourceOrcid']};
  const render = () => {for (const [name,path] of Object.entries(bindings)) {const el=field(name), value=path.reduce((v,k)=>v[k],draft);if(el.type==='checkbox')el.checked=value;else el.value=String(value);}};
  function changed(e) {
    const el=e.target, path=bindings[el.name];if(!path||closed)return;
    const parent=path.slice(0,-1).reduce((v,k)=>v[k],draft);
    parent[path.at(-1)]=el.type==='checkbox'?el.checked:el.type==='number'?el.valueAsNumber:el.value;
    confirmReload=false;
    out.textContent=blocked?'保存已暂停；草稿仍保留，请重新加载后确认。':'有未保存的修改';
  }
  function submit(e) {
    e.preventDefault();if(closed||blocked||!form.reportValidity())return;
    try {
      const result=save(committed.revision,copy(draft));
      if(result?.state==='saved'&&Number.isSafeInteger(result.revision)&&result.revision===committed.revision+1){draft.revision=result.revision;committed=copy(draft);out.textContent='已保存';}
      else pauseSave(result?.state==='conflict'?'配置已变化；保留草稿，请重新加载后确认。':'保存结果未确认；草稿已保留。');
    }catch{pauseSave('保存失败；草稿已保留。');}
  }
  function pauseSave(message){blocked=true;confirmReload=false;form.querySelector('[type=submit]').disabled=true;field('cancel').disabled=true;field('reload').hidden=typeof reload!=='function';out.textContent=message;}
  function requestReload(){if(closed||!blocked||typeof reload!=='function')return;if(!confirmReload){confirmReload=true;out.textContent='再次点击重新加载将丢弃当前草稿，载入已保存设置。';return;}try{const r=reload(true);if(r?.state!=='reloaded'){confirmReload=false;out.textContent='无法重新加载；草稿已保留。';}}catch{confirmReload=false;out.textContent='无法重新加载；草稿已保留。';}}
  function cancel(){if(closed||blocked)return;draft=copy(committed);render();out.textContent='已取消修改';}
  form.addEventListener('input',changed);form.addEventListener('submit',submit);field('cancel').addEventListener('click',cancel);field('reload').addEventListener('click',requestReload);
  stage('render-controls');
  render();
  stage('insert-panel');
  root.replaceChildren(panel);
  stage('ready');
  return {dispose(){if(closed)return;closed=true;form.removeEventListener('input',changed);form.removeEventListener('submit',submit);field('cancel').removeEventListener('click',cancel);field('reload').removeEventListener('click',requestReload);panel.remove();}};
}

// Host adapter candidate for a single parent-process writer; no actual host execution here.
function createProfilePreferenceAdapter(prefs){
 const key="extensions.einstein-for-zotero.dev.settings.snapshot";
 if(!prefs||!["prefHasUserValue","getPrefType","getStringPref","setStringPref","prefIsLocked"].every(k=>typeof prefs[k]==="function"))throw Error("unsupported preference backend");
 // nsIPrefBranch constants: PREF_INVALID=0, PREF_STRING=32.
 const read=()=>{
  const type=prefs.getPrefType(key),user=prefs.prefHasUserValue(key);
  if(user===false&&type===0)return null;
  if(user!==true||type!==32)throw Error("unexpected preference type or default");
  const raw=prefs.getStringPref(key);
  if(typeof raw!=="string"||raw.length>65536)throw Error("invalid preference value");
  return raw;
 };
 return Object.freeze({
  read,
  compareAndSet(expected,next){
   if((expected!==null&&(typeof expected!=="string"||expected.length>65536))||typeof next!=="string"||next.length>65536||!next.length)throw Error("invalid preference write");
   if(prefs.prefIsLocked(key)!==false)throw Error("preference locked");
   if(read()!==expected)return false;
   // No await. Requires single parent process, one shared coordinator and no reentrant writers.
   prefs.setStringPref(key,next);
   // Acknowledgement is in-process only, not a durable disk flush.
   if(read()!==next)throw Error("preference changed during save");
   return true;
  }
 });
}

// Experimental native pane registration; actual Zotero compatibility unverified.
function nativeSettingsEntry(host,prefs,makeStore,attach,mount){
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

// Candidate uses documented Reader event; local explicit preview only, no translation or library writes.
function createReaderPreview(host,allowed,locale="en"){
 const id="einstein-for-zotero@local.invalid",type="renderTextSelectionPopup";
 const labels=locale==="zh-CN"?["Einstein · 选区预览","隐藏预览"]:["Einstein · Selection preview","Hide preview"];
 if(typeof allowed!=="function")throw Error("invalid settings gate");
 let active=null,phase="idle",readerAPI=null,handler=null;
 const panels=new Map();
 const status=()=>({phase,registered:handler!==null,visibleCandidates:panels.size,transferAuthorized:false});
 const enabled=()=>{try{return allowed()===true;}catch{return false;}};
 function bounded(text){
  if(typeof text!=="string"||text.length<1||text.length>4096||/[\uD800-\uDFFF]/u.test(text)||!text.trim())return false;
  let bytes=0;for(const ch of text){const c=ch.codePointAt(0);bytes+=c<=127?1:c<=2047?2:c<=65535?3:4;if(bytes>4096)return false;}return true;
 }
 function remove(reader){
  const p=panels.get(reader);if(!p)return true;
  // Invalidate even if DOM removal fails; retain only for cleanup retry.
  p.valid=false;p.text=null;
  try{p.preview.textContent='';p.preview.hidden=true;p.button.removeEventListener("click",p.click);p.root.remove();panels.delete(reader);return true;}catch{return false;}
 }
 function onRender(event,token){
  try{
   if(active!==token||phase!=="running"||!event||!event.reader||event.reader.type!=="pdf")return;
   const {reader,doc,append}=event;
   if(!remove(reader)||!enabled()||typeof append!=="function"||!doc||typeof doc.createElement!=="function")return;
   for(const [r,p] of panels)if(!p.root.isConnected)remove(r);
   const text=event.params?.annotation?.text;
   if(!bounded(text)||panels.size>=8)return;
   const root=doc.createElement("div"),button=doc.createElement("button"),preview=doc.createElement("div");
   root.className="efz-selection-preview";button.type="button";button.textContent=labels[0];
   button.setAttribute("aria-expanded","false");
   preview.hidden=true;preview.style.whiteSpace="pre-wrap";preview.style.overflowWrap="anywhere";preview.style.maxHeight="160px";preview.style.overflow="auto";
   root.append(button,preview);
   const p={root,button,preview,text,valid:true,click:null};
   p.click=e=>{try{
    if(!p.valid||active!==token||phase!=="running"||e?.isTrusted!==true||!root.isConnected)return;
    if(!enabled()){remove(reader);return;}
    const show=preview.hidden;preview.textContent=show?p.text:"";preview.hidden=!show;
    button.textContent=labels[show?1:0];button.setAttribute("aria-expanded",String(show));
   }catch{remove(reader);}};
   panels.set(reader,p);
   try{button.addEventListener("click",p.click);append(root);}catch{remove(reader);}
  }catch{/* A broken host event must not break other reader plugins. */}
 }
 return Object.freeze({
  start(){
   if(phase!=="idle")return status();
   if(!host||typeof host.version!=="string"||!/^(9|10)\.0(\.\d+)?(?![\s\S])/.test(host.version)||typeof host.Reader?.registerEventListener!=="function"||typeof host.Reader?.unregisterEventListener!=="function"){phase="unsupported";return status();}
   readerAPI=host.Reader;const token={};handler=e=>onRender(e,token);active=token;phase="running";
   try{readerAPI.registerEventListener(type,handler,id);}catch{active=null;phase="cleanup-required";}
   return status();
  },
  stop(){
   active=null;let failed=false;
   for(const r of [...panels.keys()])if(!remove(r))failed=true;
   if(handler)try{readerAPI.unregisterEventListener(type,handler);handler=null;readerAPI=null;}catch{failed=true;}
   phase=failed?"cleanup-required":"idle";return status();
  },status
 });
}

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
