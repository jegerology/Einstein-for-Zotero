import {serviceAdvertisement} from './service-advertisement.mjs';
function adChecks(){
 const eq=(a,b)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw Error("mismatch")};const rejects=f=>{let ok=false;try{f()}catch{ok=true}if(!ok)throw Error("expected rejection")};
 const s=()=>({schema:1,kind:"workspace",serviceId:"wj-local",instanceId:"instance-a",identityFingerprint:"a".repeat(64),port:19322,protocol:1,operations:["workspace.report","exchange.preview"]});
 let n=0,x=serviceAdvertisement(s());eq(x.endpoint,"http://127.0.0.1:19322");eq(x.operations,["exchange.preview","workspace.report"]);eq(x.connectAuthorized,false);eq(x.transferAuthorized,false);n++;
 for(const k of ["einstein","model","mt"]){const a=s();a.kind=k;a.operations=k==="einstein"?["theme.read"]:k==="model"?["models.infer"]:["translation.text"];eq(serviceAdvertisement(a).kind,k);}n++;
 for(const port of [0,80,65536,1.5,"19322"])rejects(()=>serviceAdvertisement({...s(),port}));n++;
 rejects(()=>serviceAdvertisement({...s(),endpoint:"https://example.invalid"}));rejects(()=>serviceAdvertisement({...s(),token:"synthetic"}));n++;
 rejects(()=>serviceAdvertisement({...s(),identityFingerprint:"invalid"}));rejects(()=>serviceAdvertisement({...s(),instanceId:"x\n"}));n++;
 rejects(()=>serviceAdvertisement({...s(),operations:["models.infer"]}));rejects(()=>serviceAdvertisement({...s(),operations:["workspace.report","workspace.report"]}));rejects(()=>serviceAdvertisement({...s(),operations:Array(1)}));n++;
 rejects(()=>serviceAdvertisement({...s(),schema:2}));rejects(()=>serviceAdvertisement({...s(),protocol:2}));rejects(()=>serviceAdvertisement({...s(),kind:"constructor"}));n++;
 const a=s();x=serviceAdvertisement(a);x.operations.push("synthetic");eq(a.operations,["workspace.report","exchange.preview"]);eq(x.identityVerified,false);n++;
 return n;
}
console.log('Passed '+adChecks()+' checks');
