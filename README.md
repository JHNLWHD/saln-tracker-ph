# SALN Tracker PH

Explore the SALNs of public officials in the Philippines, with declared totals and links to their sources. The figures reflect declarations, not an independent assessment of an official's wealth. Available records do not establish complete coverage or determine compliance.

## Development

```bash
npm ci
# For a new checkout only; preserve an existing .env.
cp -n .env.example .env
# Set TURSO_AUTH_TOKEN in .env to a read-only database token.
npm run dev -- --host 127.0.0.1 --port 5177 --strictPort
npm test
npm run typecheck
npm run build
```

Open http://localhost:5177. The app reads the hosted Turso Archive named in `.env`; React Router loads the server environment without exposing database credentials to the browser. The example uses `saln-tracker-ph-jhoenil.aws-ap-northeast-1.turso.io`. A missing URL fails instead of falling back to Firebase or fixtures. No build or app start performs a migration or import.

Migration preserves all existing records as-is. Editorial review does not block copying or displaying them. The hosted database must contain both the preserved Firebase capture (`legacy_officials` and `legacy_saln_records`) and the reviewed Archive tables before release acceptance. Home and the original profile URLs show the latest preserved capture, including original totals, entries, items, dates and source links. Home provides search and position groups; `/people` redirects there. These pages use ordinary SALN wording without migration labels or a data-mode switch.

Secondary document views remain available through `/?view=reviewed`, `/people?view=reviewed` and `/official/<slug>?view=reviewed` for direct links and acceptance checks. They use the same SALN Tracker branding. `/data/archive.json` remains the reviewed Public Data Snapshot. Databases without a legacy capture keep the document view. The local demo uses `.data/objects` for acquired PDF and scan bytes and a separate local database for private Source Tips. These files and credentials are not included in the PRs. Deployment credentials and R2 storage remain separate configuration.

To run the app without a database token, use the bundled copy of the public records, saved on 18 October 2026:

```bash
printf 'ARCHIVE_ENVIRONMENT=preview\nARCHIVE_ADAPTER=local\n' > .dev.vars
npm run dev
```

The dev server runs in the Workers runtime, which reads settings from `.dev.vars` (or `.env` when there is no `.dev.vars`), not from the shell. Both files are ignored by Git.

Home and the original profile URLs show that copy; the reviewed views are empty. With `ARCHIVE_ADAPTER=local` alone, every view is empty. Use a `file:` database only for isolated imports and tests, as described below.

## Project documentation

- [Glossary](CONTEXT.md): what terms such as Filing, Tenure and Source Document mean here
- [Architecture decisions](docs/adr/README.md)
- [Instructions for coding agents](AGENTS.md)

## Release and operator guides

- [Cloudflare builds, read-only recovery and deployment](ops/cloudflare.md)
- [Isolated develop deployment](ops/develop.md)
- [Develop acceptance](ops/develop-acceptance.md)
- [Private Source Tips](ops/source-tips.md)
- [Production cutover and locked recovery](ops/production-cutover.md)
- [Runtime and Git-held document retirement](ops/runtime-retirement.md)

`npm run archive:verify-release -- .data/acceptance/report.json` rehearses reviewed stage-one metadata in an empty temporary local database and verifies unchanged replay. Its report stays `not_accepted` until the live and user acceptance gates are resolved. Do not treat the rehearsal as a production deployment.

## Data Sources

The reviewed Archive publishes Source Documents from official downloads, documented formal releases, or exact preserved copies with known origin and custody. A public article can support Tenure evidence; it does not become a SALN Source Document. Legacy values and links require source review before they enter the canonical Archive.

## Design System

