// Runs in the host's preference pane sandbox, not the bootstrap scope.
var EFZDevSettingsPane={
  init(event){
    const root=event.currentTarget.querySelector("#efz-dev-settings-root");
    if(!root)return;
    try{
      const handle=Zotero.__einsteinForZoteroDevSettings.mount(root);
      window.addEventListener("unload",()=>handle.dispose(),{once:true});
    }catch{
      root.textContent="Einstein for Zotero: development settings unavailable. Existing preferences were not reset.";
    }
  }
};
