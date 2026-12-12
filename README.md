# Einstein for Zotero
Experimental, host-independent selection adapter for a future Zotero extension; this is not an XPI and has not been loaded into Zotero.

- Models an explicit preview of one selected excerpt with its library, item, attachment and physical page. No automatic selection, Zotero writes, networking, file path or external destination.
- Uses the Einstein v1 capability fixture. Missing or incompatible capability metadata disables integration. A disabled plugin or unavailable Einstein must not affect Zotero's standard document or annotation handling.
- Run `node --test`. The cross-project synthetic check serializes `buildPreview` to Einstein's `preview` CLI, then checks provenance and digest. Replace the vendored fixture only with a tested Einstein revision.

Next gates: check the native reader and item APIs against actual supported Zotero versions, add explicit user-triggered preview UI, test installation/disable/uninstall with a disposable profile, and verify host-native update/rollback. No dependency installation or model requests are implemented. A local updater must never write Zotero's environment directly or bypass its native extension policy; GitHub releases may later distribute reviewed XPI artifacts, not library data.
