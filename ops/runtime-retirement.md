# Runtime and Git-held document retirement

This PR prepares the redesigned Turso runtime and can merge with the redesign stack. Merging this code does not delete Firebase data or Git-held PDFs. Keep the previous production revision available for rollback. Production deployment remains a separate action; document removal still requires the checks below.

The public app now uses Turso by default, requires a named database and has no Firebase fallback. The Firebase runtime adapter, browser initialization, legacy presentation types, Firestore migration writer and deployment configuration/commands are removed. The two Firebase SDK packages remain **development-only** for the explicit operator capture and its integrity tests. That read-only historical capture lives under `scripts/`, has no import path from `app/`, and preserves the unresolved database-wide audit in #56. It is not a production runtime dependency or a metadata write path.

Before deployment, verify the built public server/client contain no Firebase modules or calls. Record the previous production revision and the rollback deadline in the deployment report. Repeat build, typecheck, tests, route checks and browser network observation after deploying the accepted cleanup SHA. Removing code does not delete Firestore data; any remote deletion is a separate user decision.

## Document removal plan

Copy the [template](../data/release/document-retirement.example.json) to a private ignored file. Supply the successful production reference, expired rollback deadline, recovery commit containing exact document bytes, current production commit/snapshot, and **one reviewed Source Document mapping for every tracked legacy PDF**.

Run `npm run archive:verify-retirement -- <private-record.json> <production-origin>`. The verifier is read-only. It requires complete tracked-file coverage, exact current/Git-history checksums, a matching public snapshot mapping, a one-hop stable URL and the exact canonical document bytes. The stable URL must route to the document endpoint rather than serve the old static file. If the live static file still takes precedence, establish and verify a scoped Netlify redirect to the reviewed canonical route during the approved cutover; never force a wildcard mapping or bypass review. Confirm the production runtime is actually using the named R2 resource through the deployment report.

Run it from the actual repository root. Ambient `GIT_*` variables cannot redirect the recovery history or file coverage checks. Verification does not refresh the Git index. A successful plan is evidence for a separately approved removal operation; it does not grant permission to remove files.

Only after every check passes, use `git rm -- <verified-paths>` in the approved cleanup branch. Commit the normal deletion; do not rewrite history. Re-run the verifier before removing files, then check production URLs and checksums again after deployment. Keep the recovery commit and locked recovery artifacts. The command prints a removal plan and never deletes a file itself.

The present baseline has **zero approved legacy PDF/R2 mappings**. All 51 original PDFs remain tracked. Summary tables in `public/saln/summaries/` and redacted filings in `public/saln/redacted/` have separate catalogs and stay outside the legacy removal plan. Removal of the original PDFs is deferred maintenance, not a condition for merging the redesign or displaying the migrated data. The live final production report follows deployment.
