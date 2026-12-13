# Integrated native menu + settings development candidate

Based on #25 with pinned settings implementations from #39. Generated bootstrap combines core/menu lifecycle with one shared preference coordinator, revisioned settings store, DOM controller and lazy preference pane. New development package target 0.0.2; no real reader events or translation enabled. No preference read/write at startup or automatic service discovery. The pane edits the nine existing controls; it does not yet apply actual reader layout/theme or show every option.

Verified in cloud JS isolate: exact generated source compiles; 9 settings registration, 5 menu races, 7 prior menu lifecycle and 5 combined bootstrap checks. Run Node harnesses and Python builder/tests in a trusted checkout; verify regenerated bootstrap bytes before packaging:
```sh
node generate-native-bootstrap.mjs /tmp/efz-bootstrap.js
cmp /tmp/efz-bootstrap.js addon/bootstrap.js
node --test native-bootstrap.test.mjs native-core-entry.test.mjs native-settings-entry.test.mjs integrated-bootstrap.test.mjs
python -m unittest -v test_build_dev_xpi
python build_dev_xpi.py --target 9 --output efz-dev-9.xpi
python build_dev_xpi.py --target 10 --output efz-dev-10.xpi
```
Native host absent in current cloud container. These commands are NOT reported as executed in this round. Real Zotero 9/10 tests must verify async registration/unregistration, separate pane sandbox/onload, DOM/XUL compatibility, preference namespace and restart durability, pane unload, startup and memory, disabled/uninstall cleanup and rollback. The public upstream main preferencePanes.js implementation currently exposes asynchronous register returning ID and synchronous unregister; this does not certify exact target versions. Official docs: https://www.zotero.org/support/dev/zotero_7_for_developers#preference_panes ; https://www.zotero.org/support/dev/zotero_8_for_developers . No upstream code copied, just use interface.

Known limitations: pane script/fragment and XML-safe static HTML not yet exercised in real host; cleanup on host refresh and cross-sandbox boundary require verification; uncertain registration remains fail-closed until restart; hung callbacks not preempted; profile compare/write/reread is single-process only, not crash-durable transaction. UI Chinese only for this slice; no final visual identity, module dynamic UI, full settings migrations, provider operation or transport grants. Development XPI only; not a release. No user library, secrets, external requests or third-party runtime.
