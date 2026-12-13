import {createReaderPreview} from './native-reader-preview.mjs';
function readerChecks(make){
 let n=0;const eq=(a,b)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw Error("mismatch "+JSON.stringify([a,b]));};
 function fixture(){
  let handler=null,old=[],registered=0,unregistered=0,allow=true,fail=false,regFail=false;
  const host={version:"10.0.1",Reader:{registerEventListener(t,h,id){eq(t,"renderTextSelectionPopup");eq(id,"einstein-for-zotero@local.invalid");registered++;handler=h;old.push(h);if(regFail)throw Error("synthetic");},unregisterEventListener(t,h){eq(t,"renderTextSelectionPopup");eq(h,handler);unregistered++;if(fail)throw Error("synthetic");handler=null;}}};
  const makeNode=()=>({isConnected:false,children:[],textContent:"",style:{},attrs:{},hidden:false,listener:null,setAttribute(k,v){this.attrs[k]=v;},append(...a){this.children.push(...a);},addEventListener(t,h){this.listener=h;},removeEventListener(){this.listener=null;},remove(){this.isConnected=false;},click(trusted=true){this.listener?.({isTrusted:trusted});}});
  const doc={createElement:makeNode};
  const fire=(text="Synthetic selection",reader={type:"pdf"},h=handler,appendFailure=false)=>{let root;h?.({reader,doc,params:{annotation:{text}},append(node){if(appendFailure)throw Error("synthetic");root=node;node.isConnected=true;}});return root;};
  return {host,fire,old,allowed:()=>allow,allow:v=>allow=v,fail:v=>fail=v,regFail:v=>regFail=v,counts:()=>[registered,unregistered]};
 }
 let f=fixture(),e=make(f.host,f.allowed);eq(e.start().phase,"running");e.start();eq(f.counts(),[1,0]);n++;
 let r=f.fire("<img src=x>");eq(r.children[1].textContent,"");r.children[0].click(false);eq(r.children[1].hidden,true);r.children[0].click();eq(r.children[1].textContent,"<img src=x>");eq(r.children[0].attrs["aria-expanded"],"true");r.children[0].click();eq(r.children[1].textContent,"");n++;
 for(const t of [""," ","x".repeat(4097),"中".repeat(1366),"\ud800",null])eq(f.fire(t),undefined);eq(f.fire("text",{type:"epub"}),undefined);n++;
 const reader={type:"pdf"};r=f.fire("old",reader);const late=r.children[0].listener;const next=f.fire("new",reader);eq(r.isConnected,false);eq(r.children[1].textContent,"");late({isTrusted:true});eq(r.children[1].textContent,"");next.children[0].click();eq(next.children[1].textContent,"new");n++;
 f.allow(false);eq(f.fire("text"),undefined);next.children[0].click();eq(next.isConnected,false);f.allow(true);n++;
 const old=f.old[0];e.stop();eq(e.status().visibleCandidates,0);eq(f.counts(),[1,1]);e.start();eq(f.fire("stale",{type:"pdf"},old),undefined);n++;
 e.stop();f=fixture();e=make(f.host,f.allowed);e.start();for(let i=0;i<8;i++)eq(!!f.fire(),true);eq(f.fire(),undefined);eq(e.status().visibleCandidates,8);e.stop();n++;
 f=fixture();e=make(f.host,f.allowed);e.start();eq(f.fire("test",{type:"pdf"},undefined,true),undefined);eq(e.status().visibleCandidates,0);n++;
 f.fail(true);eq(e.stop().phase,"cleanup-required");eq(f.fire(),undefined);f.fail(false);eq(e.stop().phase,"idle");n++;
 f=fixture();f.regFail(true);e=make(f.host,f.allowed);eq(e.start().phase,"cleanup-required");eq(f.fire(),undefined);eq(e.stop().phase,"idle");n++;
 f=fixture();f.host.version="11.0";e=make(f.host,f.allowed);eq(e.start().phase,"unsupported");eq(f.counts(),[0,0]);n++;
 f=fixture();e=make(f.host,()=>{throw Error("corrupt settings");});e.start();eq(f.fire(),undefined);e.stop();n++;
 return n;
}
console.log('Passed '+readerChecks(createReaderPreview)+' reader checks');
