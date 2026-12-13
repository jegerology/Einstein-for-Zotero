// Candidate uses documented Reader event; local explicit preview only, no translation or library writes.
export function createReaderPreview(host,allowed,locale="en"){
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
