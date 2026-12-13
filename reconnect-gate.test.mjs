import {createReconnectGate} from './reconnect-gate.mjs';
function reconnectChecks(){
 const eq=(a,b)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw Error("mismatch "+JSON.stringify([a,b]))};const rejects=f=>{let ok=false;try{f()}catch{ok=true}if(!ok)throw Error("expected rejection")};
 let n=0,t=0;const b=()=>({serviceId:"wj",instanceId:"a",fingerprint:"a".repeat(64),port:19322});
 const q=()=>createReconnectGate({now:()=>t,maxDelayMs:4000});const prepare=g=>{g.observe(b());g.configure({binding:b(),expiresAt:100000});g.enable(true);};
 let g=q();g.observe(b());g.enable(true);eq(g.claim(),null);eq(g.status().state,"authorization-required");n++;
 g=q();prepare(g);let c=g.claim();eq(c.endpoint,"http://127.0.0.1:19322");eq(c.transferAuthorized,false);eq(g.claim(),null);eq(g.settle(c.id,"verified-connected").state,"connected");eq(g.claim(),null);n++;
 g.disconnected();eq(g.status().state,"backoff");t=1000;eq(g.claim().id,2);n++;
 t=0;g=q();prepare(g);for(const delay of [1000,2000,4000,4000]){c=g.claim();eq(g.settle(c.id,"failed").state,"backoff");eq(g.status().nextAt,t+delay);t+=delay-1;eq(g.claim(),null);t++;}n++;
 g=q();prepare(g);c=g.claim();g.observe({...b(),instanceId:"b"});eq(g.claim(),null);eq(g.settle(c.id,"verified-connected").state,"stale");eq(g.status().state,"identity-review");n++;
 g=q();prepare(g);c=g.claim();g.enable(false);g.enable(true);eq(g.claim(),null);eq(g.settle(c.id,"verified-connected").state,"stale");eq(g.status().state,"ready");n++;
 g=q();prepare(g);c=g.claim();eq(g.settle(c.id,"identity-mismatch").state,"authorization-required");eq(g.claim(),null);n++;
 g=q();prepare(g);c=g.claim();g.configure(null);eq(g.settle(c.id,"verified-connected").state,"stale");eq(g.claim(),null);n++;
 g=q();prepare(g);c=g.claim();eq(g.settle(c.id+1,"failed").state,"stale");eq(g.status().inFlight,true);eq(g.claim(),null);n++;
 g=q();prepare(g);c=g.claim();t=100000;eq(g.settle(c.id,"verified-connected").state,"stale");eq(g.status().state,"authorization-required");n++;
 rejects(()=>g.observe({...b(),port:80}));rejects(()=>g.configure({binding:b(),expiresAt:100000}));t--;rejects(()=>g.status());n++;
 return n;
}
console.log('Passed '+reconnectChecks()+' checks');
