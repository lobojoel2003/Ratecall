import { describe, expect, it } from 'vitest';
import { demoDataset } from '@ratecall/core';
import type { DocketFiling } from '@ratecall/scrapers';
import { LogMailer } from '../src/mailer.ts';
import { MemoryStore } from '../src/store/memory.ts';
import { watchOnce } from '../src/watcher.ts';

const CASE = 'front-range-ember-2026';

function filing(title: string, kind: DocketFiling['kind'], filedOn: string): DocketFiling {
  return {
    docket: '26AL-0347G',
    title,
    kind,
    filedOn,
    fingerprint: `${kind}-${filedOn}-${title.length}`,
  };
}

describe('watchOnce', () => {
  it('records a baseline, then alerts confirmed subscribers once per filing', async () => {
    const store = new MemoryStore(demoDataset());
    const mailer = new LogMailer(() => undefined);
    await store.addSource(CASE, {
      adapter: 'rss',
      docket: '26AL-0347G',
      url: 'https://x.example/feed',
    });

    const confirmed = await store.createSubscription(
      CASE,
      'yes@example.org',
      'tok-confirmed-0000000000',
    );
    await store.confirmSubscription(confirmed.token);
    await store.createSubscription(CASE, 'pending@example.org', 'tok-pending-00000000000');

    let docket = [filing('Answer testimony of staff', 'testimony', '2026-09-01')];
    const scrape = async () => docket;
    const options = {
      store,
      mailer,
      publicUrl: 'https://ratecall.example',
      scrape,
      log: () => undefined,
    };

    const baseline = await watchOnce(options);
    expect(baseline).toMatchObject({ sources: 1, newFilings: 1, alertsSent: 0, errors: [] });

    docket = [
      ...docket,
      filing('Exhibit list', 'testimony', '2026-12-10'),
      filing(
        'Recommended decision approving a $61 million increase',
        'recommended-decision',
        '2026-12-14',
      ),
    ];
    const second = await watchOnce(options);
    expect(second).toMatchObject({ newFilings: 2, alertsSent: 1 });
    expect(mailer.sent).toHaveLength(1);
    const mail = mailer.sent[0]!;
    expect(mail.to).toBe('yes@example.org');
    expect(mail.subject).toBe('A judge recommended a decision: Ember Gas rate case');
    expect(mail.headers?.['List-Unsubscribe']).toBe(
      '<https://ratecall.example/api/watch/unsubscribe?token=tok-confirmed-0000000000>',
    );
    expect((await store.getCase(CASE))!.status).toBe('awaiting-decision');

    // Nothing new: nothing sent.
    expect(await watchOnce(options)).toMatchObject({ newFilings: 0, alertsSent: 0 });

    docket = [
      ...docket,
      filing('Decision and Order granting a $64 million increase', 'order', '2027-01-20'),
    ];
    expect(await watchOnce(options)).toMatchObject({ newFilings: 1, alertsSent: 1 });
    expect(mailer.sent.at(-1)!.subject).toBe('The commission issued an order: Ember Gas rate case');
    expect((await store.getCase(CASE))!.status).toBe('decided');
  });

  it('reports scraper errors and keeps going', async () => {
    const store = new MemoryStore(demoDataset());
    await store.addSource(CASE, { adapter: 'rss', docket: 'a', url: 'https://a.example/feed' });
    await store.addSource('mesa-lumen-2026', {
      adapter: 'rss',
      docket: 'b',
      url: 'https://b.example/feed',
    });
    const report = await watchOnce({
      store,
      mailer: new LogMailer(() => undefined),
      publicUrl: 'https://ratecall.example',
      log: () => undefined,
      scrape: async (source) => {
        if (source.url.includes('a.example')) throw new Error('HTTP 503');
        return [];
      },
    });
    expect(report.sources).toBe(2);
    expect(report.errors).toEqual([
      { caseId: CASE, url: 'https://a.example/feed', error: 'HTTP 503' },
    ]);
  });
});
