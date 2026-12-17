import { readdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { demoDataset } from '@ratecall/core';
import { loadConfig } from '../src/config.ts';
import { alertEmail, confirmationEmail } from '../src/emails.ts';
import { importZipCsv, parseCsvLine, shortNameFor, utilityIdFor } from '../src/import-zips.ts';
import { RateLimiter } from '../src/rate-limit.ts';
import { caseFileSchema, rateCaseSchema } from '../src/schema.ts';
import { MemoryStore } from '../src/store/memory.ts';
import { findCase } from '@ratecall/core';

const dataDir = fileURLToPath(new URL('../../../data/', import.meta.url));

describe('curated case files', () => {
  it('every file in data/cases is valid', async () => {
    const files = (await readdir(`${dataDir}cases`)).filter((f) => f.endsWith('.json'));
    expect(files.length).toBeGreaterThan(0);
    for (const file of files) {
      const parsed = caseFileSchema.safeParse(
        JSON.parse(await readFile(`${dataDir}cases/${file}`, 'utf8')),
      );
      expect(parsed.success, `${file}: ${parsed.error?.message}`).toBe(true);
    }
  });

  it('the sample dataset satisfies the same schema', () => {
    const data = demoDataset();
    expect(caseFileSchema.safeParse({ ...data, sources: [] }).success).toBe(true);
  });

  it('catches drivers that do not add up and unknown case ids', () => {
    const data = demoDataset();
    const broken = {
      ...data,
      cases: [{ ...data.cases[0]!, requestedIncreaseUsd: 1 }],
      filings: [{ ...data.filings[0]!, caseId: 'not-a-case' }],
    };
    const result = caseFileSchema.safeParse(broken);
    expect(result.success).toBe(false);
    const messages = result.error!.issues.map((i) => i.message).join('\n');
    expect(messages).toMatch(/Drivers add up to/);
    expect(messages).toMatch(/Unknown case not-a-case/);
  });

  it('rejects malformed dates', () => {
    const data = demoDataset();
    expect(rateCaseSchema.safeParse({ ...data.cases[0], filedOn: '12/01/2026' }).success).toBe(
      false,
    );
  });
});

describe('ZIP CSV import', () => {
  it('parses quoted fields', () => {
    expect(parseCsvLine('1,"Lakeside, Inc.","say ""hi""",x')).toEqual([
      '1',
      'Lakeside, Inc.',
      'say "hi"',
      'x',
    ]);
  });

  it('shortens legal names', () => {
    expect(shortNameFor('Lakeside Electric Cooperative, Inc.')).toBe(
      'Lakeside Electric Cooperative',
    );
    expect(shortNameFor('Example River Power Co.')).toBe('Example River Power');
    expect(shortNameFor('Co.')).toBe('Co.');
  });

  it('makes stable utility ids', () => {
    expect(utilityIdFor('Example River Power Co. & Light', 12)).toBe(
      'example-river-power-co-and-light-eia12',
    );
  });

  it('imports into a store, merging rows per utility', async () => {
    const store = new MemoryStore();
    const report = await importZipCsv(store, `${dataDir}zips/sample.csv`, () => undefined);
    expect(report).toEqual({ rows: 4, utilities: 2, serviceAreas: 3, skipped: 1 });
    const result = (await store.lookupZip('53704'))!;
    expect(result.utilities[0]).toMatchObject({
      name: 'Example River Power Co.',
      shortName: 'Example River Power',
      eiaId: 99901,
    });
  });
});

describe('emails', () => {
  const detail = findCase(demoDataset(), 'cedar-hollow-electric-2026')!;

  it('escapes HTML and includes plain text', () => {
    const mail = confirmationEmail(
      detail,
      'a@example.org',
      'https://ratecall.example/#/alerts/confirm/t"<x>',
    );
    expect(mail.text).toContain('https://ratecall.example/#/alerts/confirm/t"<x>');
    expect(mail.html).toContain('t&quot;&lt;x&gt;');
    expect(mail.html).not.toContain('t"<x>');
  });

  it('builds alert mail with one-click unsubscribe headers', () => {
    const mail = alertEmail(
      detail,
      {
        id: 'f1',
        caseId: detail.id,
        filedOn: '2027-02-01',
        title: 'Order approving settlement',
        kind: 'order',
        url: 'https://doc.example/1',
      },
      'a@example.org',
      {
        caseUrl: 'https://ratecall.example/#/case/x',
        unsubscribeUrl: 'https://ratecall.example/api/watch/unsubscribe?token=t',
      },
    );
    expect(mail.subject).toBe('The commission issued an order: Cedar Hollow rate case');
    expect(mail.headers).toEqual({
      'List-Unsubscribe': '<https://ratecall.example/api/watch/unsubscribe?token=t>',
      'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
    });
    expect(mail.text).toContain('Read the document: https://doc.example/1');
  });
});

describe('config and limits', () => {
  it('reads the environment with safe defaults', () => {
    expect(loadConfig({})).toMatchObject({
      port: 8787,
      publicUrl: 'http://localhost:8787',
      demo: true,
      watchIntervalMinutes: 60,
    });
    const config = loadConfig({
      PORT: '9000',
      PUBLIC_URL: 'https://ratecall.example/',
      RATECALL_DEMO: 'false',
      WATCH_INTERVAL_MINUTES: '1',
      DATABASE_URL: 'postgres://x',
      TRUST_PROXY: 'yes',
    });
    expect(config).toMatchObject({
      port: 9000,
      publicUrl: 'https://ratecall.example',
      demo: false,
      watchIntervalMinutes: 5,
      databaseUrl: 'postgres://x',
      trustProxy: true,
    });
  });

  it('limits per key within a window', () => {
    let now = 0;
    const limiter = new RateLimiter(2, 1000, () => now);
    expect([limiter.take('a'), limiter.take('a'), limiter.take('a'), limiter.take('b')]).toEqual([
      true,
      true,
      false,
      true,
    ]);
    now = 1000;
    expect(limiter.take('a')).toBe(true);
  });
});
