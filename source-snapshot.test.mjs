import {sourceSnapshot,compareSource} from './source-snapshot.mjs';
function checkSources(){
 let n=0;
 const eq=(a,b)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw Error("mismatch");};
 const throws=f=>{let caught=false;try{f()}catch{caught=true}if(!caught)throw Error("expected error");};
 const s=()=>({schema:1,sourceId:"synthetic-source",libraryId:"synthetic-library",itemKey:"ABCD1234",attachmentKey:"EFGH5678",annotationKey:null,sha256:"a".repeat(64),revision:{kind:"z10-local",instance:"synthetic-instance",value:2},pageIndex:0,pageLabel:"iv"});
 const c=(a,b,state)=>eq(compareSource(a,b),{state,writeAuthorized:false});
 eq(sourceSnapshot(s()),s());c(s(),s(),"snapshot-match");n++;
 for(const k of ["sourceId","libraryId","itemKey","attachmentKey","annotationKey"]){const b=s();b[k]="ZZZZ9999";c(s(),b,"different-object");}n++;
 let b=s();b.sha256="b".repeat(64);c(s(),b,"file-changed");n++;
 b=s();b.revision.instance="other-instance";c(s(),b,"rebind-required");n++;
 b=s();b.revision={kind:"z9-snapshot",instance:"synthetic-instance",value:"b".repeat(64)};c(s(),b,"rebind-required");c(b,b,"snapshot-match");n++;
 b=s();b.revision.value=1;c(s(),b,"revision-changed");n++;
 b=s();b.pageIndex=1;c(s(),b,"location-changed");n++;
 b=s();b.pageLabel="v";c(s(),b,"location-changed");n++;
 for(const v of [-1,1.5,100000,NaN])throws(()=>sourceSnapshot({...s(),pageIndex:v}));n++;
 for(const v of ["../path","ABCD1234\n","",null])throws(()=>sourceSnapshot({...s(),itemKey:v}));n++;
 throws(()=>sourceSnapshot({...s(),doi:"10.0000/synthetic"}));throws(()=>sourceSnapshot({...s(),sha256:"a".repeat(63)}));n++;
 b=s();let a=sourceSnapshot(b);a.revision.value=5;eq(b.revision.value,2);n++;
 return n;
}
console.log('Passed '+checkSources()+' checks');
