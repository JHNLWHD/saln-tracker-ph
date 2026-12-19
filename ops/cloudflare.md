# Cloudflare Workers

The site runs as one Worker (`workers/app.ts`) with the built client files as static assets. `wrangler.jsonc` holds the non-secret settings. Merging to `main` deploys, so follow the approval rule in `AGENTS.md`.

## Deploy

Connect the GitHub repository to the Worker under **Workers & Pages → saln-tracker-ph → Settings → Builds**:

- Build command: `npm run build`
- Deploy command: `npx wrangler deploy`
- Production branch: `main`. Other branches build previews, which use the saved public copy and need no Archive variables.

Wrangler and the Cloudflare plugin are pinned to 4.152.0 and 1.65.0 so that the build works on Node 22.12 or later, which is what the other BetterGov Workers use. Wrangler 4.173 and later need Node 22.19, which Cloudflare's build image may not provide. Raise the pins together with a `NODE_VERSION` build variable. Cloudflare sets `WORKERS_CI_COMMIT_SHA`, which `/ping` reports in `x-archive-revision`.

Deploy by hand with `npm run deploy` after `npx wrangler login`.

## Runtime variables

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

Workers static assets accept files up to 25 MiB. `public/.assetsignore` leaves out `saln/rodrigo-duterte/2016-rodrigo-duterte.pdf` and `2019-rodrigo-duterte.pdf`, which are larger. Until they are served from R2 at their current URLs, those two addresses return 404 from the Worker.

## Local

`npm run dev` runs the app in the Workers runtime. It reads variables from an ignored `.dev.vars` file (or `.env` without one), not from the shell. `npm run build` then `npx vite preview` runs the built Worker.
