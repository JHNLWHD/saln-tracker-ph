# Correct a Legacy Record source-link list

This operation adds navigation annotations. It does not change the preserved
capture or publish approved Source Documents, reporting periods or totals.

Prepare a separate JSON manifest using the format in
`data/proposed/legacy-source-links/issue-91.json`. That file is proposed data.
Its review records an exact transcription check only. Publication approval and
production application remain separate steps. Do not add these manifests to the
reviewed Archive release manifest list or import them automatically during builds.

The target is the active typed capture checksum, original document ID and
zero-based record index. The original source string must match exactly. Year,
slug, name and matching text in another record do not identify the target.
Lists must contain at least one safe explicit URL. Each item is one complete
destination. No URL boundary is inferred. Keep list order and source text.
Identifiers must round-trip as valid Unicode without controls. Application
timestamps stay private and must be valid recorded ISO timestamps.
Readers verify complete stored bytes and SQLite storage types. Invalid text or
storage types withhold the affected annotation and prevent replay acknowledgement.

Apply the schema migration to a disposable local database, copy the verified
typed capture with the existing legacy-copy procedure, then run:

```sh
TURSO_DATABASE_URL=file:/absolute/path/rehearsal.db npm run archive:import-legacy-source-links -- data/proposed/legacy-source-links/issue-91.json --environment local
```

The importer returns the manifest ID, digest, revision and `applied` or
`unchanged`. Repeat it and verify unchanged history, raw capture bytes, public
field values and reviewed Archive snapshot/checksum output. Check the exact
source anchors through the Home/profile loaders and rendered profile. The public
fixture's synthetic typed digest differs from the original capture; it cannot
rehearse the unmodified issue manifest.

A successor uses a new manifest ID and the current `previousCorrectionId` for
the same target. The importer retains the original root correction ID for the
whole history and checks that binding on reads and replay. Original manifests
stay immutable and replay without writes.
Restore original navigation by supplying the original safe URL as a successor's
single item. Empty-list withdrawal and adding sources to null/missing fields
are outside this format. Do not delete history or use schema rollback to reverse
a published correction.

Before import, old display remains in place, including on deploy previews.
The default local preview does not load proposed corrections. A missing
correction table is compatible. A damaged correction suppresses that entry's
source anchors while retaining its original text and all other records.
If a capture with corrections no longer matches its recorded checksum, all source
anchors and correction attribution in that capture are withheld. Records and
original source text remain readable until the capture is verified or restored.

The command supports local databases and the existing explicitly bound staging
guard. It rejects production mode. A future staging or production application
requires its own authorization and target verification. For production, retain
the approved backup, verify raw and reviewed data before/after, and verify the
expected correction ID, digest, latest revision and rendered links on both the
live database and a restored backup. A published app alone does not establish
that issue #91 is fixed in production.
