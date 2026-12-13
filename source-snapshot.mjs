// Pure comparison of already-observed snapshots; no host access, file hashing, grants or writes.
export function sourceSnapshot(s){
 const fields=["schema","sourceId","libraryId","itemKey","attachmentKey","annotationKey","sha256","revision","pageIndex","pageLabel"];
 const plain=(v,keys)=>v!==null&&typeof v==="object"&&!Array.isArray(v)&&Object.getPrototypeOf(v)===Object.prototype&&Reflect.ownKeys(v).length===keys.length&&keys.every(k=>{const d=Object.getOwnPropertyDescriptor(v,k);return d?.enumerable===true&&Object.hasOwn(d,"value");});
 const id=v=>typeof v==="string"&&/^[A-Za-z0-9_-]{1,80}(?![\s\S])/.test(v);
 const key=v=>typeof v==="string"&&/^[A-Z0-9]{8}(?![\s\S])/.test(v);
 const text=v=>typeof v==="string"&&v.length<=128&&!/[\u0000-\u001f\u007f\uD800-\uDFFF]/u.test(v);
 if(!plain(s,fields)||s.schema!==1||!id(s.sourceId)||!id(s.libraryId)||!key(s.itemKey)||!key(s.attachmentKey)||(s.annotationKey!==null&&!key(s.annotationKey))||typeof s.sha256!=="string"||!/^[0-9a-f]{64}(?![\s\S])/.test(s.sha256)||!Number.isSafeInteger(s.pageIndex)||s.pageIndex<0||s.pageIndex>99999||!text(s.pageLabel))throw Error("invalid source");
 const r=s.revision;
 if(!plain(r,["kind","instance","value"])||!["z9-snapshot","z10-local"].includes(r.kind)||!id(r.instance))throw Error("invalid revision");
 if(r.kind==="z9-snapshot"?(typeof r.value!=="string"||!/^[0-9a-f]{64}(?![\s\S])/.test(r.value)):(!Number.isSafeInteger(r.value)||r.value<0))throw Error("invalid revision");
 return {schema:1,sourceId:s.sourceId,libraryId:s.libraryId,itemKey:s.itemKey,attachmentKey:s.attachmentKey,annotationKey:s.annotationKey,sha256:s.sha256,revision:{kind:r.kind,instance:r.instance,value:r.value},pageIndex:s.pageIndex,pageLabel:s.pageLabel};
}
export function compareSource(previous,current){
 const a=sourceSnapshot(previous),b=sourceSnapshot(current);
 const result=reason=>({state:reason,writeAuthorized:false});
 if(["sourceId","libraryId","itemKey","attachmentKey","annotationKey"].some(k=>a[k]!==b[k]))return result("different-object");
 if(a.revision.kind!==b.revision.kind||a.revision.instance!==b.revision.instance)return result("rebind-required");
 if(a.sha256!==b.sha256)return result("file-changed");
 if(a.revision.value!==b.revision.value)return result("revision-changed");
 if(a.pageIndex!==b.pageIndex||a.pageLabel!==b.pageLabel)return result("location-changed");
 return result("snapshot-match");
}
