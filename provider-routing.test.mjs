import {discoveryPlan,chooseTranslationProvider} from './provider-routing.mjs';
function checks(){
 let n=0;const eq=(a,b)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw Error("mismatch "+JSON.stringify([a,b]));};const throws=f=>{let c=false;try{f()}catch{c=true}if(!c)throw Error("expected rejection");};
 const req=()=>({mode:"auto-local",scope:"s1",source:"en",target:"zh",allowLocalFallback:true,order:["llm","mt","web"]});
 const p=(id,kind,residency="local-verified",grant="local-translation")=>({id,kind,residency,health:"ready",scope:"s1",grant,revision:"v1",pairs:[["en","zh"]]});
 const llm=p("llm","llm"),mt=p("mt","mt"),web=p("web","mt","external","external-translation");
 const sel=(r,o)=>chooseTranslationProvider(r,o).provider?.id??null;
 eq(discoveryPlan(false),[]);const d=discoveryPlan(true);eq(d.length,3);if(d.some(x=>x.body!==null||x.method!=="GET"||x.redirect!=="deny"||!x.url.startsWith("http://127.0.0.1:")))throw Error("unsafe plan");n++;
 eq(sel(req(),[llm,mt,web]),"llm");n++;
 eq(sel(req(),[{...llm,health:"offline"},mt,web]),"mt");n++;
 eq(sel({...req(),allowLocalFallback:false},[mt,web]),null);eq(sel({...req(),mode:"llm-only"},[mt]),null);n++;
 eq(sel({...req(),mode:"mt-only"},[llm,mt]),"mt");n++;
 eq(sel(req(),[web]),null);eq(sel(req(),[{...llm,residency:"unknown"},web]),null);n++;
 eq(sel(req(),[{...llm,grant:"none"},mt]),"mt");eq(sel(req(),[{...llm,scope:"s2"},mt]),"mt");n++;
 eq(sel(req(),[{...mt,pairs:[["fr","zh"]]}]),null);n++;
 eq(sel({...req(),mode:"explicit-external",order:["web"]},[web]),"web");eq(sel({...req(),mode:"explicit-external",order:["web"]},[{...web,grant:"none"}]),null);throws(()=>sel({...req(),mode:"explicit-external"},[web]));n++;
 eq(chooseTranslationProvider(req(),[llm]).sendAuthorized,false);n++;
 throws(()=>sel(req(),[llm,llm]));throws(()=>sel({...req(),order:Array(1)},[llm]));throws(()=>sel(req(),[{...llm,endpoint:"http://example.invalid"}]));n++;
 eq(sel(req(),[{...llm,health:"auth-required"},mt]),"mt");eq(sel({...req(),order:["mt"]},[llm]),null);n++;
 return n;
}
console.log('Passed '+checks()+' checks');
