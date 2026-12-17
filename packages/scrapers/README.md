# @ratecall/scrapers

Polite scrapers that read rate case dockets from state utility commission e-filing
systems. Part of [Ratecall](https://github.com/lobojoel2003/Ratecall), licensed
separately under the **Apache License 2.0** so anyone can reuse them.

## What is here

| Module               | Does                                                                       |
| -------------------- | -------------------------------------------------------------------------- |
| `PoliteFetcher`      | One request per host every 5 s, robots.txt, ETag / Last-Modified, backoff  |
| `rss` adapter        | RSS 2.0 and Atom feeds of a docket                                         |
| `html-table` adapter | Docket pages that list filings in a table or list, read with CSS selectors |
| `parseDocketDate`    | `01/06/2027`, `Jan 6, 2027`, `6 January 2027`, RFC 2822 and ISO dates      |
| `classifyFiling`     | Tells applications, testimony, notices, settlements and orders apart       |
| `scrapeDocket`       | Runs an adapter, then classifies, fingerprints and de-duplicates filings   |

## Use

```ts
import { PoliteFetcher, scrapeDocket, isAlertWorthy } from '@ratecall/scrapers';

const filings = await scrapeDocket(
  {
    adapter: 'html-table',
    docket: 'E-41, Sub 1187',
    url: 'https://commission.example.gov/dockets/E-41-1187',
    options: {
      rowSelector: '#filings tbody tr',
      dateSelector: '.date',
      titleSelector: '.desc',
      filerSelector: '.party',
    },
  },
  { fetcher: new PoliteFetcher() },
);

const news = filings.filter((f) => isAlertWorthy(f.kind)); // settlements, decisions, orders
```

Or from the command line:

```bash
npx tsx src/cli.ts rss 26AL-0347G https://commission.example.gov/dockets/26AL-0347G/feed.xml
```

## Writing an adapter

An adapter reads one docket and returns raw rows; classification, fingerprints and
de-duplication are shared:

```ts
export const myStateAdapter: Adapter = {
  id: 'my-state',
  description: 'Docket search results on the My State PSC e-filing site',
  async read(source, ctx) {
    const page = await ctx.fetcher.fetchText(source.url);
    return parseRows(page.body); // [{ title, filedOn: 'YYYY-MM-DD', filer?, url? }]
  },
};
```

Register it in `src/scrape.ts` and test it against a saved page in `test/fixtures`.
Be a good guest on public servers: always go through `ctx.fetcher`, do not
parallelise requests to one host, and never log in or bypass access controls.

## License

Apache-2.0. See [LICENSE](LICENSE).
