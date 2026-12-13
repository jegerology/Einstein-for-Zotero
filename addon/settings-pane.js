// Executed in Zotero's preference-pane script sandbox before fragment insertion.
// Native pane 'load' events are non-bubbling, so use a document capture listener.
var EFZDevSettingsPane = (() => {
  const doc = window.document;
  let disposed=false, handle=null;
  function mount(event){
    const target=event.target;
    if(disposed||handle||target?.id!=="efz-dev-settings-pane")return;
    const root=target.querySelector("#efz-dev-settings-root");
    if(!root)return;
    root.setAttribute("data-efz-state","mounting");
    try{
      handle=Zotero.__einsteinForZoteroDevSettings.mount(root);
      root.setAttribute("data-efz-state","mounted");
      doc.removeEventListener("load",mount,true);
    }catch(e){
      root.setAttribute("data-efz-state","mount-failed");
      root.setAttribute("data-efz-error-type",["Error","TypeError","ReferenceError","SyntaxError","DOMException","SecurityError"].includes(e?.name)?e.name:"other");
      root.textContent="Einstein for Zotero: development settings unavailable. Existing preferences were not reset.";
      Zotero.debug("EFZ native preference mount failed: "+String(e?.name||"Error"),1);
      doc.removeEventListener("load",mount,true);
    }
  }
  function dispose(){
    if(disposed)return;
    disposed=true;
    doc.removeEventListener("load",mount,true);
    try{handle?.dispose();}finally{handle=null;}
  }
  doc.addEventListener("load",mount,true);
  window.addEventListener("unload",dispose,{once:true});
  return Object.freeze({dispose});
})();
