# Development-only XPI builder
Stacked on native shell #13, not an approved distribution. Build on a trusted, immutable checkout with Python 3.11+:
```
python -m unittest -v test_build_dev_xpi
python build_dev_xpi.py --target 9 --output test-9.xpi
python build_dev_xpi.py --target 10 --output test-10.xpi
```
The fixed allowlist excludes every other checkout file. A new output file is required. Separate manifests limit each experimental major to 9.0.* or 10.0.*; these are test targets, not validated compatibility claims. No update URL, distribution, signing or network is configured; verify whether native installation accepts this development manifest. Fixed provisional ID, no production updates. Use disposable profiles and synthetic data only. Build script assumes trusted checkout/output directory, no concurrent source mutations; exclusive output creation does not guarantee crash-atomic publication. Native acceptance, integration with other drafts, signed release provenance, package license inventory and rollback gates remain open.
Reference: https://www.zotero.org/support/dev/zotero_7_for_developers ; https://www.zotero.org/support/dev/zotero_9_for_developers ; https://www.zotero.org/support/dev/zotero_10_for_developers .
