// Trusted selection UI adapter. No direct transport, grant creation or native registration.
export function createSelectionTranslationUI({authorize,createJob,locale="en"}){
 if(typeof authorize!=="function"||typeof createJob!=="function")throw Error("invalid translation adapter");
 const zh=locale==="zh-CN",labels=zh?{translate:"翻译选区",cancel:"取消显示",working:"翻译处理中…",busy:"已有翻译任务运行中",denied:"请先确认本地翻译服务与授权",review:"需要核对任务结果；不会自动重试",failed:"翻译未完成",done:"译文",cancelled:"已取消显示"}:{translate:"Translate selection",cancel:"Hide result",working:"Translating…",busy:"A translation is already running",denied:"Review local provider and permissions first",review:"Review required; no automatic retry",failed:"Translation not completed",done:"Translation",cancelled:"Result hidden"};
 let active=null,closed=false,reviewRequired=false;
 const views=new Set();
 const validText=s=>typeof s==="string"&&s.length>0&&s.length<=4096&&s.trim()&&!/[\uD800-\uDFFF]/u.test(s)&&Array.from(s).reduce((n,ch)=>{const c=ch.codePointAt(0);return n+(c<=127?1:c<=2047?2:c<=65535?3:4)},0)<=4096;
 function permitted(meta){try{return authorize(meta)===true;}catch{return false;}}
 function forget(v){v.valid=false;v.text=null;v.output.textContent="";if(active?.view===v){active.hidden=true;try{active.job.cancel();}catch{}}}
 function detach(v){
  forget(v);v.button.removeEventListener("click",v.click);v.cancel.removeEventListener("click",v.hide);v.root.remove();views.delete(v);
 }
 return Object.freeze({
  mount(doc,source){
   if(closed||!doc||typeof doc.createElement!=="function"||!source||typeof source.sourceRevision!=="string"||!/^[A-Za-z0-9_-]{1,80}(?![\s\S])/.test(source.sourceRevision)||!Number.isSafeInteger(source.pageIndex)||source.pageIndex<0||source.pageIndex>99999||!validText(source.text))throw Error("invalid selection");
   for(const v of [...views])if(!v.root.isConnected)detach(v);
   if(views.size>=8)throw Error("reader view limit");
   const meta=Object.freeze({sourceRevision:source.sourceRevision,pageIndex:source.pageIndex});
   const root=doc.createElement("div"),button=doc.createElement("button"),cancel=doc.createElement("button"),output=doc.createElement("div");
   button.type="button";button.textContent=labels.translate;cancel.type="button";cancel.textContent=labels.cancel;cancel.hidden=true;
   output.setAttribute("role","status");output.style.whiteSpace="pre-wrap";output.style.overflowWrap="anywhere";output.style.maxHeight="200px";output.style.overflow="auto";
   root.append(button,cancel,output);const v={root,button,cancel,output,text:source.text,valid:true,click:null,hide:null};
   v.hide=e=>{if(e?.isTrusted!==true||!v.valid||closed)return;forget(v);button.disabled=true;cancel.hidden=true;output.textContent=labels.cancelled;};
   v.click=async e=>{
    if(e?.isTrusted!==true||!v.valid||closed||!root.isConnected||button.disabled)return;
    if(reviewRequired){output.textContent=labels.review;return;}
    if(active){output.textContent=labels.busy;return;}
    if(!permitted(meta)){output.textContent=labels.denied;return;}
    // Reserve globally before invoking any trusted callback, including synchronous reentry.
    const task={view:v,hidden:false,job:null};active=task;button.disabled=true;cancel.hidden=false;output.textContent=labels.working;
    try{
     task.job=createJob({...meta,text:v.text});
     if(!task.job||typeof task.job.step!=="function"||typeof task.job.snapshot!=="function"||typeof task.job.cancel!=="function")throw Error("invalid job");
     if(task.hidden||closed||!v.valid||!permitted(meta)){task.job.cancel();return;}
     // The trusted job must hold the transport slot through terminal acknowledgement.
     // Limit UI entry to one pre-split selection, not a hidden full-document task.
     const before=task.job.snapshot();
     if(before.total!==1||before.processed!==0||before.phase!=="ready"||before.sourceRevision!==meta.sourceRevision||!Array.isArray(before.rows)||before.rows.length!==1||before.rows[0].original!==v.text||before.rows[0].pageIndex!==meta.pageIndex)throw Error("invalid selection job");
     await task.job.step();
     const s=task.job.snapshot();
     if(s.phase==="unknown-outcome"||s.busy||!['completed','failed','cancelled','review-required'].includes(s.phase))reviewRequired=true;
     if(task.hidden||closed||!v.valid||!root.isConnected||!permitted(meta))return;
     if(s.phase==="completed"&&s.completed===1&&Array.isArray(s.rows)&&s.rows.length===1&&s.rows[0].state==="translated"&&typeof s.rows[0].translation==="string"&&s.rows[0].translation.length<=65536&&!/[\uD800-\uDFFF]/u.test(s.rows[0].translation)){
      output.textContent=labels.done+"\n"+s.rows[0].translation;
     }else output.textContent=["unknown-outcome","review-required"].includes(s.phase)?labels.review:labels.failed;
    }catch{reviewRequired=true;if(!task.hidden&&!closed&&v.valid&&root.isConnected)output.textContent=labels.review;}
    finally{if(active===task)active=null;if(v.valid&&!closed){cancel.hidden=true;/* Never blind retry from the same view. */button.disabled=true;}}
   };
   views.add(v);button.addEventListener("click",v.click);cancel.addEventListener("click",v.hide);
   return Object.freeze({root,dispose(){if(views.has(v))detach(v);}});
  },
  close(){closed=true;for(const v of [...views])detach(v);},
  status(){return {closed,views:views.size,active:active!==null,reviewRequired,transferAuthorized:false};}
 });
}
