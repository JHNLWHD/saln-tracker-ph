# SALN Tracker PH redesign brief

**Baseline:** Confirmed by the user on 2026-08-29 after the decision frontier resolved through Q74. This brief records the original reviewed-Archive design; later implementation instructions supersede its original planning gate.

**Status, 2026-12-12:** Use this brief for product scope and evidence rules. These parts are history, not instructions:

- Visual direction: see the README's "Design System" section.
- Migration from Firebase, and Environments, backups, and release gates: the redesign was released to `main` on 2026-12-08, and new work branches from `main`.
- The legacy labels named below: the default pages now use ordinary SALN wording without a label.

**Historical update, 2026-10-18:** The user requested the redesign and complete as-is migration. Existing records and files remain visible without editorial approval. The label is **Original tracker data**. Original values and URLs remain intact; reviewed records stay separate. This supersedes earlier migration/display gates.

**Historical update, 2026-10-03:** The user approved displaying all preserved legacy profiles, SALN entries and original totals as **Legacy—awaiting review**. The default view reads the preserved Turso copy; the reviewed Archive remains a separate view under the evidence rules below. See [ADR 0011](adr/0011-show-preserved-legacy-records-with-review-labels.md).

## Product promise and boundary

SALN Tracker PH is an English-first, localization-ready public archive for finding and inspecting Statements of Assets, Liabilities and Net Worth associated with people who hold or held included elected offices in the Philippines. It presents declared information and source evidence without claiming to verify real-world wealth, infer wrongdoing, or determine compliance.

Included offices are:

- President and Vice President
- Senators
- District and party-list representatives
- Governors and vice governors
- Provincial board members
- City and municipal mayors and vice mayors
- City and municipal councilors

Barangay and Sangguniang Kabataan offices are excluded. The archive is not a database of every public official and will not add appointed offices merely because their SALNs are available.

The archive has no earliest reporting-date cutoff and does not claim a complete historical roster or a complete run of Filings. Absence is stated as `No SALN currently in the archive`, never as evidence that someone failed to file or was non-compliant.

Neutral records stay visually and editorially separate from advocacy and contribution areas. The `#OpenSALN` and `#PublicSALNNow` labels belong only in those advocacy areas. SOCE data, other external datasets, anomaly detection, red flags, automated comparisons, and allegations are out of scope.

## Eligibility and public-office evidence

A Person is archive-eligible after at least one Verified Tenure in an included Elected Office. The Tenure may have begun through election, succession, substitution, or appointment to a vacancy. Once eligible, trustworthy SALNs from before, during, or after that elected Tenure may enter the Archive, including SALNs filed while the Person served in an appointed role.

One attributable public article that explicitly identifies the Person and included Elected Office is sufficient to verify a Tenure. An official source is preferred but not required. Anonymous posts and unsupported social-media claims remain Source Tips. Only the identity, office, and date precision established by the evidence may be recorded, and the evidence citation and type are public.

When attributable sources conflict, all citations remain visible and only the contested facts are marked `Disputed`. If the included Office itself is disputed and is the Person's sole eligibility basis, that Person is excluded from public directories, search, and coverage counts until the conflict is resolved; stable legacy URLs remain available.

Legacy Records, including profiles without a Verified Tenure in an included Elected Office, appear on the default pages and in their search. They do not enter reviewed Archive directories or coverage counts. Existing profile and document URLs remain available for link continuity without implying reviewed Archive inclusion.

Current-officeholder displays are manually reviewed Roster Snapshots labeled `Verified as of [date]`; the product does not claim live synchronization with government rosters.

## Domain and evidence model

- A Person is independent of their names, URL slugs, Offices, and Tenures.
- Canonical Name, exact Filer Name, and Name Variants are preserved separately and are searchable.
- Name similarity never merges records automatically. An Identity Match is explicit and reviewed; old IDs and slugs survive as redirects after a merge.
- An Office is a durable public position that exists independently of its holder. Only a Verified Tenure in an included Elected Office confers archive eligibility; a Tenure is one Person's actual interval in an Office, while an Electoral Term is the legally scheduled mandate.
- Senate President and Speaker are concurrent Chamber Leadership Offices and do not replace Senate or House membership Tenures.
- Every Tenure records its Assumption Method and Constituency.
- Jurisdictions are typed entities with separate geographic and administrative relationships rather than one rigid parent tree.
- Reporting Date, Execution Date, Receipt Date, Official Release Date, Acquisition Date, and Archive Publication Date are distinct. Unknown values remain unknown and partial precision is preserved.
- `Latest Filing` is ordered by Reporting Date. `Recently Added` is ordered by Archive Publication Date.

