import { describe, expect, it, vi } from 'vitest';
import { ApiError, HttpClient, StaticClient } from './api.ts';
import { linesFromItems } from './pdf-text.ts';
import { href, parseRoute, type Route } from './router.ts';

describe('router', () => {
  it.each<[string, Route]>([
    ['', { name: 'home' }],
    ['#/', { name: 'home' }],
    ['#/zip/27601', { name: 'zip', zip: '27601' }],
    ['#/case/mesa-lumen-2026', { name: 'case', id: 'mesa-lumen-2026' }],
    [
      '#/case/mesa-lumen-2026/your-bill',
      { name: 'case', id: 'mesa-lumen-2026', section: 'your-bill' },
    ],
    ['#/cases', { name: 'cases' }],
    ['#/about/', { name: 'about' }],
    ['#/alerts/confirm/abc', { name: 'confirm', token: 'abc' }],
    ['#/alerts/stop/abc', { name: 'stop', token: 'abc' }],
    ['#/nope', { name: 'not-found' }],
  ])('parses %s', (hash, route) => {
    expect(parseRoute(hash)).toEqual(route);
  });

  it('round-trips every route', () => {
    const routes: Route[] = [
      { name: 'home' },
      { name: 'zip', zip: '12401' },
      { name: 'case', id: 'x', section: 'comment' },
      { name: 'confirm', token: 't-1' },
    ];
    for (const route of routes) expect(parseRoute(href(route))).toEqual(route);
  });
});

describe('linesFromItems', () => {
  it('rebuilds lines from positioned text runs', () => {
    const run = (str: string, x: number, y: number) => ({
      str,
      transform: [1, 0, 0, 1, x, y],
      hasEOL: false,
    });
    const text = linesFromItems([
      run('1,124', 500, 600),
      run('Total kWh Used', 48, 601),
      run('Cedar Hollow Electric', 48, 744),
      run('  ', 10, 10),
    ]);
    expect(text).toBe('Cedar Hollow Electric\nTotal kWh Used 1,124');
  });
});

describe('HttpClient', () => {
  const json = (status: number, body: unknown) =>
    new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

  it('turns API errors into ApiError', async () => {
    const client = new HttpClient(
      '',
      vi
        .fn<typeof fetch>()
        .mockResolvedValue(
          json(400, { error: { code: 'invalid_zip', message: 'Enter a five-digit ZIP code.' } }),
        ),
    );
    await expect(client.lookup('1')).rejects.toMatchObject({
      status: 400,
      code: 'invalid_zip',
      message: 'Enter a five-digit ZIP code.',
    });
  });

  it('reports network failures plainly', async () => {
    const client = new HttpClient(
      '',
      vi.fn<typeof fetch>().mockRejectedValue(new TypeError('fetch failed')),
    );
    await expect(client.stats()).rejects.toBeInstanceOf(ApiError);
    await expect(client.stats()).rejects.toMatchObject({ code: 'network' });
  });

  it('returns undefined for a missing case and posts JSON', async () => {
    const fetchImpl = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(json(404, { error: { code: 'not_found', message: 'x' } }))
      .mockResolvedValueOnce(json(202, { status: 'pending' }));
    const client = new HttpClient('https://api.example', fetchImpl);
    expect(await client.getCase('nope')).toBeUndefined();
    expect(await client.watch('case-1', 'a@example.org')).toEqual({ status: 'pending' });
    const [url, init] = fetchImpl.mock.calls[1]!;
    expect(url).toBe('https://api.example/api/watch');
    expect(init?.method).toBe('POST');
    expect(JSON.parse(String(init?.body))).toEqual({ caseId: 'case-1', email: 'a@example.org' });
  });
});

describe('StaticClient', () => {
  it('answers from the sample data without a server', async () => {
    const client = new StaticClient();
    expect((await client.lookup('27601')).cases[0]!.id).toBe('cedar-hollow-electric-2026');
    await expect(client.lookup('x')).rejects.toBeInstanceOf(ApiError);
    expect(await client.getCase('mesa-lumen-2026')).toBeDefined();
    expect((await client.listCases()).length).toBe(8);
    expect((await client.stats()).openCases).toBe(8);
    expect(await client.watch()).toMatchObject({ status: 'unavailable' });
    await expect(client.confirm()).rejects.toBeInstanceOf(ApiError);
    await expect(client.unsubscribe()).rejects.toBeInstanceOf(ApiError);
  });
});
