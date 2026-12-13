import {createServiceCoordinator} from './service-coordinator.mjs';
function coordinatorChecks(make){
 const eq=(a,b)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw Error("mismatch "+JSON.stringify([a,b]));};const throws=f=>{let c=false;try{f()}catch{c=true}if(!c)throw Error("expected rejection");};
 let n=0,t=0;
 const ports={einstein:19321,workspace:19322,model:11434,mt:5000};
 const a=(kind,instanceId="a")=>({schema:1,kind,serviceId:kind+"-local",instanceId,identityFingerprint:"a".repeat(64),port:ports[kind],protocol:1,operations:[]});
 const grant=x=>({binding:{serviceId:x.serviceId,instanceId:x.instanceId,fingerprint:x.identityFingerprint,port:x.port},expiresAt:100000});
 const q=(parallel=2)=>make({now:()=>t,parallel,maxDelayMs:4000});
 const prepare=(c,k)=>{const x=a(k);c.observe(k,x);c.configure(k,grant(x));c.enable(k,true);};
 const status=(c,k)=>c.status().services.find(x=>x.kind===k);
 let c=q();c.observe("workspace",a("workspace"));c.enable("workspace",true);eq(c.claim(),null);eq(status(c,"workspace").state,"authorization-required");n++;
 c=q();prepare(c,"model");prepare(c,"mt");let m=c.claim(),mt=c.claim();eq([m.kind,mt.kind],["model","mt"]);eq(c.claim(),null);eq(m.transferAuthorized,false);eq(c.settle("model",m.id,"verified-connected").state,"connected");eq(c.settle("mt",mt.id,"verified-connected").state,"connected");n++;
 c=q();for(const k of Object.keys(ports))prepare(c,k);let x=c.claim(),y=c.claim();eq([x.kind,y.kind],["einstein","workspace"]);eq(c.claim(),null);c.settle(x.kind,x.id,"failed");x=c.claim();eq(x.kind,"model");c.settle(y.kind,y.id,"verified-connected");y=c.claim();eq(y.kind,"mt");n++;
 c=q(1);prepare(c,"workspace");prepare(c,"model");x=c.claim();c.enable("workspace",false);eq(c.claim(),null);eq(c.settle("workspace",x.id,"verified-connected").state,"stale");eq(c.claim().kind,"model");n++;
 c=q();prepare(c,"workspace");x=c.claim();c.observe("workspace",a("workspace","b"));eq(c.settle("workspace",x.id,"verified-connected").state,"stale");eq(status(c,"workspace").state,"identity-review");eq(c.claim(),null);n++;
 c=q();prepare(c,"einstein");prepare(c,"workspace");x=c.claim();y=c.claim();c.settle(x.kind,x.id,"identity-mismatch");c.settle(y.kind,y.id,"verified-connected");eq(status(c,"einstein").state,"authorization-required");eq(status(c,"workspace").state,"connected");n++;
 c=q();prepare(c,"mt");x=c.claim();c.settle(x.kind,x.id,"failed");eq(c.claim(),null);t=1000;eq(c.claim().kind,"mt");n++;
 c=q();prepare(c,"model");x=c.claim();c.settle(x.kind,x.id,"verified-connected");c.disconnected("model");eq(status(c,"model").state,"backoff");c.observe("model",null);eq(status(c,"model").advertised,false);eq(c.claim(),null);n++;
 c=q();throws(()=>c.observe("workspace",a("model")));throws(()=>c.observe("unknown",null));throws(()=>q(3));eq(c.status().services.every(s=>!s.advertised),true);n++;
 c=q();const record={...a("workspace"),operations:["workspace.report"]};c.observe("workspace",record);const st=c.status();st.services.find(s=>s.kind==="workspace").advertisedOperations.push("fake");eq(status(c,"workspace").advertisedOperations,["workspace.report"]);eq(c.status().transferAuthorized,false);n++;
 return n;
}
console.log('Passed '+coordinatorChecks(createServiceCoordinator)+' checks');