A Filing is a distinct declaration. A Source Document is a particular acquired file that evidences a Filing and is authoritative over project-maintained Transcriptions. Every distinct Filing is preserved; a same-year record never silently overwrites another. Exact duplicate Source Documents may be grouped by checksum, while amendment or supersession links require source evidence.

Source evidence is presented in this order:

1. Official download or formally released copy
2. Preserved copy with known government origin and fidelity
3. Secondary Report, clearly separated from the Filing
4. Unverified Submission, kept outside public evidence until reviewed

A trustworthy Source Document may be published after its filer, reporting period, and provenance are established. Transcription is progressive:

- `Document only`
- `Summary totals`
- `Full itemization`

Phase one implements document metadata and manually reviewed summary totals only. Normalized full-itemization tables and tooling are deferred until a real reviewed itemization workflow exists. A Declared Financial Summary contains total assets, total liabilities, and declared net worth; it is not called a “total SALN.”

Reviewed Secondary Reports appear only under `Related reporting - not a SALN filing` on eligible Person profiles. They never become Filings, close Archive Gaps, supply declared totals, or contribute to Archive counts.

## Public experience

The homepage contains:

1. Compact archive identity and navigation
2. Prominent Person search
3. Current President and Vice President
4. All current senators, identifying the Senate President
5. Current Speaker of the House
6. Links to the House and LGU directory
7. Recently added Source Documents
8. A separate advocacy and source-contribution area

Homepage rows show the latest reviewed Declared Financial Summary and archive-document count. Where no reviewed totals exist, the interface says so rather than rendering zero or implying a value.

A Person profile contains canonical and variant names, current and previous included Tenures with evidence, SALNs grouped by reporting period, provenance, document availability, Transcription Level, reviewed totals, and open/download actions. A declared-net-worth timeline appears only when at least two Summary Transcriptions have been reviewed; the source-document table remains primary and missing years are never interpolated.

Global search returns People using canonical names, Filer Names, Name Variants, Offices, Constituencies, and Jurisdictions, with reporting year available as a filter. It does not index PDF text, article prose, or financial amounts, and Turso native indexes/full-text search are sufficient initially.

House and LGU browsing uses one URL-addressable directory with Office, Jurisdiction, current/former, and document-availability filters. Thousands of bespoke locality pages are deferred until demonstrated demand.

## Visual direction

The interface is light-first and archival: warm off-white and white surfaces, dark ink typography, restrained Philippine blue and red accents, editorial serif headings, readable sans-serif navigation and tabular text, square or subtly rounded geometry, and thin rules rather than floating cards.

Document evidence is the dominant visual material. There are no portraits for now, gradients, glass effects, decorative pills, stock art, generic metric-card grids, or hover-scale decoration. Advocacy areas may be visually bolder than record pages.

## Runtime architecture

- Keep React 18, React Router 7 framework mode, Vite, TypeScript, Tailwind, SSR, and Netlify.
- Store relational metadata and Transcriptions in Turso/libSQL.
- Store production PDFs and scans in Cloudflare R2 Standard, not Git.
- Use Drizzle for schema and migrations.
- Query through Drizzle's SQL-like query builder: `db.select().from(...)`, explicit joins, filters, CTEs, and the typed `sql` escape hatch when needed. Do not use the `db.query.*` relational query API.
- Use Turso indexes and full-text search without a separate search service.
- Use a remote serverless database connection, not an embedded replica on Netlify's ephemeral filesystem.
- Keep Turso and R2 behind one archive module so routes and presentation do not depend directly on vendor clients.

Source Documents use checksum-addressed, non-overwritable R2 keys and remain openly downloadable. Existing `/official/:slug` and `/saln/...pdf` URLs stay stable through redirects or routing. Public metadata includes document checksums; an R2 custom domain is optional and not a launch dependency.

