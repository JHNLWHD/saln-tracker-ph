# SALN Tracker PH redesign implementation plan

**Status — updated 2026-10-05:** Historical delivery sequence. Implementation has started; this document does not report current completion or release status. Use the current checkout and GitHub issue/PR status to identify remaining work. Later approved decisions are recorded in the [current brief](codex-redesign-brief.md) and [ADR index](adr/README.md). This plan does not authorize new work or deployment.

## Delivery rules

- Preserve the confirmed decisions in [`codex-redesign-brief.md`](./codex-redesign-brief.md), [`../CONTEXT.md`](../CONTEXT.md), and [`adr/`](./adr/).
- Keep changes phase-sized and independently verifiable.
- Do not commit, push, provision, deploy, or mutate remote data without the separate authorization required for that action.
- Keep production credentials out of the repository and Netlify builds free of schema or data mutations.
- Use Drizzle's SQL-like query builder rather than `db.query.*`.
- Add only focused checks for meaningful invariants; prefer Node's built-in test runner where it fits and add no broad test framework speculatively.

## Phase 1: Archive foundation

1. Record the current build and typecheck baseline.
2. Add only the Turso/libSQL, Drizzle, and R2 dependencies required by the confirmed architecture.
3. Define the minimum relational schema for People and names, Offices and Tenures, tenure evidence, Electoral Terms, Jurisdictions and relationships, Constituencies, Filings, Source Documents and provenance, Secondary Reports, summary Transcriptions, disputes, redirects, and import history.
4. Preserve partial date precision, stable identity independent of slugs, distinct same-period Filings, and checksum-based duplicate relationships in database constraints where possible.
5. Create reversible Drizzle migrations that succeed against an empty database.
6. Add the archive module and the minimum production and local/test adapters used by routes and importer checks.

**Exit:** Empty-database migration, focused domain checks, build, and typecheck pass. No full-itemization schema exists.

## Phase 2: Editorial pipeline

1. Define the reviewed public manifest format and validation boundary.
2. Build the idempotent importer: explicit identity mapping, checksum verification, duplicate detection, checksum-addressed R2 upload, transactional Turso writes, reconciliation, and import ledger.
3. Reject fuzzy Person merges, unsupported exact dates, generic statuses, and unreviewed summary totals.
4. Make an identical rerun a verified no-op.
5. Generate the versioned public JSON metadata snapshot and checksum manifest.
6. Add append-only Editorial Correction manifests and Disputed Fact handling.
7. Add pre-import and post-import SQL dump hooks for production operations without invoking them during builds.

**Exit:** A fixture manifest imports once, reruns with no changes, reconciles exactly, and exports deterministic public artifacts.

## Phase 3: Legacy audit and stage-one data

1. Preserve a complete Firestore export as the non-canonical migration audit artifact.
2. Build reviewed manifests for the current President, Vice President, senators, and Speaker, including cited Tenures and a dated Roster Snapshot.
3. Inventory and hash acquired PDFs; attach only documents whose filer, reporting period, and provenance are established.
4. Reset acquired documents to `Document only` unless summary totals are manually compared with the source.
5. Classify external articles as Secondary Reports and retain unsupported material only as private review input.
6. Create stable Person, legacy slug, and legacy PDF redirect mappings.
7. Exclude records lacking a Verified Tenure in an included Elected Office from public search, directories, and counts.

**Exit:** The complete stage-one manifest and every included checksum, relationship, redirect, and count reconcile locally. The remaining legacy export stays queued rather than blocking release.

## Phase 4: Public application redesign

1. Replace Firebase route reads with the archive module while preserving existing URLs.
2. Build the confirmed archival visual system and compact responsive layout without portraits or decorative card effects.
3. Implement the homepage Roster Snapshot, current leadership sections, recently added documents, and separated advocacy/source-tip area.
4. Implement Person profiles with tenure citations, grouped Filings, provenance, Transcription Levels, reviewed summaries, Related Reporting, archive gaps, and native open/download actions.
5. Implement Person-only search over approved identity and office fields with reporting-year filtering.
6. Implement the URL-addressable House/LGU directory filters.
7. Implement the URL-and-explanation Source Tip form without accounts or file uploads.
8. Preserve SSR metadata, canonical links, legacy redirects, keyboard access, readable tables, and mobile behavior.

**Exit:** Focused route/loader checks, build, typecheck, manual responsive review, and legacy URL checks pass against local/test data.

## Phase 5: Isolated `develop` deployment

1. Create the persistent `develop` branch only after branch work is authorized.
2. Provision separate staging Turso and R2 resources and branch-specific Netlify secrets; do not provide production write credentials.
3. Apply migrations and the stage-one import deliberately outside the Netlify build.
4. Run the importer twice and prove the second run is a no-op.
5. Reconcile database IDs, counts, relationships, R2 checksums, exported snapshots, and redirects.
6. Manually review homepage, search, directory, Person profiles, Secondary Reports, documents, empty states, and mobile layout.
7. Verify that no Firebase runtime calls occur.

**Exit:** Every confirmed staging stop gate passes and the user explicitly accepts the branch deployment. Commit, push, and deployment permissions remain separate actions.

## Phase 6: Production cutover

1. Obtain explicit production-deployment approval.
2. Create and verify the locked pre-import Turso SQL dump.
3. Apply production migrations and the reconciled stage-one manifest once.
4. Create and verify the locked post-import SQL dump.
5. Promote the accepted `develop` state to `main` and switch production reads without dual writing.
6. Verify stable profile/PDF URLs, public snapshots, document checksums, primary user journeys, and absence of Firebase runtime calls.
7. Keep Firestore untouched for the agreed short rollback window.
8. Remove Firebase runtime dependencies and stop tracking migrated production document binaries in a follow-up verified change; keep the files recoverable from Git history and public URLs resolving through R2.

**Exit:** Production matches the accepted staging release, rollback artifacts exist, Firebase is no longer a runtime source, and the user receives a verified deployment report.

## Later rollout

Repeat the same reviewed-manifest, staging, reconciliation, and approval workflow for:

1. Complete House of Representatives
2. Provincial offices
3. City offices
4. Municipal offices

Browser administration, full itemization, additional export formats, a public API, automated roster synchronization, a second search service, and a second storage provider remain deferred until demonstrated need.
