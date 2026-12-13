import {researchEvidence} from './research-evidence.mjs';
function evidenceChecks(){
 let n=0;
 const eq=(a,b)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw Error("mismatch");};
 const throws=f=>{let caught=false;try{f()}catch{caught=true}if(!caught)throw Error("expected rejection");};
 const b=()=>({schema:1,records:[{id:"work-a",provider:"crossref",identifier:"10.99999/synthetic",retrievedAt:"2026-01-01T00:00:00Z",summary:"Synthetic source"}],claims:[{id:"claim-a",kind:"reported",statement:"Synthetic observation",evidenceIds:["work-a"]}]});
 eq(researchEvidence(b()).externallyVerified,false);n++;
 let x=b();x.claims.push({id:"claim-b",kind:"inference",statement:"Synthetic inference",evidenceIds:["work-a"]},{id:"claim-c",kind:"unresolved",statement:"Synthetic unknown",evidenceIds:[]});eq(researchEvidence(x).claims.length,3);n++;
 x=b();x.claims[0].evidenceIds=["missing"];throws(()=>researchEvidence(x));n++;
 x=b();x.claims[0].evidenceIds=[];throws(()=>researchEvidence(x));n++;
 x=b();x.claims[0].kind="unresolved";throws(()=>researchEvidence(x));n++;
 x=b();x.records.push({...x.records[0],id:"work-b"});throws(()=>researchEvidence(x));n++;
 for(const identifier of ["https://example.invalid","10.99999/a\n","../path","10.99999/"]){x=b();x.records[0].identifier=identifier;throws(()=>researchEvidence(x));}n++;
 x=b();x.records[0].retrievedAt="2026-02-30T00:00:00Z";throws(()=>researchEvidence(x));n++;
 x=b();x.records[0].provider="openalex";x.records[0].identifier="W123";eq(researchEvidence(x).records[0].identifier,"W123");x.records[0].provider="pubmed";x.records[0].identifier="123";eq(researchEvidence(x).records[0].identifier,"123");n++;
 x=b();x.records[0].verified=true;throws(()=>researchEvidence(x));x=b();x.claims[0].evidenceIds=Array(1);throws(()=>researchEvidence(x));n++;
 x=b();const y=researchEvidence(x);y.claims[0].evidenceIds.push("other");eq(x.claims[0].evidenceIds,["work-a"]);n++;
 return n;
}
console.log('Passed '+evidenceChecks()+' checks');