The public Git repository contains application code, schema, migrations, reviewed metadata manifests, and generated metadata/checksum snapshots, but not production document binaries. Expected initial infrastructure cost is near zero within provider free tiers, not a permanent cost guarantee.

## Editorial workflow and public data

Start with one idempotent CLI importer and no browser administration interface. It validates a reviewed manifest, resolves explicit identity mappings, verifies checksums, detects duplicates, uploads missing R2 objects, writes Turso transactionally, reconciles the result, and performs no work on an identical rerun.

Every published metadata change enters through a reviewed manifest committed to the public repository. Private Source Tip contact details are never included. Turso is the runtime database rather than a second editorial authority. Direct production edits are prohibited.

After a manifest reaches production it is immutable. An Editorial Correction is a new manifest that identifies the affected record and explains the change. The current interface shows corrected reviewed data while Git history and Public Data Snapshots preserve the correction trail. Source Documents and distinct Filings are never rewritten as corrections.

Each production release publishes one versioned JSON metadata snapshot plus a Source Document checksum manifest containing only public reviewed records. A public database API and duplicate CSV export are deferred until demonstrated demand.

Source Tips accept a source URL, explanation, and optional contact information. They require no account and accept no direct file upload. Reviewers acquire, hash, and attribute candidate documents themselves before publication.

## Migration from Firebase

Perform one verified cutover rather than dual writing:

1. Preserve a complete Firestore export as a legacy audit artifact.
2. Re-evaluate identities, Tenures, dates, provenance, document relationships, and financial values under the new model.
3. Discard the generic `submitted` status, and do not grandfather old labels, inferred dates, provenance, or values as reviewed facts.
4. Treat acquired PDFs as `Document only` until totals are manually compared with the source.
5. Convert external news pages into Secondary Reports rather than Filings.
6. Acquire, hash, and attribute government-hosted files before treating them as Source Documents.
7. Import and reconcile canonical data in the staging Turso database and R2 bucket.
8. Preserve legacy profile and PDF URLs, switch application reads to the archive module, and verify that no Firebase runtime calls remain.
9. Keep Firestore untouched only for the short rollback window, then remove Firebase from the runtime.

Staging may show fewer totals than the current interface; evidence fidelity takes precedence over apparent continuity.

## Environments, backups, and release gates

Create a persistent `develop` branch for Netlify branch deployments. It uses separate staging Turso and R2 resources with branch-specific secrets and never receives production write credentials. Netlify builds do not mutate either environment automatically; migrations and imports are deliberate release operations.

The first `develop` preview and first production release cover the President, Vice President, all current senators, and the Speaker, plus every acquired Source Document for those eligible People that passes the minimum evidence review. Re-reviewing the entire legacy export does not block this release.

Promotion from `develop` to `main` stops unless all of these pass:

- Build and TypeScript checks
- Schema migration against an empty staging database
- First import followed by a no-op rerun
- Reconciliation of expected IDs, counts, relationships, and checksums
- Legacy profile and PDF URL checks
- Manual homepage, search, directory, Person profile, Related Reporting, and document review
- Verification that the runtime performs no Firebase calls
- Explicit user approval

Production R2 objects use an indefinite bucket lock. Every production import creates pre-import and post-import Turso SQL dumps in a locked backup bucket. A second-provider mirror is deferred until scale or risk justifies it.

Rollout after the initial release proceeds in this order:

1. Complete House of Representatives
2. Governors, vice governors, and provincial board members
3. City mayors, vice mayors, and councilors
4. Municipal mayors, vice mayors, and councilors

Trustworthy historical SALNs may be added during every phase.

## Explicitly deferred

- Browser admin UI and multi-editor workflow
- Full-itemization schema and editor
- PDF-text, article-text, or financial-amount search
- Separate search vendor
- Public database API and CSV export
- Automated government-roster synchronization
- User accounts and direct Source Tip file uploads
- Portrait sourcing
- Secondary storage provider

## Confirmation gate

The decision frontier is empty, and the user confirmed this shared understanding on 2026-08-29. The implementation sequence is documented separately.