The look follows the [BetterGov.ph design system](https://bettergov.ph/design). Open `/design` in the running app to see our colors, type, components and rules.

- **Tokens** are in `app/design/tokens.ts`. They keep BetterGov's names (`ed-navy`, `ed-ink`), so markup moves between the two projects. Use them instead of Tailwind's default colors.
- **Component styles** are in `app/app.css`, and the components are in `app/components/ui/` and `app/components/layout/`.
- **Fonts** are Figtree for headings and amounts, Inter for text, and JetBrains Mono for small labels. The app serves them itself.
- **Red is for form errors only.** BetterGov also uses it for link hover and advisories. Here it could read as an accusation beside a record.
- **Records and advocacy stay apart.** Source Documents, Provenance and reviewed Transcriptions stay neutral. Advocacy uses its own labeled panel. Unknown dates and missing totals stay explicit.

Token values and component styles are adapted from [bettergovph/bettergov](https://github.com/bettergovph/bettergov), MIT License, Copyright (c) 2025-2026 BetterGov.ph contributors. The license does not cover the BetterGov.ph name or logo.

## Contributing

### Local reviewed Archive

The public app requires a named Turso/libSQL Archive. Normal development uses the hosted database above. To run an isolated import rehearsal, use a local SQLite file through libSQL:

```bash
npm ci
npm run archive:migrate
npm run archive:import-person -- data/reviewed/0001-ferdinand-marcos-jr.json
ARCHIVE_ADAPTER=turso TURSO_DATABASE_URL=file:.data/archive.db npm run dev
```

Open `/official/ferdinand-marcos-jr?view=reviewed`. The profile shows cited Tenure evidence and the no-document state. The reviewed manifest does not establish a current Roster Snapshot or import legacy SALN values. Browse reviewed identities at `/people?view=reviewed`; filters stay in the URL.

The import validates reviewed metadata and records its application in one transaction. An identical rerun verifies stored rows and is a no-op. To remove the current schema locally, run `npm run archive:migrate -- --down`, then migrate and import again. The `.data/` directory is ignored by Git.

CLI remote writes require both `--environment staging` and `ARCHIVE_ENVIRONMENT=staging`, plus `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN` and the matching `STAGING_TURSO_HOST` from the reviewed staging inventory. These commands do not enable production publication. Do not commit database files or credentials.

To add a reviewed Document-only Filing after its Person is imported:

```bash
ARCHIVE_STORAGE=local ARCHIVE_OBJECT_DIR=.data/objects npm run archive:import-filing -- reviewed-filing.json source-file
ARCHIVE_ADAPTER=turso TURSO_DATABASE_URL=file:.data/archive.db ARCHIVE_STORAGE=local ARCHIVE_OBJECT_DIR=.data/objects npm run dev
```

The manifest identifies the Filing, exact Filer Name, Reporting Date, provenance, SHA-256, byte size, and separate source dates. PDF, JPEG, and PNG originals are supported. Do not convert released scans into a new file and call it an original. The CLI validates bytes before storage and writes metadata in one transaction. A failed database write can leave an unlisted object; the public route serves only documents linked to an eligible Person. Existing evidence is never overwritten.

Open uses `/documents/:sha256`; Download uses the same route with `?download=1`. Both return the acquired bytes. Missing objects return a temporary-unavailable response. Document-only records have no reviewed summary totals; missing values are not zero.

For staging, set `ARCHIVE_STORAGE=r2`, `R2_ENDPOINT`, `R2_BUCKET`, `R2_ACCESS_KEY_ID`, and `R2_SECRET_ACCESS_KEY` along with the staging database settings above. Filing imports also require matching `STAGING_R2_ENDPOINT` and `STAGING_R2_BUCKET` from the reviewed staging inventory. R2 writes use a conditional request to prevent overwrite. Local publication timestamps describe the local environment; production publication dates must be reviewed for the actual release. Production storage and release remain separate gated operations.

`data/examples/hontiveros-2024-page-1.local.json` records the real source used for local verification. It identifies the exact 140,352-byte Facebook-served JPEG, its stable release URL and checksum, and explicitly covers only page 1 of 3. Its publication timestamp is a local example, not a production release date. Import `data/reviewed/0002-risa-hontiveros.json` first. Acquire and verify the released image separately; source files belong in object storage and are not committed with this example. A platform may serve another rendition, so do not bypass a checksum mismatch.

### Repeatable manifests and Public Data Snapshots

Use `npm run archive:import -- manifest.json [source-file]` for a versioned manifest. Its envelope is `{ "id": "unique-review-id", "version": 1, "kind": "person" | "filing" | "correction" | "identities" | "roster" | "summary" | "report", "payload": { ... } }`. The payload uses the reviewed metadata format above. Unknown fields are rejected. After application, that ID and its canonical content cannot change; corrections use a new manifest in the correction workflow.

The compatibility commands `archive:import-person` and `archive:import-filing` use this same ledger with stable IDs derived from the Person or Source Document ID. A rerun checks the stored metadata and, for a Filing, verifies the stored bytes without uploading them again. New pages can join an existing Filing only when its metadata matches exactly. Same-period Filings remain distinct.

A Filing imported before the ledger can receive later pages with their own review attribution. Its original Filing review stays unchanged. Applying the exact original manifest also records that review in the ledger, so later replays can detect changes to the saved attribution. Before that adoption, later pages preserve the saved original review without an independent ledger comparison. Preserve Source Document insertion order during database recovery because it identifies the original document.

The examples in [the Hontiveros local verification directory](data/examples/hontiveros-2024-local-verification/README.md) demonstrate one Person, one Filing, three acquired image Source Documents, and an Editorial Correction of the Execution Date. Follow that README for source URLs, checksums and scope.

```bash
npm run archive:export -- .data/snapshots
```

This read-only export produces `<content-version>/archive.json` and `<content-version>/source-checksums.json`. Both share a content-derived version, and repeated exports are byte-identical. Existing artifacts are verified, not overwritten. The checksum file groups exact duplicate bytes while retaining each Source Document ID and Filing relationship in the snapshot. Only explicit public fields for Archive-Eligible People are exported; private tips, unverified queue tables, credentials, storage keys and import audit details are excluded. Exporting locally does not publish or deploy the files. Release packaging must use the validated pair together. The public download aliases select the reviewed version in `data/release/public-snapshot.json`; its immutable pair is checked into `public/data/<version>/`. Preparing a new pair and updating this selector are explicit release steps. Live Turso imports do not change a published snapshot.

### Editorial Corrections and Disputed Facts

Apply a correction with `npm run archive:import -- correction.json`. Its payload records the review, a public reason, the target record type and ID, the target's `previousCorrectionId` (null for the first), a `changes` object, and attributable citations supporting each changed fact. Supported targets are Person, Tenure, Filing, Source Document, Summary Transcription and Related Reporting metadata. A stale predecessor or changed manifest ID is rejected. A correction cannot replace identity links, source checksums, file bytes, storage keys, or file size/type.

Profiles and Public Data Snapshots use corrected metadata and show the correction history. The underlying records stay unchanged, so an original manifest can still replay after a correction. All conflict citations remain visible. A dispute about the Person or included Office removes that Tenure as an eligibility basis; a date-only dispute does not. A Person with another Verified Tenure can remain eligible. A direct profile link shows a scope notice when eligibility is unresolved.

## Historical capture

`archive:capture-legacy` and `archive:audit-legacy` are explicit operator audit commands. Their Firebase SDKs are development dependencies under `scripts/`, with no public app import path. Raw captures remain private and ignored. The complete database capture remains unverified until read-authorized ADC is available; a public collection capture is not a database backup. Firestore write/deploy commands have been retired. No remote Firestore data is deleted by this cleanup.

To copy the complete observed legacy application collection into Turso without changing its review status, run `npm run archive:prepare-legacy-copy -- <public-reader-capture-directory> <new-private-output-directory>` under `.data/`. The command verifies both source reads and writes SQL; it makes no database changes. Rehearse `copy.sql` locally before applying it to the explicitly selected hosted database. It creates `legacy_firestore_captures` plus the queryable `legacy_officials` and `legacy_saln_records` views. The original typed values, nested items, source URLs, dates and statuses remain intact. Each source-data checksum identifies an immutable capture, and an identical import adds no rows. Different captures remain separate; filter the views by `capture_sha256` when comparing versions.

Run the generated `verify.sql` after import and require matching counts plus `source_data_matches = 1`, `capture_identity_matches = 1` and `source_is_active = 1`. This checks every stored source field, the stored capture identity and the capture selected by the runtime. `capture_metadata_matches = 1` confirms the exact same capture; it can be zero when a later capture has unchanged source data. In that case the first capture metadata remains intact. Follow the [active-source acceptance checks](ops/legacy-migration.md#copy-and-verify) before release. The SQL and database contain raw legacy data and must stay private. Public pages select only known fields from the former public interface; they never expose the raw capture. This copy does not publish new reviewed Filings or Transcriptions, copy PDF bytes, or establish a complete Firestore database backup.

Current Git-held PDFs remain until the rollback deadline and complete R2 URL/recovery verification pass. Normal file removal must preserve Git history.
