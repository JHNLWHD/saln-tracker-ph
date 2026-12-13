import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';

const origin = 'https://saln.bettergov.ph';

async function readPage(path: string) {
  const response = await fetch(origin + path, { redirect: 'error', signal: AbortSignal.timeout(30_000) });
  assert.equal(response.status, 200, `${path} returned HTTP ${response.status}`);
  return response.text();
}

// Read the public Legacy Records. CI's saved preview copy predates production corrections.
export async function auditTotals(read = readPage) {
  const html = async (path: string) => (await read(path)).replace(/<script\b[^>]*>[\s\S]*?<\/script>|<!--.*?-->/gs, '');
  const home = await html('/');
  const counts = home.match(/(\d+) profiles? · (\d+) SALN entr(?:y|ies)/);
  const paths = new Set(Array.from(home.matchAll(/href="(\/official\/[^"/?#]+)"/g), match => match[1]));
  assert.ok(counts && paths.size && paths.size === Number(counts[1]), 'Incomplete live directory');
  const gaps: string[] = [];
  let entries = 0;
  for (const path of paths) {
    const page = await html(path);
    for (const [, id, body] of page.matchAll(/<section\b[^>]*id="(legacy-entry-\d+)"[^>]*>([\s\S]*?)<\/section>/g)) {
      entries++;
      if (!/<a\b[^>]*href="[^"]+"[^>]*>View source/.test(body)) {
        assert.match(body, /No source link recorded\.|Source reference/, `Unknown source markup at ${path}#${id}`);
        continue;
      }
      const year = body.match(/(\d{4}) SALN entry/)?.[1];
      assert.ok(year, `Missing year at ${path}#${id}`);
      const missing = ['Total assets', 'Total liabilities'].filter(label => {
        const value = body.match(new RegExp(`>${label}</dt>\\s*<dd[^>]*>([^<]*)</dd>`))?.[1];
        assert.ok(value, `Cannot read ${label} at ${path}#${id}`);
        return value === 'Not recorded';
      });
      if (missing.length) gaps.push(`${path}#${id} (${year}) missing ${missing.join(' and ')}`);
    }
  }
  assert.equal(entries, Number(counts[2]), 'Live SALN entry count differs from Home');
  return { profiles: paths.size, entries, gaps };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { profiles, entries, gaps } = await auditTotals();
  console.log(`${profiles} profiles, ${entries} entries, ${gaps.length} sourced entries with missing totals`);
  for (const gap of gaps) console.error(origin + gap);
  if (gaps.length) process.exitCode = 1;
}
