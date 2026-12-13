// Pure candidate plan for already extracted ordered text blocks. No PDF reads, network, storage or inference.
export function planTextBlocks(blocks, maxBytes=4096) {
  if (!Number.isSafeInteger(maxBytes)||maxBytes<64||maxBytes>16384||!Array.isArray(blocks)||blocks.length>4096) throw Error("invalid translation budget");
  let total=0, count=0;
  const seen=new Set(),out=[];
  const cost=cp=>cp<=0x7f?1:cp<=0x7ff?2:cp<=0xffff?3:4;
  for(const block of blocks){
    if(!block||Object.getPrototypeOf(block)!==Object.prototype||Reflect.ownKeys(block).length!==4||!["id","pageIndex","kind","text"].every(k=>Object.hasOwn(block,k))||typeof block.id!=="string"||!/^[A-Za-z0-9_-]{1,80}$/.test(block.id)||/\s/.test(block.id)||seen.has(block.id)||!Number.isSafeInteger(block.pageIndex)||block.pageIndex<0||block.pageIndex>99999||!["title","heading","paragraph","caption","table","reference","equation"].includes(block.kind)||typeof block.text!=="string"||block.text.length>1048576||/[\uD800-\uDFFF]/u.test(block.text))throw Error("invalid source block");
    seen.add(block.id);const t=block.text;
    let bytes=0;for(const ch of t)bytes+=cost(ch.codePointAt(0));total+=bytes;if(total>16777216)throw Error("document budget exceeded");
    if(!t.trim()||block.kind==="equation"){out.push({id:block.id,pageIndex:block.pageIndex,kind:block.kind,state:"preserve",parts:[{start:0,end:t.length,text:t}]});continue;}
    let start=0;const parts=[];
    while(start<t.length){
      let end=start,n=0,word=-1,sentence=-1;
      while(end<t.length){
        const cp=t.codePointAt(end),c=String.fromCodePoint(cp),b=cost(cp);if(n+b>maxBytes)break;
        n+=b;end+=c.length;
        if(/[.!?。！？；;\n]/u.test(c))sentence=end;
        if(/\s/u.test(c))word=end;
      }
      if(end<t.length){const preferred=sentence>start?sentence:word;if(preferred<=start){parts.push({start,end,text:t.slice(start,end),reviewBoundary:true});}else{end=preferred;parts.push({start,end,text:t.slice(start,end),reviewBoundary:false});}}
      else parts.push({start,end,text:t.slice(start,end),reviewBoundary:false});
      if(++count>16384)throw Error("chunk count exceeded");
      start=end;
    }
    out.push({id:block.id,pageIndex:block.pageIndex,kind:block.kind,state:parts.some(p=>p.reviewBoundary)?"review-boundary":"candidate",parts});
  }
  return {schema:1,sourceBytes:total,blocks:out,sendAuthorized:false};
}
