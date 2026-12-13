import {registryPlan} from './module-registry.mjs';
function registryChecks(){
 let n=0;const eq=(a,b)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw Error("mismatch");};const throws=f=>{let c=false;try{f()}catch{c=true}if(!c)throw Error("expected rejection");};
 const d=(id,requires=[],contributions=[])=>({id,version:"1.0.0",requires,contributions});
 const a=[d("translate",["reader"],["selection-translate"]),d("reader",[],["reader-menu"]),d("ai")];
 eq(registryPlan(a,["reader","translate"]),{state:"candidate-only",startOrder:["reader","translate"],stopOrder:["translate","reader"],inactive:["ai"],executionAuthorized:false});n++;
 eq(registryPlan(a,[]).startOrder,[]);n++;
 throws(()=>registryPlan(a,["translate"]));throws(()=>registryPlan(a,["unknown"]));n++;
 throws(()=>registryPlan([d("a",["b"]),d("b",["a"])],[]));throws(()=>registryPlan([d("a",["a"])],[]));n++;
 throws(()=>registryPlan([d("a",["missing"])],[]));n++;
 throws(()=>registryPlan([d("a",[],["menu"]),d("b",[],["menu"])],[]));n++;
 throws(()=>registryPlan([d("a"),d("a")],[]));throws(()=>registryPlan([d("a")],["a","a"]));n++;
 for(const x of [{...d("a"),version:"1.0.0\n"},{...d("a"),requires:Array(1)},{...d("a"),script:"synthetic"},{...d("a"),id:"../a"}])throws(()=>registryPlan([x],[]));n++;
 const b=registryPlan(a,["reader"]);b.startOrder.push("ai");eq(registryPlan(a,["reader"]).startOrder,["reader"]);n++;
 return n;
}
console.log('Passed '+registryChecks()+' checks');
