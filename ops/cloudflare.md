# Cloudflare Workers

The site runs as one Worker (`workers/app.ts`) with the built client files as static assets. `wrangler.jsonc` holds the non-secret settings. Merging to `main` deploys, so follow the approval rule in `AGENTS.md`.

## Deploy

Use these settings in **Workers & Pages → saln-tracker-ph → Settings → Builds**.

- Root directory: repository root
- Build command: `npm run build:recovery` while the site uses saved records. Switch to `npm run build` only with the live Archive configured.
- Deploy command: `npx wrangler deploy`
- Preview command: `npx wrangler preview`
- Production branch: `main`. Other branches build previews, which use the saved public copy and need no Archive variables.

Keep the [required `previews` block](https://developers.cloudflare.com/workers/previews/configuration/) in `wrangler.jsonc` even when there are no preview bindings. The Vite plugin writes the deployable config to `build/server/wrangler.json`. Check with `npx wrangler preview` on a feature branch. A successful `wrangler deploy --dry-run` does not validate preview settings. A preview deployment may have no public URL if preview URLs are disabled.

Builds run on Node 22.19 or later. Cloudflare sets `WORKERS_CI_COMMIT_SHA`, which `/ping` reports in `x-archive-revision`.

## Reproducing the read-only site

Before merging, check the build command. Production has been serving a repository snapshot without Turso credentials. The normal `npm run build` on `main` expects Turso and will fail at request time without them. The `npm run deploy` shortcut also rebuilds in that mode.

`npm run build:recovery` packages 50 saved Legacy profiles and 134 entries. It replays the release manifests in a temporary local database, checks the release plan and published snapshot, and packages only the public projection for the 27 eligible Reviewed Archive profiles. The two sets overlap. The build stops if reviewed filings are added or the reviewed directory outgrows one page. This mode displays a saved-records notice and disables private Source Tips. It cannot show database-only changes.

To test a recovery build locally, use Node 22.19 or later and run these commands from a clean checkout.

```sh
npm ci
WORKERS_CI_COMMIT_SHA=$(git rev-parse HEAD) npm run build:recovery
npx wrangler deploy --dry-run
npx vite preview
```

From another shell, set `DEPLOYMENT_ORIGIN` to the preview origin and run the verifier. It checks the release metadata, profiles, aliases and every PDF against the checkout, including ranges across part boundaries. It downloads about 528 MiB and also tests HTTPS redirection on public HTTPS origins.

```sh
node --import tsx cloudflare/verify.ts "$DEPLOYMENT_ORIGIN" "$(git rev-parse HEAD)"
```

For a manually approved recovery release, deploy the verified output with `npx wrangler deploy` without rebuilding. Verify the production origin again after release.

## Live Archive runtime variables

Set these under **Settings → Variables and secrets**, never in the repository. The Worker reads them through `process.env` (`nodejs_compat`).

| Name | Kind | Purpose |
| --- | --- | --- |
| `ARCHIVE_ADAPTER` | variable | `turso` |
| `TURSO_DATABASE_URL` | variable | the production Archive database |
| `TURSO_AUTH_TOKEN` | secret | a read-only token |
| `ARCHIVE_STORAGE` | variable | `r2` |
| `R2_ENDPOINT`, `R2_BUCKET` | variable | the document bucket |
| `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` | secret | read-only bucket credentials |
| `SOURCE_TIPS_DATABASE_URL` | variable | the separate private database |
| `SOURCE_TIPS_AUTH_TOKEN`, `SOURCE_TIPS_RATE_LIMIT_SECRET` | secret | the private token and a key of 32 or more characters |
| `VITE_PUBLIC_POSTHOG_KEY`, `VITE_PUBLIC_POSTHOG_HOST` | build variable | analytics, read at build time |

Data changes still go through the Turso console. They need no deploy.

## Documents over 25 MiB

The React Router build hook splits PDFs over 25 MiB into 16 MiB parts under `build/client/pdf-parts/` and writes their sizes and SHA-256 digests to an index there. Only the build copies change. The Worker serves the original `/saln/` URLs (including the 2016 and 2019 Rodrigo Duterte PDFs) with byte ranges, HEAD and conditional requests. Smaller PDFs stay ordinary assets. These files require no R2 uploads.

The Worker runs before assets so HTTP requests for pages and PDFs redirect to HTTPS. Local development and loopback testing allow HTTP.

## Local

`npm run dev` runs the app in the Workers runtime. It reads variables from an ignored `.dev.vars` file (or `.env` without one), not from the shell. `npm run build` then `npx vite preview` runs the built Worker.
