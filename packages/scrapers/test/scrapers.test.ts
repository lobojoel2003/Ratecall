import { fileURLToPath, pathToFileURL } from 'node:url';
import { describe, expect, it, vi } from 'vitest';
import {
  classifyFiling,
  fingerprint,
  isAlertWorthy,
  isAllowedByRobots,
  parseDocketDate,
  parseFeed,
  parseHtmlTable,
  parseRobots,
  PoliteFetcher,
  RobotsDisallowedError,
  scrapeDocket,
  type Fetcher,
} from '../src/index.ts';

const fixture = (name: string) =>
  pathToFileURL(fileURLToPath(new URL(`./fixtures/${name}`, import.meta.url))).toString();

const fileFetcher = new PoliteFetcher({ respectRobots: false });
const NOW = new Date('2026-12-17T12:00:00Z');

describe('classifyFiling', () => {
  it.each([
    ['Application for Adjustment of Rates and Charges', 'application'],
    ['Advice letter and direct testimony', 'application'],
    ['Proposed tariff supplement and testimony', 'application'],
    ['Direct Testimony of 14 Company Witnesses', 'testimony'],
    ['Public Staff Testimony and Exhibits', 'testimony'],
    ['Order Scheduling Hearings and Requiring Customer Notice', 'notice'],
    ['Order granting intervention to cities', 'notice'],
    ['Scoping memo and ruling', 'notice'],
    ['Transcript of Public Comment Hearing', 'hearing'],
    ['Public input hearings held', 'hearing'],
    ['Consumer statements received', 'public-comment'],
    ['Joint Petition for Approval of Settlement', 'settlement'],
    ['Stipulation and agreement', 'settlement'],
    ['Recommended Decision of Administrative Law Judge', 'recommended-decision'],
    ['Proposed Decision of ALJ Smith', 'recommended-decision'],
    ['Final Order Approving Settlement', 'order'],
    ['Order Approving Rate Increase', 'order'],
    ['Opinion and Order', 'order'],
    ['Staff information requests, set 3', 'other'],
  ])('%s → %s', (title, kind) => {
    expect(classifyFiling(title)).toBe(kind);
  });

  it('alerts only on filings that change the outcome', () => {
    expect(isAlertWorthy('order')).toBe(true);
    expect(isAlertWorthy('settlement')).toBe(true);
    expect(isAlertWorthy('recommended-decision')).toBe(true);
    expect(isAlertWorthy('testimony')).toBe(false);
  });
});

describe('parseDocketDate', () => {
  it.each([
    ['2027-01-06', '2027-01-06'],
    ['01/06/2027', '2027-01-06'],
    ['1/6/27', '2027-01-06'],
    ['Jan 6, 2027', '2027-01-06'],
    ['January 6th 2027', '2027-01-06'],
    ['6 January 2027', '2027-01-06'],
    ['Wed, 06 Jan 2027 10:00:00 -0500', '2027-01-06'],
  ])('%s', (input, expected) => {
    expect(parseDocketDate(input)).toBe(expected);
  });

  it('rejects nonsense', () => {
    expect(parseDocketDate('02/30/2027')).toBeUndefined();
    expect(parseDocketDate('soon')).toBeUndefined();
  });
});

describe('robots.txt', () => {
  const robots = `
User-agent: *
Disallow: /private
Allow: /private/public-dockets

User-agent: RatecallBot
Disallow: /search
Disallow: /*.pdf$
`;

  it('uses the group for our agent when there is one', () => {
    const rules = parseRobots(robots, 'RatecallBot/1.0 (+https://example.org)');
    expect(isAllowedByRobots(rules, '/search?q=rate')).toBe(false);
    expect(isAllowedByRobots(rules, '/private/x')).toBe(true);
    expect(isAllowedByRobots(rules, '/docs/a.pdf')).toBe(false);
    expect(isAllowedByRobots(rules, '/docs/a.pdf?download=1')).toBe(true);
  });

  it('falls back to the wildcard group, longest rule wins', () => {
    const rules = parseRobots(robots, 'OtherBot/2.0');
    expect(isAllowedByRobots(rules, '/private/x')).toBe(false);
    expect(isAllowedByRobots(rules, '/private/public-dockets/1')).toBe(true);
    expect(isAllowedByRobots(rules, '/dockets')).toBe(true);
  });
});

