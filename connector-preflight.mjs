// Proposed local add-on connector contract, NOT a replacement for Einstein v1 wire fixture.
const kinds=['einstein','workspace','model'];
const ops=['exchange.preview','exchange.submit','models.infer','workspace.associate','workspace.report','models.vision'];
const exact=(o,keys)=>o!==null&&typeof o==='object'&&!Array.isArray(o)&&Object.getPrototypeOf(o)===Object.prototype&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
export function connectorPreflight(kind, descriptor) {
  const fail=reason=>({state:reason,candidates:[],authorized:[]});
  if(!kinds.includes(kind))return fail('unsupported');
  if(descriptor===null)return fail('offline');
  if(!exact(descriptor,['schema','kind','health','operations'])||descriptor.schema!==1||descriptor.kind!==kind||!['ready','degraded','offline'].includes(descriptor.health)||!Array.isArray(descriptor.operations)||descriptor.operations.length>ops.length||Array.from(descriptor.operations).some(k=>!ops.includes(k))||new Set(descriptor.operations).size!==descriptor.operations.length)return fail('incompatible');
  if(descriptor.health!=='ready')return fail(descriptor.health);
  const allowed=kind==='einstein'?ops.filter(k=>!k.startsWith('workspace.')):kind==='workspace'?ops.filter(k=>!k.startsWith('models.')):ops.filter(k=>k.startsWith('models.'));
  if(descriptor.operations.some(k=>!allowed.includes(k)))return fail('incompatible');
  return {state:'candidate-only',candidates:descriptor.operations.slice().sort(),authorized:[]};
}
