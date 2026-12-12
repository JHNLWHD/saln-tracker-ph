# Show preserved legacy records with review labels

The user confirmed on 3 October 2026 that all migrated legacy profiles, SALN entries and original totals must remain visible, labeled “Legacy—awaiting review,” to preserve the existing site's coverage. The default browsing view reads the preserved Turso copy; a separate reviewed view keeps Verified Tenures, Source Documents, Transcriptions and the Public Data Snapshot under the existing evidence rules. This changes ADR 0008's display restriction without promoting legacy statuses, dates, links or amounts into reviewed facts or overwriting reviewed values when they differ.

On 18 October 2026, the user clarified that the deliverable is a redesign and an as-is migration. Editorial review does not block copying or displaying existing records and files. The public label is now “Original tracker data.” Preserve original amounts, items, dates, office labels, source URLs and PDF bytes. Keep unknown provenance unknown. The separate reviewed Archive can add source-based corrections later without overwriting the preserved copy. This supersedes ADR 0008 wherever it would gate legacy migration or display. Code review remains a separate software check.

**Update:** Since 19 October 2026 the default pages use ordinary SALN wording and show neither label. `tests/legacy-display.test.ts` checks this. The rest of this decision stands.
