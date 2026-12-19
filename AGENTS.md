# SALN Tracker PH

A public archive of the asset declarations (SALNs) of Philippine public officials, live at https://saln.bettergov.ph. Legacy Records include appointed officials; the Reviewed Archive admits only people with a Verified Tenure in an included elected office. It shows what officials declared and the source evidence. It stays neutral: it makes no claim about real wealth, compliance or wrongdoing.

React Router 7 (SSR) on Cloudflare Workers, Drizzle over Turso/libSQL for metadata, and object storage (R2 or local disk) for documents.

## Two data sets, one site

Most confusion here comes from mixing these up. Settle which one a task concerns before editing.

| | Legacy Records | Reviewed Archive |
| --- | --- | --- |
| Shown at | `/`, `/official/:slug` (the default) | the same pages and `/people` with `?view=reviewed`, plus `/documents/*` and `/data/*` |
| Source | an as-is copy of the old Firebase data | reviewed manifests, such as those in `data/reviewed/` |
| Code | `app/db/legacy.server.ts`, `app/components/LegacyRecords.tsx` | `app/db/people.server.ts` and the modules it uses, read through the `Archive` interface in `app/archive/types.ts`; manifest importers in `app/db/` are called by `scripts/` |
| Rule | preserve every value exactly | publish only what cited evidence supports |

Reviewed data can also appear without `?view=reviewed`: on a profile with no matching Legacy Record, on `/people` with any filter besides `q`, and on `/` when the database has no legacy copy.

A legacy value becomes a reviewed fact only through source review and a manifest.

## Run and verify

Preview the default pages with saved data and no credentials:

```bash
printf 'ARCHIVE_ENVIRONMENT=preview\nARCHIVE_ADAPTER=local\n' > .dev.vars
npm run dev
```

The dev server runs in the Workers runtime, which reads settings from `.dev.vars` (or `.env` when there is no `.dev.vars`), not from the shell. Both files are ignored by Git.

The reviewed view is always empty in that mode. To see reviewed data, run against a local database instead, using the README's "Local reviewed Archive" steps. With the `.env.example` settings, the app reads the shared hosted database.

- One test file: `node --import tsx --test tests/directory.test.ts`
- Done means `npm test`, `npm run typecheck` and `npm run build` all pass. CI runs the same three.
- Database tests run real migrations on a temporary `file:` database. Follow that pattern instead of mocking the Archive.

## Rules the code won't tell you

**Reading data**
- Public reads of reviewed rows go through `app/db/projection.ts`, which applies Editorial Corrections, Verified Tenure and eligibility. A query that skips it shows uncorrected data, and nothing fails.
- Use `readArchiveTransaction` for multi-query reads. Drizzle's libSQL driver otherwise opens a write transaction, and the runtime token is read-only.
- Query with `db.select()`, joins and `sql`, rather than `db.query.*`.

**Showing data**
- Missing stays missing: show an absent total or date as unknown, never as zero or a guess. Keep partial dates (`2024`, `2024-05`) at their original precision.
- Keep advocacy (`#OpenSALN`) in its own labeled areas, away from records.
- Default pages use plain SALN wording, with no migration labels or data-mode switch.

**Changing data**
- An applied manifest is immutable. Correct published metadata with a new `correction` manifest, and change identity links with an `identities` manifest. Source checksums, file bytes and storage keys cannot be corrected.
- After `npm run db:generate`, write the matching `drizzle/NNNN_down.sql` by hand. When a migration rebuilds a table, copy `rowid` explicitly, because replay depends on insertion order.
- Add new files under `public/data/<version>/` and keep existing versions unchanged. Keep the PDFs in `public/saln/` at their current URLs.
- Source Tips (`app/db/source-tips.server.ts`) are private and can hold contact details. They live in their own database, outside the `Archive` interface. Keep them out of public pages, snapshots, manifests, logs, analytics and Git. See `ops/source-tips.md`.
- Raw captures, database dumps and credentials stay in the ignored `.data/` and `.env`. This repository is public.

## Ask the user first

- **Merging to `main`:** it deploys to production. `curl -sI https://saln.bettergov.ph/ping` shows the live commit in `x-archive-revision`.
- **Writing to any hosted database or bucket**, including migrations and imports. Local `file:` databases are free to use.
- **Deleting legacy data, Git-held PDFs or Firestore data.**

## Where to look

- **Before naming things or changing behavior**, read the glossary in `CONTEXT.md` and follow `docs/agents/domain.md`. It maps each task to its code, tests and architecture decisions.
- **Before staging, release, recovery or import work**, read the matching guide in `ops/`.
- **For product scope**, read `docs/codex-redesign-brief.md`. Use it for scope and evidence rules only. Its visual, migration, environment and release sections are history; the README's "Design System" section describes the current design.
- **When documents disagree**, current tests and code win, then the README, then the newest dated decision. Tell the user about the conflict.

## Agent skills

### Issue tracker

Issues live in this repository's GitHub Issues. See `docs/agents/issue-tracker.md`.

### Triage labels

Use the five default triage labels. See `docs/agents/triage-labels.md`.

### Domain docs

This is a single-context repository using root `CONTEXT.md` and `docs/adr/`. See `docs/agents/domain.md`.

### Pull request base

Base new branches and pull requests on `main` unless the user specifies another base.
