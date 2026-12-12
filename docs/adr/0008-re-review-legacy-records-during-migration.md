# Re-review legacy records during migration

Legacy Firestore values, generic statuses, inferred dates, and external links do not automatically become reviewed Filings or Transcriptions. The migration will preserve a complete raw export for audit, but only acquired documents with established provenance enter the canonical Archive; they default to document-only, dates and values advance only after source review, and external reporting remains a Secondary Report. This favors evidence fidelity over preserving apparent coverage or completeness from the legacy interface.

**Superseded in part by [ADR 0011](0011-show-preserved-legacy-records-with-review-labels.md):** Editorial review no longer gates copying or displaying Legacy Records. It still gates promoting a legacy value into the reviewed Archive.
