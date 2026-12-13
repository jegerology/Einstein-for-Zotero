// Pure candidate contract, not native host behavior or authorization.
export function registryPlan(definitions, requested) {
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
