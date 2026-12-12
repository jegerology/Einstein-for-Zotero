// Portable preferences only; no host data, paths, credentials or restore execution.
const exact=(o,keys)=>o!==null&&typeof o==='object'&&!Array.isArray(o)&&Object.getPrototypeOf(o)===Object.prototype&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
const modules=['reader','export','history','templates','einstein','workspace','ai'];
function validate(s){
  if(!exact(s,['language','density','enabledModules'])||!['auto','zh-CN','en'].includes(s.language)||!['compact','comfortable'].includes(s.density)||!Array.isArray(s.enabledModules)||s.enabledModules.length>modules.length||Array.from(s.enabledModules).some(k=>!modules.includes(k))||new Set(s.enabledModules).size!==s.enabledModules.length)throw Error('invalid preferences');
  return {language:s.language,density:s.density,enabledModules:s.enabledModules.slice().sort()};
}
export function exportPreferences(s){return {schema:1,kind:'portable-preferences',preferences:validate(s)};}
export function planPreferencesRestore(bundle){
  if(!exact(bundle,['schema','kind','preferences'])||bundle.schema!==1||bundle.kind!=='portable-preferences')throw Error('unsupported bundle');
  const candidate=validate(bundle.preferences);
  // Imported connector preferences are suggestions only; require reauthorization.
  return {state:'review-required',candidate:{...candidate,enabledModules:candidate.enabledModules.filter(k=>!['einstein','workspace','ai'].includes(k))},optionalModulesRequested:candidate.enabledModules.filter(k=>['einstein','workspace','ai'].includes(k)),requiresReauthorization:true};
}
