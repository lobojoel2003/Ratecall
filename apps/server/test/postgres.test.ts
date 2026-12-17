import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { demoDataset, type RateCase } from '@ratecall/core';
import { migrate } from '../src/db/migrate.ts';
import { seed } from '../src/db/seed.ts';
import { importZipCsv } from '../src/import-zips.ts';
import { LogMailer } from '../src/mailer.ts';
import { caseFileSchema } from '../src/schema.ts';
import { PostgresStore, zipPrefixes } from '../src/store/postgres.ts';
import { watchOnce } from '../src/watcher.ts';

const url = process.env.TEST_DATABASE_URL;
const root = (path: string) => fileURLToPath(new URL(`../../../${path}`, import.meta.url));

describe('zipPrefixes', () => {
  it('lists every prefix of a ZIP', () => {
    expect(zipPrefixes('27601')).toEqual(['2', '27', '276', '2760', '27601']);
  });
});

// These run against a real Postgres when TEST_DATABASE_URL is set (CI sets it).
describe.skipIf(!url)('PostgresStore', () => {
  let store: PostgresStore;

  beforeAll(async () => {
    const admin = new pg.Client({ connectionString: url });
    await admin.connect();
    await admin.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
    await admin.end();
    const applied = await migrate(url!, () => undefined);
    expect(applied).toContain('001_initial.sql');
    expect(await migrate(url!, () => undefined)).toEqual([]);
    store = PostgresStore.connect(url!);
    await seed(store, demoDataset());
  });

  afterAll(async () => {
    await store?.close();
  });

  it('looks up a ZIP with the same answer as the memory store', async () => {
    const result = (await store.lookupZip('27601'))!;
    expect(result.state).toBe('NC');
    expect(result.utilities.map((u) => u.id)).toEqual(['cedar-hollow-electric']);
    const detail = result.cases[0]!;
    expect(detail.id).toBe('cedar-hollow-electric-2026');
    expect(detail.requestedIncreaseUsd).toBe(612_000_000);
    expect(detail.requestedPercent).toBe(12.4);
    expect(detail.filedOn).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(detail.commentDeadline).toMatch(/Z$/);
    expect(detail.tariffs[0]!.current.customerCharge).toBe(14);
    expect(detail.filings.length).toBe(5);
    expect(detail.commission.shortName).toBe('NCUC');
    expect(await store.lookupZip('99501')).toMatchObject({ state: 'AK', cases: [], utilities: [] });
    expect(await store.lookupZip('nope')).toBeUndefined();
  });

  it('lists cases and stats', async () => {
    expect(await store.listCases()).toHaveLength(8);
    expect(await store.stats()).toMatchObject({
      openCases: 8,
      states: 7,
      requestedUsd: 3_027_000_000,
    });
    expect(await store.getCase('missing')).toBeUndefined();
  });

  it('upserts cases idempotently', async () => {
    const before = (await store.getCase('mesa-lumen-2026'))!;
    const { utility: _u, commission: _c, filings: _f, ...rateCase } = before;
    await store.upsertCase({ ...(rateCase as RateCase), title: 'Updated title' });
    expect((await store.getCase('mesa-lumen-2026'))!.title).toBe('Updated title');
    expect(await store.listCases()).toHaveLength(8);
  });

  it('manages subscriptions', async () => {
    const a = await store.createSubscription(
      'mesa-lumen-2026',
      'Someone@Example.org',
      'token-aaaaaaaaaaaaaaaaaaaa',
    );
    const again = await store.createSubscription(
      'mesa-lumen-2026',
      'someone@example.org',
      'token-bbbbbbbbbbbbbbbbbbbb',
    );
    expect(again.id).toBe(a.id);
    expect(again.token).toBe('token-aaaaaaaaaaaaaaaaaaaa');
    expect(await store.confirmedSubscribers('mesa-lumen-2026')).toHaveLength(0);
    expect((await store.confirmSubscription(a.token))!.confirmedAt).toBeDefined();
    expect(await store.confirmedSubscribers('mesa-lumen-2026')).toHaveLength(1);
    expect(await store.confirmSubscription('unknown-token-000000000')).toBeUndefined();
    await store.unsubscribe(a.token);
    expect(await store.confirmedSubscribers('mesa-lumen-2026')).toHaveLength(0);
    // After unsubscribing, the same address can sign up again.
    const fresh = await store.createSubscription(
      'mesa-lumen-2026',
      'someone@example.org',
      'token-cccccccccccccccccccc',
    );
    expect(fresh.id).not.toBe(a.id);
  });

  it('watches a docket end to end', async () => {
    const mailer = new LogMailer(() => undefined);
    const source = await store.addSource('front-range-ember-2026', {
      adapter: 'rss',
      docket: '26AL-0347G',
      url: new URL(
        '../../../packages/scrapers/test/fixtures/docket-feed.rss.xml',
        import.meta.url,
      ).toString(),
    });
    expect(source.id).toBeGreaterThan(0);
    const sub = await store.createSubscription(
      'front-range-ember-2026',
      'watcher@example.org',
      'token-dddddddddddddddddddd',
    );
    await store.confirmSubscription(sub.token);

    const options = { store, mailer, publicUrl: 'https://ratecall.example', log: () => undefined };
    const baseline = await watchOnce(options);
    expect(baseline).toMatchObject({ sources: 1, newFilings: 3, alertsSent: 0, errors: [] });
    expect(await watchOnce(options)).toMatchObject({ newFilings: 0, alertsSent: 0 });

    const order = (
      await store.saveScrapedFilings('front-range-ember-2026', [
        {
          docket: '26AL-0347G',
          title: 'Decision and Order',
          filedOn: '2027-01-20',
          kind: 'order',
          fingerprint: 'f'.repeat(32),
        },
      ])
    )[0]!;
    expect(await store.recordNotification(sub.id, order.id)).toBe(true);
    expect(await store.recordNotification(sub.id, order.id)).toBe(false);
    await store.setCaseStatus('front-range-ember-2026', 'decided');
    expect((await store.getCase('front-range-ember-2026'))!.status).toBe('decided');
    // Decided cases are no longer watched.
    expect(await store.listSources()).toHaveLength(0);
  });

  it('imports a curated case file and the OpenEI ZIP CSV', async () => {
    const file = caseFileSchema.parse(
      JSON.parse(await readFile(root('data/cases/example.json'), 'utf8')),
    );
    await seed(store, {
      utilities: file.utilities,
      serviceAreas: file.serviceAreas,
      cases: file.cases as RateCase[],
      filings: file.filings,
    });
    const report = await importZipCsv(store, root('data/zips/sample.csv'), () => undefined);
    expect(report).toMatchObject({ rows: 4, utilities: 2, skipped: 1 });
    const madison = (await store.lookupZip('53703'))!;
    expect(madison.utilities.map((u) => u.id)).toEqual(['example-river-power']);
    expect(madison.cases[0]!.docketNumber).toBe('EXAMPLE-UR-101');
    const lakeside = (await store.lookupZip('53901'))!;
    expect(lakeside.utilities.map((u) => u.name).sort()).toEqual([
      'Example River Power',
      'Lakeside Electric Cooperative, Inc.',
    ]);
  });
});
