import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { rehearseStageOne } from '../scripts/verify-release';
import { readArchiveTransaction } from '../app/db/client.server';
import { directorySearchFields } from '../app/db/directory.server';
import { createDbArchive } from '../app/db/people.server';
import { directoryFilters } from '../app/archive/directory';
import release from '../data/release/public-snapshot.json';
import plan from '../data/release/stage-one.json';

// Project the verified metadata through the same SQL as the live archive. Keep
// correlated office, location and tenure tests together, even for dual offices.
async function project() {
  let output: object | undefined;
  const { expectation, artifacts } = await rehearseStageOne({}, undefined, async db => {
    const archive = createDbArchive(db);
    const filters = directoryFilters(new URLSearchParams());
    const directory = await archive.browsePeople(filters);
    assert.equal(directory.rows.length, directory.total, 'Extend the recovery index before adding more pages');
    const matches: Record<string, string[]> = {};
    for (const office of ['', ...directory.offices.map(row => row.id)]) {
      for (const jurisdiction of ['', ...directory.jurisdictions.map(row => row.id)]) {
        for (const tenure of ['', 'current', 'former'] as const) {
          const result = await archive.browsePeople({ ...filters, office, jurisdiction, tenure });
          matches[JSON.stringify([office, jurisdiction, tenure])] = result.rows.map(row => row.id);
        }
      }
    }
    const candidates = await readArchiveTransaction(db, tx => directorySearchFields(tx));
    const search = Object.fromEntries(candidates.map(({ id, fields }) => [
      id, JSON.parse(fields).flat(Infinity).filter((value: unknown) => typeof value === 'string'),
    ]));
    output = { directory, matches, search, home: await archive.readHome(), people: await archive.listPeople() };
  });
  assert.deepEqual(expectation, plan.expected);
  assert.equal(artifacts.snapshotJson, await readFile(`public/data/${release.version}/archive.json`, 'utf8'));
  assert.equal(artifacts.snapshot.data.filings.length, 0, 'Reviewed filings require the live adapter and document storage');
  assert.ok(output);
  await mkdir('.data', { recursive: true });
  await writeFile('.data/saln.generated.json', JSON.stringify({ ...output, aliases: artifacts.snapshot.data.personAliases }));
}

await project();
