import { describe, expect, it } from 'vitest';
import { demoDataset, type LookupResult, type RateCaseDetail, type Stats } from '@ratecall/core';
import { createApp } from '../src/app.ts';
import { LogMailer } from '../src/mailer.ts';
import { MemoryStore } from '../src/store/memory.ts';

const build = {
  version: '9.9.9',
  buildNumber: '42',
  commit: 'abcdef1234567',
  builtAt: '2026-12-17T00:00:00Z',
};

function setup() {
  const store = new MemoryStore(demoDataset());
  const mailer = new LogMailer(() => undefined);
  const app = createApp({
    store,
    mailer,
    publicUrl: 'https://ratecall.example',
    build,
    log: () => undefined,
  });
  return { app, store, mailer };
}

const json = async <T>(res: Response): Promise<T> => (await res.json()) as T;
type ErrorBody = { error: { code: string; message: string } };

const post = (body: unknown, headers: Record<string, string> = {}) => ({
  method: 'POST',
  headers: { 'content-type': 'application/json', ...headers },
  body: JSON.stringify(body),
});

describe('API', () => {
  it('reports health with build info', async () => {
    const { app } = setup();
    const res = await app.request('/api/health');
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      status: 'ok',
      version: '9.9.9',
      buildNumber: '42',
      commit: 'abcdef1234567',
      store: 'memory',
      mailer: 'log',
    });
    expect(res.headers.get('content-security-policy')).toContain("default-src 'self'");
    expect(res.headers.get('x-content-type-options')).toBe('nosniff');
    expect(res.headers.get('cache-control')).toBe('no-store');
  });

  it('looks up a ZIP', async () => {
    const { app } = setup();
    const res = await app.request('/api/lookup?zip=27601-1234');
    expect(res.status).toBe(200);
    const body = await json<LookupResult>(res);
    expect(body.zip).toBe('27601');
    expect(body.state).toBe('NC');
    expect(body.cases[0]!.id).toBe('cedar-hollow-electric-2026');
    expect(body.cases[0]!.commission.shortName).toBe('NCUC');
    expect(res.headers.get('cache-control')).toBe('public, max-age=300');
  });

  it('rejects a bad ZIP', async () => {
    const { app } = setup();
    const res = await app.request('/api/lookup?zip=12');
    expect(res.status).toBe(400);
    expect((await json<ErrorBody>(res)).error.code).toBe('invalid_zip');
  });

  it('returns cases, stats and 404s', async () => {
    const { app } = setup();
    expect(
      (await json<{ cases: RateCaseDetail[] }>(await app.request('/api/cases'))).cases,
    ).toHaveLength(8);
    expect((await json<Stats>(await app.request('/api/stats'))).openCases).toBe(8);
    const one = await app.request('/api/cases/mesa-lumen-2026');
    expect((await json<RateCaseDetail>(one)).utility.name).toBe('Mesa Lumen Energy');
    expect((await app.request('/api/cases/nope')).status).toBe(404);
    expect((await app.request('/api/nope')).status).toBe(404);
  });

  it('serves a calendar and a feed', async () => {
    const { app } = setup();
    const ics = await app.request('/api/cases/cedar-hollow-electric-2026/calendar.ics');
    expect(ics.headers.get('content-type')).toContain('text/calendar');
    expect(await ics.text()).toContain('BEGIN:VEVENT');
    const feed = await app.request('/api/cases/cedar-hollow-electric-2026/feed.xml');
    expect(feed.headers.get('content-type')).toContain('application/atom+xml');
    const xml = await feed.text();
    expect(xml).toContain('<feed xmlns="http://www.w3.org/2005/Atom">');
    expect(xml).toContain('Cedar Hollow Electric: Docket E-41, Sub 1187');
    expect((await app.request('/api/cases/nope/feed.xml')).status).toBe(404);
    expect((await app.request('/api/cases/nope/calendar.ics')).status).toBe(404);
  });

  it('runs the double opt-in alert flow', async () => {
    const { app, store, mailer } = setup();
    const res = await app.request(
      '/api/watch',
      post({ caseId: 'cedar-hollow-electric-2026', email: ' Person@Example.org ' }),
    );
    expect(res.status).toBe(202);
    expect(mailer.sent).toHaveLength(1);
    const mail = mailer.sent[0]!;
    expect(mail.to).toBe('person@example.org');
    expect(mail.subject).toBe('Confirm alerts for the Cedar Hollow rate case');
    const token = /#\/alerts\/confirm\/([\w-]+)/.exec(mail.text)![1]!;
    expect(await store.confirmedSubscribers('cedar-hollow-electric-2026')).toHaveLength(0);

    // Asking again does not reveal anything and resends the confirmation.
    await app.request(
      '/api/watch',
      post({ caseId: 'cedar-hollow-electric-2026', email: 'person@example.org' }),
    );
    expect(mailer.sent).toHaveLength(2);
    expect(mailer.sent[1]!.text).toContain(token);

    const redirect = await app.request(`/api/watch/confirm?token=${token}`);
    expect(redirect.status).toBe(303);
    expect(redirect.headers.get('location')).toBe(`/#/alerts/confirm/${token}`);

    const confirm = await app.request('/api/watch/confirm', post({ token }));
    expect(await confirm.json()).toEqual({
      status: 'confirmed',
      caseId: 'cedar-hollow-electric-2026',
    });
    expect(await store.confirmedSubscribers('cedar-hollow-electric-2026')).toHaveLength(1);

    // Once confirmed, a repeat request sends nothing.
    await app.request(
      '/api/watch',
      post({ caseId: 'cedar-hollow-electric-2026', email: 'person@example.org' }),
    );
    expect(mailer.sent).toHaveLength(2);

    // One-click unsubscribe as mail clients send it (RFC 8058).
    const stop = await app.request(`/api/watch/unsubscribe?token=${token}`, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: 'List-Unsubscribe=One-Click',
    });
    expect(await stop.json()).toEqual({
      status: 'unsubscribed',
      caseId: 'cedar-hollow-electric-2026',
    });
    expect(await store.confirmedSubscribers('cedar-hollow-electric-2026')).toHaveLength(0);
    expect((await app.request('/api/watch/unsubscribe?token=x')).status).toBe(303);
  });

  it('validates alert requests', async () => {
    const { app } = setup();
    expect(
      (
        await app.request(
          '/api/watch',
          post({ caseId: 'cedar-hollow-electric-2026', email: 'nope' }),
        )
      ).status,
    ).toBe(400);
    expect(
      (await app.request('/api/watch', post({ caseId: 'missing-case', email: 'a@example.org' })))
        .status,
    ).toBe(404);
    expect((await app.request('/api/watch', { method: 'POST', body: 'not json' })).status).toBe(
      400,
    );
    expect((await app.request('/api/watch/confirm', post({ token: 'short' }))).status).toBe(400);
    expect((await app.request('/api/watch/confirm', post({ token: 'x'.repeat(32) }))).status).toBe(
      404,
    );
    expect(
      (await app.request('/api/watch/unsubscribe', post({ token: 'y'.repeat(32) }))).status,
    ).toBe(404);
  });

  it('rate-limits alert sign-ups', async () => {
    const { app } = setup();
    const statuses: number[] = [];
    for (let i = 0; i < 7; i += 1) {
      const res = await app.request(
        '/api/watch',
        post({ caseId: 'cedar-hollow-electric-2026', email: `p${i}@example.org` }),
      );
      statuses.push(res.status);
    }
    expect(statuses.slice(0, 5).every((s) => s === 202)).toBe(true);
    expect(statuses.at(-1)).toBe(429);
  });

  it('explains itself at / when the web app is not built', async () => {
    const { app } = setup();
    expect(await (await app.request('/')).text()).toMatch(/Ratecall API 9\.9\.9/);
  });
});
