// Pure candidate contract, not native host behavior or authorization.
export function regionSnapshot(input) {
  const exact=(o,keys)=>o!==null&&typeof o==="object"&&!Array.isArray(o)&&Object.getPrototypeOf(o)===Object.prototype&&Reflect.ownKeys(o).length===keys.length&&keys.every(k=>{const d=Object.getOwnPropertyDescriptor(o,k);return d?.enumerable===true&&Object.hasOwn(d,"value");});
  const tuple=v=>Array.isArray(v)&&v.length===4&&Array.from(v).every(x=>typeof x==="number"&&Number.isFinite(x)&&Math.abs(x)<=1e6);
  const box=v=>tuple(v)&&v[0]<v[2]&&v[1]<v[3];
  if(!exact(input,["schema","pageIndex","coordinateSystem","cropBox","rotation","rects"])||input.schema!==1||input.coordinateSystem!=="pdf-user-space-unrotated"||!Number.isSafeInteger(input.pageIndex)||input.pageIndex<0||input.pageIndex>99999||!box(input.cropBox)||![0,90,180,270].includes(input.rotation)||!Array.isArray(input.rects)||input.rects.length<1||input.rects.length>128)throw Error("invalid region");
  const [x0,y0,x1,y1]=input.cropBox;
  const rects=Array.from(input.rects,r=>{if(!box(r)||r[0]<x0||r[1]<y0||r[2]>x1||r[3]>y1)throw Error("invalid rectangle");return [...r];});
  return {schema:1,pageIndex:input.pageIndex,coordinateSystem:input.coordinateSystem,cropBox:[...input.cropBox],rotation:input.rotation,rects};
}
export function displayRects(input) {
  const s=regionSnapshot(input),[x0,y0,x1,y1]=s.cropBox,w=x1-x0,h=y1-y0;
  const transform=(x,y)=>{const u=x-x0,v=y-y0;switch(s.rotation){case 0:return [u,h-v];case 90:return [v,u];case 180:return [w-u,v];case 270:return [h-v,w-u];}};
  return {width:s.rotation%180?h:w,height:s.rotation%180?w:h,rects:s.rects.map(([a,b,c,d])=>{const points=[transform(a,b),transform(a,d),transform(c,b),transform(c,d)];return [Math.min(...points.map(p=>p[0])),Math.min(...points.map(p=>p[1])),Math.max(...points.map(p=>p[0])),Math.max(...points.map(p=>p[1]))];})};
}
