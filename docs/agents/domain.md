# Domain Docs

This is a single-context repository.

Before engineering work:

- Read the root [glossary](../../CONTEXT.md).
- Use the [ADR index](../adr/README.md) to find the decisions for the task.
- Use the glossary's canonical vocabulary in tickets, tests, and code.
- Surface conflicts with an ADR instead of silently overriding it.
- Discover additional paths with `rg --files app tests docs` before reading them.

## Implementation entry points

For product scope and evidence rules, read the [redesign brief](../codex-redesign-brief.md). The
[implementation plan](../codex-redesign-implementation-plan.md) records the original
delivery sequence; use the checkout and issue/PR status to determine remaining work.
Tests live in `tests/`.

| Task | Start here | Focused tests |
| --- | --- | --- |
| Select the reviewed Archive adapter or trace database access | [Adapter selection](../../app/archive/archive.server.ts), [local adapter](../../app/archive/local.ts), [database connection](../../app/db/client.server.ts), [database Archive](../../app/db/people.server.ts) | [Adapter boundary](../../tests/archive-adapter.test.ts), [Person Archive](../../tests/person-archive.test.ts) |
| Display preserved Legacy Records | [Legacy database reads](../../app/db/legacy.server.ts), [Legacy views](../../app/components/LegacyRecords.tsx) | [Legacy display](../../tests/legacy-display.test.ts), [Legacy copy](../../tests/legacy-copy.test.ts) |
| Change a reviewed Person profile | [Person route](../../app/routes/official.$slug.tsx), [Person profile](../../app/components/PersonProfile.tsx), [reviewed records](../../app/db/people.server.ts) | [Profile rendering](../../tests/person-profile.test.ts), [Person Archive](../../tests/person-archive.test.ts) |
| Change directory filters or eligibility | [Directory route](../../app/routes/people.tsx), [database directory](../../app/db/directory.server.ts), [Public Projection](../../app/db/projection.ts), [directory filters](../../app/archive/directory.ts) | [Directory behavior](../../tests/directory.test.ts), [Identity rules](../../tests/identities.test.ts) |
| Publish reviewed metadata | [Reviewed manifests](../../app/db/manifests.server.ts), [schema](../../app/db/schema.ts) | [Manifest publication](../../tests/manifests.test.ts), [Editorial Corrections](../../tests/corrections.test.ts) |
| Store or serve a Source Document | [Object storage](../../app/storage/objects.server.ts), [document route](../../app/routes/documents.$sha256.ts) | [Storage](../../tests/document-storage.test.ts), [Document responses](../../tests/document-route.test.ts) |
| Receive private Source Tips | [Source Tip route](../../app/routes/source-tip.tsx), [private queue](../../app/db/source-tips.server.ts), [operator guide](../../ops/source-tips.md) | [Source Tips](../../tests/source-tips.test.ts) |
| Change shared styles or components | [Design tokens](../../app/design/tokens.ts), [component styles](../../app/app.css), [reference page](../../app/routes/design.tsx) | [UI foundation](../../tests/ui-foundation.test.ts) |
| Export a Public Data Snapshot | [Snapshot export](../../app/archive/snapshot.server.ts), [public data route](../../app/routes/data.$file.ts) | [Export](../../tests/snapshot-export.test.ts), [Public snapshot](../../tests/public-snapshot.test.ts) |
