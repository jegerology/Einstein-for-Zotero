// Explicit archive enrollment wrapper for a newly created local job.
// An unresolved dispatch intent blocks restart/retry; this does not implement crash resume.
export function createArchivedTranslationSession(job,archive,confirmed){
 if(confirmed!==true||!job||typeof job.snapshot!=='function'||typeof job.step!=='function'||!archive||typeof archive.inspect!=='function'||typeof archive.append!=='function')throw Error('invalid archive enrollment');
 if(archive.inspect().revision!==0||job.status().phase!=='ready'||job.status().busy)throw Error('existing task requires review, not automatic resume');
 let revision=0,blocked=false,busy=false;
 function checkpoint(kind){
  if(blocked)return false;
  let result;
  try{result=archive.append(revision,kind,job.snapshot(),true);}catch{blocked=true;return false;}
  if(result?.state!=='saved'||result.revision!==revision+1){blocked=true;return false;}
  revision=result.revision;return true;
 }
 if(!checkpoint('checkpoint'))throw Error('initial archive failed; no dispatch');
 const terminal=()=>['completed','failed','cancelled','unknown-outcome'].includes(job.status().phase);
 const status=()=>({job:job.status(),archiveRevision:revision,archiveBlocked:blocked,sessionBusy:busy,autoResume:false});
 function change(method,...args){
  if(blocked||terminal())return status();
  // A pending dispatch already has a persisted intent. Persist its outcome after it settles.
  job[method](...args);
  if(!busy)checkpoint('checkpoint');
  return status();
 }
 return Object.freeze({
  status,
  snapshot:()=>job.snapshot(),
  pause:()=>change('pause'),
  resume:explicit=>change('resume',explicit),
  reviewHeld:explicit=>change('reviewHeld',explicit),
  cancel:()=>change('cancel'),
  async step(){
   if(blocked||busy||terminal()||!['ready','running'].includes(job.status().phase))return status();
   if(!checkpoint('dispatch-intent'))return status();
   busy=true;
   try{await job.step();}catch{blocked=true;}
   finally{busy=false;}
   if(!blocked)checkpoint('checkpoint');
   return status();
  }
 });
}
