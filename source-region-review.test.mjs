import {prepareRegionReview} from './source-region-review.mjs';
function checks(make){
 const s=()=>({schema:1,sourceId:"synthetic-source",libraryId:"synthetic-library",itemKey:"ABCD1234",attachmentKey:"EFGH5678",annotationKey:null,sha256:"a".repeat(64),revision:{kind:"z10-local",instance:"synthetic-instance",value:2},pageIndex:0,pageLabel:"iv"});
 const g=()=>({schema:1,pageIndex:0,coordinateSystem:"pdf-user-space-unrotated",cropBox:[10,20,110,220],rotation:90,rects:[[20,40,40,70]]});
 const eq=(a,b)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw Error("mismatch "+JSON.stringify([a,b]));};const rejects=f=>{let ok=false;try{f()}catch{ok=true}if(!ok)throw Error("expected rejection");};let n=0;
 let out=make(s(),s(),g(),true);eq(out.state,"local-review-only");eq(out.preview.legacyPhysicalPage,1);eq(out.preview.display,{width:200,height:100,rects:[[20,10,50,30]]});eq(out.writeAuthorized,false);eq(out.transferAuthorized,false);n++;
 let a=s(),b=s();b.sha256="b".repeat(64);eq(make(a,b,g(),true),{state:"file-changed",preview:null,writeAuthorized:false,transferAuthorized:false});n++;
 b=s();b.revision.instance="other";eq(make(a,b,g(),true).state,"rebind-required");n++;
 b=s();b.revision.value=1;eq(make(a,b,g(),true).state,"revision-changed");n++;
 b=s();b.pageIndex=1;eq(make(a,b,g(),true).state,"location-changed");n++;
 eq(make(a,a,{...g(),pageIndex:1},true).state,"region-page-mismatch");n++;
 a=s();a.pageIndex=99999;eq(make(a,a,{...g(),pageIndex:99999},true).preview.legacyPhysicalPage,100000);n++;
 rejects(()=>make(s(),s(),g(),false));rejects(()=>make(s(),s(),{...g(),rects:[[1,1,2,2]]},true));n++;
 a=s();const p=g();out=make(a,a,p,true);out.preview.region.rects[0][0]=999;out.preview.source.revision.value=999;eq(a.revision.value,2);eq(p.rects[0][0],20);n++;
 return n;
}
console.log('Passed '+checks(prepareRegionReview)+' integration checks');
