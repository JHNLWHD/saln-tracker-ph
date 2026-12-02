# Saved public data for local previews

`legacy-public-2026-10-18.json` is the exact public snapshot used by the previous visual preview and the regression baseline in `tests/fixtures/`. Its 49 profiles, 129 SALN entries and 629 amounts retain the saved public values dated 18 October 2026. See the [baseline provenance](../../tests/fixtures/README.md). It contains no private submissions, raw SDK fields or credentials.

The existing Home and profile loaders serve these records only when `ARCHIVE_ENVIRONMENT=preview` and `ARCHIVE_ADAPTER=local`. Each read returns an independent copy. Branch names and Netlify deploy contexts are not restricted. Turso and other environments retain their existing data paths.

This is a saved visual preview, not a live data migration or a current source review. It does not populate the reviewed Archive or configure the private Source Tip queue. Original PDFs retain their existing `/saln/...` paths. No database import, object upload or production configuration is performed by loading this data.
