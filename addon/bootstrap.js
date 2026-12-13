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
var einsteinEntry;
async function startup({id}) {
 if (!einsteinEntry) einsteinEntry=nativeCoreEntry(Zotero,s=>Services.prompt.alert(null,'Einstein for Zotero','Development diagnostics: '+s.phase+'; external services disabled.'));
 await einsteinEntry.start(id);
}
async function shutdown(){if(einsteinEntry)await einsteinEntry.stop();}
function install(){}
function uninstall(){}
