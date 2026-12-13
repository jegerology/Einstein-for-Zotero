// Pure preflight; supplied facts are adapter observations, not proof of native compatibility.
const allowed = ['itemRead','readerEvents','selectionPosition','navigate','noteCreate'];
export function hostPreflight(version, observed) {
  const unavailable = reason => ({supported:false,adapter:null,reason,features:Object.fromEntries(allowed.map(k=>[k,false]))});
  if (typeof version !== 'string' || version.length > 32 || !/^(9|10)\.(0|[1-9]\d*)(\.(0|[1-9]\d*)){0,2}(?![\s\S])/.test(version)) return unavailable('unsupported-version');
  if (!observed || typeof observed !== 'object' || Array.isArray(observed) || Object.getPrototypeOf(observed)!==Object.prototype || Object.keys(observed).some(k=>!allowed.includes(k)) || Object.values(observed).some(v=>typeof v!=='boolean')) return unavailable('invalid-observation');
  const features=Object.fromEntries(allowed.map(k=>[k,Object.hasOwn(observed,k)&&observed[k]===true]));
  // Position/navigate require host read; note creation is never authorized here.
  if (!features.itemRead) {features.selectionPosition=false;features.navigate=false;features.noteCreate=false;}
  if (!features.readerEvents) features.selectionPosition=false;
  return {supported:true,adapter:version.startsWith('9.')?'zotero9':'zotero10',reason:'candidate-only',features};
}
