#!/usr/bin/env -S npx tsx
/**
 * Try an adapter against a docket from the command line:
 *
 *   npx ratecall-scrape rss "E-41, Sub 1187" https://example.org/docket/feed.xml
 *   npx ratecall-scrape html-table 26-E-0418 file:///path/page.html '{"rowSelector":"tr", ...}'
 */
import { PoliteFetcher } from './fetcher.ts';
import { scrapeDocket } from './scrape.ts';

async function main(argv: string[]): Promise<number> {
  const [adapter, docket, url, optionsJson] = argv;
  if (!adapter || !docket || !url) {
    console.error('Usage: ratecall-scrape <adapter> <docket> <url> [options-json]');
    return 2;
  }
  const options = optionsJson ? (JSON.parse(optionsJson) as Record<string, unknown>) : undefined;
  const filings = await scrapeDocket(
    { adapter, docket, url, ...(options ? { options } : {}) },
    { fetcher: new PoliteFetcher(), log: (m) => console.error(m) },
  );
  console.log(JSON.stringify(filings, null, 2));
  return 0;
}

main(process.argv.slice(2)).then(
  (code) => process.exit(code),
  (error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  },
);
