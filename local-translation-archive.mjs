// Node-only reference. Caller owns and explicitly selects a private archive root.
// Append-only snapshots; no automatic deletion, overwrite or replay of execution.
import fs from 'node:fs';
import path from 'node:path';
import {TextDecoder} from 'node:util';
import {createHash,randomBytes} from 'node:crypto';
import {replayTaskJournal} from './task-journal.mjs';
const token=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,80}(?![\s\S])/.test(v);
const lang=v=>typeof v==='string'&&/^[a-z]{2,3}(-[A-Za-z]{2,4})?(?![\s\S])/.test(v);
const hex=v=>typeof v==='string'&&/^[a-f0-9]{64}(?![\s\S])/.test(v);
const integer=v=>Number.isSafeInteger(v)&&v>=0;
const exact=(o,ks)=>o!==null&&typeof o==='object'&&Object.getPrototypeOf(o)===Object.prototype&&Reflect.ownKeys(o).length===ks.length&&ks.every(k=>{const d=Object.getOwnPropertyDescriptor(o,k);return d?.enumerable===true&&Object.hasOwn(d,'value');});
const sha=s=>createHash('sha256').update(s).digest('hex');
const checkText=(s,max)=>typeof s==='string'&&s.length<=max&&!/[\uD800-\uDFFF]/u.test(s);
const phases=['ready','running','paused','review-required','completed','failed','cancelled','unknown-outcome'];
const states=['pending','preserved','translated','held-review','failed','cancelled','unknown-outcome'];
function validateSnapshot(s,taskId,scope){
 const keys=['phase','busy','completed','held','processed','total','preserved','provider','historyPersisted','sourceRevision','scope','source','target','rows','journal','writeAuthorized'];
 if(!exact(s,keys)||!phases.includes(s.phase)||typeof s.busy!=='boolean'||![s.completed,s.held,s.processed,s.total,s.preserved].every(integer)||s.historyPersisted!==false||s.writeAuthorized!==false||s.scope!==scope||!token(s.sourceRevision)||!lang(s.source)||!lang(s.target)||s.source===s.target||!exact(s.provider,['id','kind','revision','residency'])||!token(s.provider.id)||!token(s.provider.revision)||!['llm','mt'].includes(s.provider.kind)||s.provider.residency!=='local-verified'||!Array.isArray(s.rows)||s.rows.length>20480)throw Error('invalid snapshot');
 const j=replayTaskJournal(s.journal);
 if(j.tasks.length!==1||j.tasks[0].taskId!==taskId||j.tasks[0].operation!=='translate')throw Error('journal task mismatch');
 const terminal=['completed','failed','cancelled','unknown-outcome'];
 if(terminal.includes(s.phase)&&j.tasks[0].state!==s.phase)throw Error('journal phase mismatch');
 if(!terminal.includes(s.phase)&&!['queued','running','cancel-requested'].includes(j.tasks[0].state))throw Error('journal phase mismatch');
 let completed=0,held=0,preserved=0,sourceBytes=0,resultBytes=0;const offsets=new Map();let last=null;
 for(const row of s.rows){
  if(!exact(row,['blockId','pageIndex','kind','start','end','original','translation','state'])||!token(row.blockId)||!integer(row.pageIndex)||row.pageIndex>99999||!['title','heading','paragraph','caption','table','reference','equation'].includes(row.kind)||!integer(row.start)||!integer(row.end)||!checkText(row.original,1048576)||row.end-row.start!==row.original.length||!states.includes(row.state))throw Error('invalid row');
  if(offsets.has(row.blockId)){const prev=offsets.get(row.blockId);if(last!==row.blockId||prev.end!==row.start||prev.kind!==row.kind||prev.pageIndex!==row.pageIndex)throw Error('row sequence mismatch');}
  else if(row.start!==0)throw Error('row offset mismatch');
  offsets.set(row.blockId,row);last=row.blockId;
  sourceBytes+=Buffer.byteLength(row.original);
  if(['translated','held-review'].includes(row.state)){
   if(!checkText(row.translation,65536)||!row.translation.trim())throw Error('invalid translated row');
   resultBytes+=Buffer.byteLength(row.translation);if(row.state==='translated')completed++;else held++;
  }else if(row.translation!==null)throw Error('unexpected translation');
  if(row.state==='preserved')preserved++;
  if(sourceBytes>16777216||resultBytes>16777216)throw Error('text budget exceeded');
 }
 if(completed!==s.completed||held!==s.held||completed+held!==s.processed||preserved!==s.preserved||s.total!==s.rows.length-preserved||s.phase==='completed'&&(s.completed!==s.total||s.held!==0))throw Error('progress mismatch');
 return s;
}
// Existing task identity and source plan cannot be rebound by a checkpoint.
function validateSuccessor(previous,kind,snapshot){
 if(kind==='dispatch-intent'&&(snapshot.busy||!['ready','running'].includes(snapshot.phase)))throw Error('invalid dispatch intent');
 if(!previous)return;
 const old=previous.snapshot;
 if(['completed','failed','cancelled','unknown-outcome'].includes(old.phase)&&previous.kind==='checkpoint')throw Error('terminal archive is immutable');
 if(previous.kind==='dispatch-intent'&&kind==='dispatch-intent')throw Error('unreconciled dispatch intent');
 if(old.sourceRevision!==snapshot.sourceRevision||old.source!==snapshot.source||old.target!==snapshot.target||JSON.stringify(old.provider)!==JSON.stringify(snapshot.provider)||old.rows.length!==snapshot.rows.length||old.journal.length>snapshot.journal.length)throw Error('task identity mismatch');
 for(let i=0;i<old.journal.length;i++)if(JSON.stringify(old.journal[i])!==JSON.stringify(snapshot.journal[i]))throw Error('journal prefix changed');
 for(let i=0;i<old.rows.length;i++){
  const a=old.rows[i],b=snapshot.rows[i];
  for(const k of ['blockId','pageIndex','kind','start','end','original'])if(a[k]!==b[k])throw Error('source plan changed');
  if(a.state==='preserved'&&b.state!=='preserved'||a.state==='translated'&&(b.state!=='translated'||a.translation!==b.translation)||a.state==='held-review'&&(!['held-review','translated'].includes(b.state)||a.translation!==b.translation))throw Error('completed result changed');
 }
}
export function createLocalTranslationArchive({root,taskId,scope,explicit=false,maxBytes=268435456,maxRecords=4096}={}){
 if(explicit!==true||typeof root!=='string'||!path.isAbsolute(root)||!token(taskId)||!token(scope)||!integer(maxBytes)||maxBytes<1024||maxBytes>1073741824||!integer(maxRecords)||maxRecords<1||maxRecords>10000)throw Error('invalid archive enrollment');
 const real=fs.realpathSync(root);
 if(real!==path.resolve(root)||!fs.lstatSync(real).isDirectory())throw Error('unsafe archive root');
 // POSIX reference requires owner-only root; Windows ACL assurance is a caller gate.
 if(process.platform!=='win32'&&(fs.statSync(real).mode&0o077)!==0)throw Error('archive root must be private');
 const dir=path.join(real,taskId);
 try{fs.mkdirSync(dir,{mode:0o700});}catch(e){if(e.code!=='EEXIST')throw e;}
 const checkDir=()=>{const s=fs.lstatSync(dir);if(!s.isDirectory()||s.isSymbolicLink()||fs.realpathSync(dir)!==dir||process.platform!=='win32'&&(s.mode&0o077)!==0)throw Error('unsafe archive directory');};
 checkDir();
 const filename=revision=>String(revision).padStart(8,'0')+'.json';
 const readFile=file=>{const st=fs.lstatSync(file);if(!st.isFile()||st.isSymbolicLink()||st.size>67108864)throw Error('unsafe archive record');const fd=fs.openSync(file,fs.constants.O_RDONLY|(fs.constants.O_NOFOLLOW??0));try{const stat=fs.fstatSync(fd);if(stat.size!==st.size||stat.ino!==st.ino||stat.dev!==st.dev)throw Error('record changed');const buf=fs.readFileSync(fd);if(buf.length!==st.size)throw Error('record changed');return new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(buf);}finally{fs.closeSync(fd);}};
 function scan(){
  checkDir();const names=fs.readdirSync(dir).filter(n=>/^[0-9]{8}\.json$/.test(n)).sort();
  if(names.length>maxRecords)throw Error('record limit');
  let previous=null,revision=0,total=0,last=null;
  for(const name of names){
   if(name!==filename(++revision))throw Error('archive gap');
   const raw=readFile(path.join(dir,name));total+=Buffer.byteLength(raw);if(total>maxBytes)throw Error('archive capacity exceeded');
   const e=JSON.parse(raw);
   if(!exact(e,['schema','taskId','scope','revision','previous','kind','snapshot','digest'])||e.schema!==1||e.taskId!==taskId||e.scope!==scope||e.revision!==revision||e.previous!==previous||!['checkpoint','dispatch-intent'].includes(e.kind)||!hex(e.digest))throw Error('invalid archive record');
   const {digest,...payload}=e;if(sha(JSON.stringify(payload))!==digest||JSON.stringify(e)+'\n'!==raw)throw Error('archive integrity mismatch');
   validateSnapshot(e.snapshot,taskId,scope);
   validateSuccessor(last,e.kind,e.snapshot);
   previous=digest;last=e;
  }
  return {revision,previous,total,last};
 }
 function inspect(){
  const s=scan();const last=s.last;
  return {revision:s.revision,bytes:s.total,last:last?JSON.parse(JSON.stringify(last)):null,recovery:!last?'empty':last.kind==='dispatch-intent'||last.snapshot.busy||['running','unknown-outcome'].includes(last.snapshot.phase)?'reconcile-before-retry':['completed','failed','cancelled'].includes(last.snapshot.phase)?'historical':'review-before-start',autoResume:false};
 }
 return Object.freeze({
  inspect,
  append(expectedRevision,kind,snapshot,confirmed){
   if(confirmed!==true||!integer(expectedRevision)||!['checkpoint','dispatch-intent'].includes(kind))throw Error('explicit checkpoint required');
   validateSnapshot(snapshot,taskId,scope);
   const s=scan();if(s.revision!==expectedRevision)return {state:'conflict',revision:s.revision};
   if(s.revision>=maxRecords)return {state:'full',revision:s.revision};
   validateSuccessor(s.last,kind,snapshot);
   const payload={schema:1,taskId,scope,revision:s.revision+1,previous:s.previous,kind,snapshot};
   const record={...payload,digest:sha(JSON.stringify(payload))};const raw=JSON.stringify(record)+'\n';
   if(Buffer.byteLength(raw)>67108864||s.total+Buffer.byteLength(raw)>maxBytes)return {state:'full',revision:s.revision};
   const dest=path.join(dir,filename(record.revision));const temp=path.join(dir,'.pending-'+randomBytes(16).toString('hex'));
   let fd=null,owned=false,published=false;
   try{
    fd=fs.openSync(temp,'wx',0o600);owned=true;fs.writeFileSync(fd,raw,{encoding:'utf8'});fs.fsyncSync(fd);fs.closeSync(fd);fd=null;
    // Hard link publishes the complete file atomically without replacing an existing revision.
    fs.linkSync(temp,dest);published=true;
    if(process.platform!=='win32'){const d=fs.openSync(dir,'r');try{fs.fsyncSync(d);}finally{fs.closeSync(d);}}
    if(readFile(dest)!==raw)return {state:'unknown-outcome',revision:s.revision};
    return {state:'saved',revision:record.revision,digest:record.digest,directorySynced:process.platform!=='win32'};
   }catch(e){return {state:published?'unknown-outcome':e.code==='EEXIST'?'conflict':'failed',revision:s.revision};}
   finally{if(fd!==null)try{fs.closeSync(fd);}catch{}if(owned)try{fs.unlinkSync(temp);}catch{}}
  }
 });
}
export function bilingualText(snapshot,taskId,scope){
 validateSnapshot(snapshot,taskId,scope);
 const out=['Einstein for Zotero — bilingual review','Task: '+taskId,'Source revision: '+snapshot.sourceRevision,'Provider: '+snapshot.provider.id+' / '+snapshot.provider.revision,'State: '+snapshot.phase,''];
 for(const r of snapshot.rows){out.push('Page '+(r.pageIndex+1)+' (physical) | '+r.blockId+' | '+r.state,'Original:',r.original,'Translation:',r.state==='translated'?r.translation:r.state==='held-review'?'[Held for explicit review; not approved]':r.state==='preserved'?'[Original retained]':'[Not completed]','');}
 return out.join('\n');
}
