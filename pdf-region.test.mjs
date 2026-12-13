import {regionSnapshot,displayRects} from './pdf-region.mjs';
function regionChecks(){
 let n=0;const eq=(a,b)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw Error("mismatch "+JSON.stringify([a,b]));};const throws=f=>{let c=false;try{f()}catch{c=true}if(!c)throw Error("expected rejection");};
 const s=()=>({schema:1,pageIndex:0,coordinateSystem:"pdf-user-space-unrotated",cropBox:[10,20,110,220],rotation:0,rects:[[20,40,40,70]]});
 eq(regionSnapshot(s()),s());n++;
 eq(displayRects(s()),{width:100,height:200,rects:[[10,150,30,180]]});n++;
 eq(displayRects({...s(),rotation:90}),{width:200,height:100,rects:[[20,10,50,30]]});n++;
 eq(displayRects({...s(),rotation:180}),{width:100,height:200,rects:[[70,20,90,50]]});n++;
 eq(displayRects({...s(),rotation:270}),{width:200,height:100,rects:[[150,70,180,90]]});n++;
 eq(displayRects({...s(),cropBox:[-100,-200,100,100],rects:[[-100,-200,100,100]]}),{width:200,height:300,rects:[[0,0,200,300]]});n++;
 for(const r of [[],Array(1),[[1,1,2,2]],[[20,40,20,70]],[[20,40,Infinity,70]],Array.from({length:129},()=>[20,40,40,70])])throws(()=>regionSnapshot({...s(),rects:r}));n++;
 for(const pageIndex of [-1,1.1,100000])throws(()=>regionSnapshot({...s(),pageIndex}));throws(()=>regionSnapshot({...s(),rotation:45}));throws(()=>regionSnapshot({...s(),coordinateSystem:"screen"}));n++;
 const a=s();const b=regionSnapshot(a);b.rects[0][0]=99;eq(a.rects[0][0],20);n++;
 return n;
}
console.log('Passed '+regionChecks()+' checks');
