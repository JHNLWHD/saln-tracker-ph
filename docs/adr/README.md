# Architecture decision index

Use the task column to select a decision. Read the linked ADR before changing
that behavior. The [glossary](../../CONTEXT.md) owns domain terms; the
[domain guide](../agents/domain.md#implementation-entry-points) maps code and tests.

| When changing | Decision |
| --- | --- |
| Records, advocacy, or contribution surfaces | [0001: Separate public records from advocacy](0001-separate-records-from-advocacy.md) |
| Source Document provenance or evidence tiers | [0002: Tier SALN evidence by provenance](0002-tier-saln-evidence-by-provenance.md) |
| Archive reporting periods or completeness language | [0003: Publish an open-ended archive without claiming roster completeness](0003-publish-an-open-ended-archive.md) (legacy display superseded by 0011) |
| Source Documents and Transcriptions | [0004: Treat the source document as canonical](0004-treat-the-source-document-as-canonical.md) |
| Publication and Transcription Level | [0005: Publish source documents before full transcription](0005-publish-before-full-transcription.md) |
| Same-period Filings or supersession | [0006: Never overwrite distinct SALN filings](0006-never-overwrite-distinct-filings.md) |
| Jurisdictions or geographic relationships | [0007: Model jurisdictions as typed relationships rather than a rigid tree](0007-model-jurisdictions-as-typed-relationships.md) |
| Reviewing Legacy Records during migration | [0008: Re-review legacy records during migration](0008-re-review-legacy-records-during-migration.md) (legacy display superseded by 0011) |
| Tenure evidence and attributable articles | [0009: Allow attributable articles to verify tenure](0009-allow-articles-to-verify-tenure.md) |
| Reviewed metadata publication | [0010: Publish metadata changes through reviewed manifests](0010-publish-metadata-changes-through-reviewed-manifests.md) |
| Preserved legacy profiles, entries, and totals | [0011: Show preserved legacy records with review labels](0011-show-preserved-legacy-records-with-review-labels.md) (the visible labels were later dropped) |
