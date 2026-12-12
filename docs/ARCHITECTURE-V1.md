# Independent reader platform — architecture revision

Status: product direction approved; implementation contract candidate. Refs #2 and Einstein E4-AI #5. This document is not an installed add-on or a security certification.

## Boundaries

Zotero owns document, attachment, annotation and note records. The add-on owns only its preferences, local templates, bounded history and pending exchange receipts. WJ is an optional workspace connector, not a database dependency. Einstein is an optional shared infrastructure and local AI broker. Neither is required to start Zotero or the add-on. AI is a first-class workflow capability, not a core startup prerequisite. Keep independent non-AI selection, export and navigation paths. No mandatory paid service or account.

## Layers

1. Minimal lifecycle/configuration, diagnostics, bounded queues and module registry.
2. Zotero 9/10 host adapters, reader and item contribution points, native XPI lifecycle.
3. Independent source-aware selection, annotations, image extraction, navigation, templates, export and local history.
4. Optional Einstein connector, WJ connector and explicitly configured alternative model provider. No duplicated model runtime in the add-on.
5. Declarative feature modules for translation, quick reading, OCR, vision, QA, deep reading, report editing/return and metrics. Native executable extensions require explicit trust review and host-compatible lifecycle; arbitrary untrusted JS is not isolated merely by a module manifest.

## Shared local AI contract (proposal; separate from Z0)

Discover service protocol, health and supported operations (text, vision, embeddings, streaming, cancellation, tool proposals). Discovery is not authentication or permission. Negotiate scoped session and destination. A request preview includes operation, source identity, selected context range, target provider/model, local/external destination, resource limits and planned effects. After user approval revalidate exact payload and source revision. Distinguish request ID, idempotency key, grant and durable task ID. Pin model revision, context digest, template version and source references in receipt. A model must never be able to change its granted context or destination. Queue, bounded concurrency, timeouts, cancellation and retry with unknown-outcome reconciliation; no fabricated progress or silent cloud fallback. Networking/search is a separate opt-in from local inference. Never accept arbitrary commands or paths from document/model output; typed proposed actions are validated by deterministic host policy. External egress and host mutation require their own explicit confirmation. No global cross-host context access, credentials or document bodies in logs. Capability flags alone do not enable any operation.

Candidate operations: local translate, summarize, explain, question-answer, compare, vision, OCR and report-draft. An unavailable provider disables only the corresponding operation. Host-approved alternate provider is an explicit choice, not an automatic fallback. Actual model/runtime deployment and API selection are separate decisions. Preserve Z0 capabilities-v1 fixture exactly (preview-only; inference and submit remain false). Coordinate a versioned successor with Einstein before implementation.

## Source and write integrity

Opaque library/source identity plus item/attachment/annotation keys, physical page index with explicit base, label, native coordinates and transform, original digest and object revision. Z0 uses one-based physical page; do not silently reinterpret. Test duplicate DOI, multi-attachment, rotated/cropped pages, changed file and restored database. Distinguish Zotero 9 sync revision and Zotero 10 local revision/Server-ID. Stable source IDs for unsynced libraries; no arbitrary path access or direct SQLite writes. Default reference, explicit archive copy via bounded streaming. Notes default to creating a new child note after preview, target revalidation and warning about Zotero sync; no delete or silent overwrite. Sanitize HTML/remote content; preserve divergent copies. Lost response must reconcile existing receipt or uncertain outcome rather than blindly repeat writes.

## Module, backup and update policy

Declarative manifest with module ID/version, host compatibility, protocol range, required capabilities, permissions, contributions, dependencies, integrity and provenance. Metadata is not a trust grant. Missing/failed optional module must not prevent host startup. Host-native installation/disable/uninstall and update rules take precedence over external coordination. Preserve local preferences, templates, receipts and history with portable export and version locks; exclude tokens, credentials and caches. Separate references from backed-up bytes. Restore into new location and verify; never copy live Zotero database/WAL or overwrite originals. Independent recovery when Einstein absent.

## Delivery gates

- Z1: native Zotero 9 and 10 exact released versions, disposable Windows profiles; bootstrap/unload, menus, reader event, selection positions, note APIs, XPI install/disable/uninstall and version policy. Record actual versions and failures; no mock acceptance.
- Z2: read-only source-aware selection, image and annotation export, navigation, history; verify coordinates, replacement PDF and multiple libraries.
- Z3: scoped authentication, revision/conflict checks, durable receipt, backup and actual restore; malicious payloads, interrupted transfer, lost reply, disk full and offline tests.
- Z4: declarative module registry and contribution lifecycle; invalid metadata, incompatible versions, duplicate contribution, broken module, cleanup and rollback.
- Z5: independent optional connectors with version negotiation and mock contracts first; real authenticated interop only after approval gates.
- Z6: AI broker contract and synthetic tests may proceed early in parallel; runtime inference, visual/OCR capability, reports and confirmed note creation require prior transport/security gates. Test cancellation, provider missing, cross-workspace denial, egress denial, prompt injection and model unavailability.
- Z7: real Windows dual-version regression, independent operation with Einstein/WJ absent, supply-chain/license review, actual backup recovery and native update/rollback. XPI release only after acceptance.

No user content, private repository material, private paths, credentials, real model requests, paid runner, publication of library data or production release in this draft.
