// Connect a trusted mount adapter to the unified settings store. No native registration.
export function attachSettingsController(root,store,mount){
 if(!root||typeof mount!=="function"||!store||typeof store.load!=="function"||typeof store.save!=="function")throw Error("invalid adapter");
 let panel=null,disposed=false,blocked=false,activeRevision=null;
 function show(snapshot){
  if(panel)panel.dispose();
  panel=null;blocked=false;activeRevision=snapshot.revision;
  panel=mount(root,snapshot,(expected,draft)=>{
   if(disposed||blocked||expected!==activeRevision)return {state:"conflict"};
   let result;
   try{result=store.save(expected,draft);}catch{blocked=true;return {state:"unknown-outcome"};}
   if(result?.state==="saved"&&result.revision===expected+1){activeRevision=result.revision;return result;}
   blocked=true;
   return result?.state==="conflict"?{state:"conflict"}:{state:"unknown-outcome"};
  });
 }
 show(store.load());
 return {
  status(){return {disposed,blocked,activeRevision};},
  reload(explicitDiscard){
   if(disposed)throw Error("disposed");
   if(explicitDiscard!==true)return {state:"review-required"};
   const snapshot=store.load();show(snapshot);
   return {state:"reloaded",revision:activeRevision};
  },
  dispose(){if(disposed)return;disposed=true;blocked=true;panel?.dispose();panel=null;}
 };
}
