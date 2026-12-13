import {planTextBlocks} from './fulltext-block-plan.mjs';
function chunkChecks(fn){
 const eq=(a,b)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw Error("mismatch")};
 const throws=f=>{let yes=false;try{f()}catch{yes=true}if(!yes)throw Error("expected error")};
 const b=(text,kind="paragraph",id="p1")=>({id,pageIndex:0,kind,text});
 let n=0;let r=fn([b("Short scientific paragraph.")],64);eq(r.blocks[0].parts[0].text,"Short scientific paragraph.");eq(r.sendAuthorized,false);n++;
 const t=("Catalysis requires Mg2+. ").repeat(50);r=fn([b(t)],64);eq(r.blocks[0].parts.map(x=>x.text).join(""),t);if(r.blocks[0].parts.some(x=>x.text.length>64))throw Error("bound");n++;
 const cn="酶催化反应。".repeat(40);r=fn([b(cn)],64);eq(r.blocks[0].parts.map(x=>x.text).join(""),cn);if(r.blocks[0].parts.some(x=>x.text.length*3>64))throw Error("utf8 bound");n++;
 const emoji="😀".repeat(50);r=fn([b(emoji)],65);eq(r.blocks[0].parts.map(x=>x.text).join(""),emoji);eq(r.blocks[0].state,"review-boundary");if(r.blocks[0].parts.some(x=>/[\uD800-\uDFFF]/u.test(x.text)))throw Error("split surrogate");n++;
 r=fn([b("x = y + z","equation"),b("  \n","paragraph","p2")],64);eq(r.blocks.map(x=>x.state),["preserve","preserve"]);n++;
 r=fn([b(t)],64);let last=0;for(const p of r.blocks[0].parts){eq(p.start,last);eq(p.text,t.slice(p.start,p.end));last=p.end;}eq(last,t.length);n++;
 throws(()=>fn([b("x"),b("y")],64));throws(()=>fn([b("\ud800")],64));throws(()=>fn([b("x")],0));throws(()=>fn([{...b("x"),pageIndex:-1}],64));n++;
 r=fn([b("10.1234/example","reference"),b("Fig. 1. Example","caption","p2")],64);eq(r.blocks.map(x=>x.kind),["reference","caption"]);eq(r.blocks.map(x=>x.id),["p1","p2"]);n++;
 eq(fn([b("A😀中")],64).sourceBytes,8);n++;
 eq(fn([],64).blocks,[]);n++;
 return n;
}
console.log('Passed '+chunkChecks(planTextBlocks)+' checks');
