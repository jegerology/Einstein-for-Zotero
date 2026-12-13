import {normalizeInventory} from './provider-inventory.mjs';
function inventoryChecks(){
 let n=0;const eq=(a,b)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw Error("mismatch");};const throws=f=>{let ok=false;try{f()}catch{ok=true}if(!ok)throw Error("expected rejection");};
 const o={name:"qwen:latest",digest:"a".repeat(64)};let x=normalizeInventory("ollama",{models:[o]});eq(x.models[0].digest,o.digest);eq(x.residency,"unknown");eq(x.sendAuthorized,false);n++;
 throws(()=>normalizeInventory("ollama",{models:[o,o]}));throws(()=>normalizeInventory("ollama",{models:[{...o,digest:"bad"}]}));n++;
 eq(normalizeInventory("ollama",{models:[]}).models,[]);throws(()=>normalizeInventory("ollama",{models:Array(129).fill(o)}));n++;
 const llm={key:"local/model",type:"llm",loaded_instances:[{id:"local/model"}],capabilities:{vision:true}};
 x=normalizeInventory("lm-studio",{models:[llm,{key:"embedding",type:"embedding",loaded_instances:[]}]});eq(x.models,[{id:"local/model",digest:null,modelType:"llm",loaded:true,vision:true}]);n++;
 x=normalizeInventory("lm-studio",{models:[{...llm,loaded_instances:[]}]});eq(x.models[0].loaded,false);eq(x.identityVerified,false);n++;
 throws(()=>normalizeInventory("lm-studio",{models:[{...llm,capabilities:{vision:"true"}}]}));throws(()=>normalizeInventory("lm-studio",{models:[{...llm,loaded_instances:[{}]}]}));n++;
 x=normalizeInventory("libretranslate",[{code:"en",targets:["zh","zt"]},{code:"zh",targets:["en"]},{code:"zt",targets:[]}]);eq(x.pairs,[["en","zh"],["en","zt"],["zh","en"]]);n++;
 throws(()=>normalizeInventory("libretranslate",[{code:"en",targets:["zh"]}]));throws(()=>normalizeInventory("libretranslate",[{code:"en",targets:["en","en"]}]));n++;
 throws(()=>normalizeInventory("ollama",{models:[{...o,name:"x\n"}]}));throws(()=>normalizeInventory("unknown",[]));throws(()=>normalizeInventory("lm-studio",{models:Array(1)}));n++;
 x=normalizeInventory("ollama",{models:[o]});x.models[0].id="changed";eq(o.name,"qwen:latest");n++;
 return n;
}
console.log('Passed '+inventoryChecks()+' checks');