describe('PoliteFetcher', () => {
  function response(status: number, body = '', headers: Record<string, string> = {}) {
    return new Response(status === 304 ? null : body, { status, headers });
  }

  it('waits between requests to one host and retries server errors', async () => {
    const sleep = vi.fn(async () => undefined);
    let clock = 0;
    const fetchImpl = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(response(503))
      .mockResolvedValueOnce(response(200, 'ok', { etag: '"v1"' }))
      .mockResolvedValueOnce(response(304));
    const fetcher = new PoliteFetcher({
      fetchImpl,
      sleep,
      respectRobots: false,
      minIntervalMs: 5000,
      now: () => clock,
    });

    const first = await fetcher.fetchText('https://commission.example.gov/docket/1');
    expect(first).toMatchObject({ status: 200, body: 'ok', notModified: false });
    expect(fetchImpl).toHaveBeenCalledTimes(2);
    // One backoff after the 503, then a politeness wait before the retry.
    expect(sleep).toHaveBeenCalledWith(1000);
    expect(sleep).toHaveBeenCalledWith(5000);

    clock = 60_000;
    const second = await fetcher.fetchText('https://commission.example.gov/docket/1');
    expect(second).toMatchObject({ status: 304, body: 'ok', notModified: true });
    const headers = fetchImpl.mock.calls[2]![1]!.headers as Record<string, string>;
    expect(headers['if-none-match']).toBe('"v1"');
    expect(headers['user-agent']).toMatch(/^RatecallBot\//);
  });

  it('honours robots.txt', async () => {
    const fetchImpl = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(response(200, 'User-agent: *\nDisallow: /secret'));
    const fetcher = new PoliteFetcher({ fetchImpl, sleep: async () => undefined });
    await expect(
      fetcher.fetchText('https://commission.example.gov/secret/1'),
    ).rejects.toBeInstanceOf(RobotsDisallowedError);
  });

  it('gives up after the last attempt', async () => {
    const fetchImpl = vi.fn<typeof fetch>().mockResolvedValue(response(500));
    const fetcher = new PoliteFetcher({
      fetchImpl,
      sleep: async () => undefined,
      respectRobots: false,
      maxAttempts: 2,
    });
    await expect(fetcher.fetchText('https://commission.example.gov/x')).rejects.toThrow(/HTTP 500/);
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it('refuses other protocols', async () => {
    await expect(fileFetcher.fetchText('ftp://example.org/x')).rejects.toThrow(/protocol/);
  });
});

describe('adapters', () => {
  it('reads an RSS docket feed, dropping duplicates', async () => {
    const filings = await scrapeDocket(
      { adapter: 'rss', docket: '26AL-0347G', url: fixture('docket-feed.rss.xml') },
      { fetcher: fileFetcher, now: NOW },
    );
    expect(filings).toHaveLength(3);
    expect(filings[0]).toMatchObject({
      filedOn: '2026-12-14',
      kind: 'recommended-decision',
      filer: 'Administrative Law Judge',
      url: 'https://efiling.example.gov/documents/9001',
    });
    expect(filings.map((f) => f.kind)).toEqual(['recommended-decision', 'hearing', 'testimony']);
    expect(filings[2]!.title).toBe('Answer Testimony of Commission Staff & Exhibits');
  });

  it('reads an Atom feed', async () => {
    const filings = await scrapeDocket(
      { adapter: 'rss', docket: 'R-2026-3061275', url: fixture('docket-feed.atom.xml') },
      { fetcher: fileFetcher, now: NOW },
    );
    expect(filings.map((f) => [f.filedOn, f.kind])).toEqual([
      ['2026-12-11', 'order'],
      ['2026-12-09', 'settlement'],
    ]);
    expect(filings[1]!.url).toBe('https://puc.example.gov/docs/551.pdf');
  });

  it('reads an HTML table with selectors', async () => {
    const filings = await scrapeDocket(
      {
        adapter: 'html-table',
        docket: 'E-41, Sub 1187',
        url: fixture('docket-page.html'),
        options: {
          rowSelector: '#filings tbody tr',
          dateSelector: '.date',
          titleSelector: '.desc',
          filerSelector: '.party',
        },
      },
      { fetcher: fileFetcher, now: NOW },
    );
    expect(filings).toHaveLength(4);
    expect(filings[0]).toMatchObject({
      filedOn: '2026-12-14',
      kind: 'testimony',
      filer: 'Attorney General',
    });
    expect(filings[0]!.url).toMatch(/\/ViewFile\.aspx\?Id=7f1c$/);
    expect(filings.find((f) => f.kind === 'application')?.url).toBeUndefined();
    expect(filings.find((f) => f.filedOn === '2026-11-07')?.kind).toBe('notice');
  });

  it('resolves relative links against the page', () => {
    const rows = parseHtmlTable(
      '<ul><li><span class="d">12/01/2026</span><a class="t" href="doc/1">Order Approving Settlement</a></li></ul>',
      'https://commission.example.gov/dockets/9/',
      { rowSelector: 'li', dateSelector: '.d', titleSelector: '.t' },
    );
    expect(rows).toEqual([
      {
        title: 'Order Approving Settlement',
        filedOn: '2026-12-01',
        url: 'https://commission.example.gov/dockets/9/doc/1',
      },
    ]);
  });

  it('needs the html-table selectors', async () => {
    await expect(
      scrapeDocket(
        { adapter: 'html-table', docket: 'x', url: fixture('docket-page.html') },
        { fetcher: fileFetcher },
      ),
    ).rejects.toThrow(/rowSelector/);
  });

  it('rejects unknown adapters', async () => {
    await expect(
      scrapeDocket(
        { adapter: 'carrier-pigeon', docket: 'x', url: 'https://x.example' },
        { fetcher: fileFetcher },
      ),
    ).rejects.toThrow(/Unknown adapter/);
  });

  it('drops filings dated in the future and logs them', async () => {
    const log = vi.fn();
    const fetcher: Fetcher = {
      fetchText: async (url) => ({
        url,
        status: 200,
        notModified: false,
        body: `<rss><channel><item><title>Order Approving Settlement</title><pubDate>Mon, 01 Mar 2027 10:00:00 GMT</pubDate></item></channel></rss>`,
      }),
    };
    const filings = await scrapeDocket(
      { adapter: 'rss', docket: 'x', url: 'https://x.example/feed' },
      { fetcher, now: NOW, log },
    );
    expect(filings).toEqual([]);
    expect(log).toHaveBeenCalledWith(expect.stringMatching(/in the future/));
  });

  it('fingerprints filings stably', () => {
    const raw = { title: 'Order', filedOn: '2026-12-01', url: 'https://x.example/1' };
    expect(fingerprint('D-1', raw)).toBe(fingerprint('D-1', { ...raw, title: 'ORDER' }));
    expect(fingerprint('D-1', raw)).not.toBe(fingerprint('D-2', raw));
    expect(fingerprint('D-1', raw)).toHaveLength(32);
  });

  it('ignores feed items without a title or date', () => {
    expect(parseFeed('<rss><channel><item><title>No date</title></item></channel></rss>')).toEqual(
      [],
    );
  });
});
