import {createTranslationCache} from './translation-cache.mjs';
function cacheChecks(make){
 let n=0,t=0;const eq=(a,b)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw Error("mismatch "+JSON.stringify([a,b]));};const throws=f=>{let ok=false;try{f()}catch{ok=true}if(!ok)throw Error("expected error");};
 const k=(scope="workspace-a",modelRevision="v1")=>({scope,sourceDigest:"a".repeat(64),contextDigest:"b".repeat(64),provider:"local",modelRevision,glossaryRevision:"v1",target:"zh-CN",templateRevision:"v1"});
 const c=(opts={})=>make({now:()=>t,...opts});
 let a=c();eq(a.get(k()),null);eq(a.put(k(),"译文"),true);eq(a.get(k()),"译文");n++;
 eq(a.get(k("workspace-b")),null);eq(a.get(k("workspace-a","v2")),null);eq(a.get({...k(),glossaryRevision:"v2"}),null);eq(a.get({...k(),contextDigest:"c".repeat(64)}),null);n++;
 a=c({maxEntries:2});a.put(k("a"),"a");a.put(k("b"),"b");a.get(k("a"));a.put(k("c"),"c");eq(a.get(k("b")),null);eq(a.get(k("a")),"a");n++;
 a=c({maxBytes:0});eq(a.put(k(),"x"),false);eq(a.status().entries,0);n++;
 a=c({ttlMs:10});a.put(k(),"old");t=9;eq(a.get(k()),"old");t=10;eq(a.get(k()),null);n++;
 a=c();a.put(k("a"),"a");a.put(k("b"),"b");a.clearScope("a");eq(a.get(k("a")),null);eq(a.get(k("b")),"b");a.clear();eq(a.status().accountedBytes,0);n++;
 a=c();throws(()=>a.put({...k(),scope:"../x"},"x"));throws(()=>a.put(k(),"\ud800"));throws(()=>a.put(k(),""));throws(()=>a.put({...k(),secret:"x"},"x"));n++;
 a=c();a.put(k(),"a");const old=a.status().accountedBytes;a.put(k(),"中文");eq(a.status().entries,1);eq(a.status().accountedBytes,old+5);n++;
 a=c({maxBytes:1000});for(let i=0;i<10000;i++)a.put(k("scope-"+i),"测试");if(a.status().accountedBytes>1000||a.status().entries>128)throw Error("unbounded");n++;
 a=c();a.status();t=0;throws(()=>a.get(k()));throws(()=>c({maxEntries:0}));n++;
 return n;
}
console.log('Passed '+cacheChecks(createTranslationCache)+' checks');
