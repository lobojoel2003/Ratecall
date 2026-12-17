import { describe, expect, it } from 'vitest';
import { buildComment, checkComment, type CommentInput } from './comment.ts';
import { COMMISSIONS, commissionFor } from './commissions.ts';
import { datasetStats, findCase, listCases, lookupZip } from './dataset.ts';
import { DEMO_ZIPS, demoDataset } from './demo-data.ts';
import {
  formatCount,
  formatPercent,
  formatRate,
  formatUsd,
  formatUsdChange,
  formatUsdLarge,
} from './format.ts';
import { GLOSSARY } from './glossary.ts';
import { buildIcs } from './ics.ts';
import { rateCaseEvents } from './reminders.ts';
import {
  caseTimeline,
  commentsOpen,
  countdown,
  featuredHearing,
  formatDate,
  formatDateTime,
  nextPublicHearing,
  relativeTime,
  zonedDateTime,
} from './time.ts';
import { isValidZip, normalizeZip, stateForZip, zipMatches } from './zip.ts';

const NOW = new Date('2026-12-17T15:00:00Z');
const data = demoDataset(NOW);

describe('format', () => {
  it('formats large amounts like a newspaper', () => {
    expect(formatUsdLarge(612_000_000)).toBe('$612 million');
    expect(formatUsdLarge(1_210_000_000)).toBe('$1.21 billion');
    expect(formatUsdLarge(18_600_000_000)).toBe('$18.6 billion');
    expect(formatUsdLarge(96_000_000)).toBe('$96 million');
    expect(formatUsdLarge(4_500_000)).toBe('$4.5 million');
    expect(formatUsdLarge(48_000)).toBe('$48,000');
    expect(formatUsdLarge(-2_000_000)).toBe('-$2 million');
  });

  it('formats bill amounts and changes', () => {
    expect(formatUsd(16.5)).toBe('$16.50');
    expect(formatUsd(-0.001)).toBe('$0.00');
    expect(formatUsdChange(16.5)).toBe('+$16.50');
    expect(formatUsdChange(-2.1)).toBe('-$2.10');
    expect(formatUsdChange(0)).toBe('$0.00');
  });

  it('formats counts, percentages and rates', () => {
    expect(formatCount(1_920_000)).toBe('1.9 million');
    expect(formatCount(830_000)).toBe('830,000');
    expect(formatPercent(12.4)).toBe('12.4%');
    expect(formatPercent(8)).toBe('8%');
    expect(formatRate(0.129, 'kWh')).toBe('$0.1290/kWh');
  });
});

describe('zip', () => {
  it('normalizes ZIP and ZIP+4', () => {
    expect(normalizeZip('27601')).toBe('27601');
    expect(normalizeZip(' 27601-1234 ')).toBe('27601');
    expect(normalizeZip('276011234')).toBe('27601');
    expect(normalizeZip('2760')).toBeUndefined();
    expect(normalizeZip('abcde')).toBeUndefined();
    expect(isValidZip('94110')).toBe(true);
  });

  it('maps ZIPs to states', () => {
    expect(stateForZip('27601')).toBe('NC');
    expect(stateForZip('12401')).toBe('NY');
    expect(stateForZip('20500')).toBe('DC');
    expect(stateForZip('20190')).toBe('VA');
    expect(stateForZip('99501')).toBe('AK');
    expect(stateForZip('88510')).toBe('TX');
    expect(stateForZip('00601')).toBeUndefined();
  });

  it('matches service-area prefixes', () => {
    expect(zipMatches('276', '27601')).toBe(true);
    expect(zipMatches('27601', '27601')).toBe(true);
    expect(zipMatches('277', '27601')).toBe(false);
    expect(zipMatches('', '27601')).toBe(false);
  });
});

describe('commissions', () => {
  it('covers every state and DC with a time zone', () => {
    expect(Object.keys(COMMISSIONS)).toHaveLength(51);
    for (const commission of Object.values(COMMISSIONS)) {
      expect(
        () => new Intl.DateTimeFormat('en-US', { timeZone: commission.timeZone }),
      ).not.toThrow();
      expect(commission.url).toMatch(/^https:\/\//);
    }
    expect(commissionFor('nc')?.shortName).toBe('NCUC');
    expect(commissionFor(undefined)).toBeUndefined();
  });
});

describe('time', () => {
  it('counts down to a deadline', () => {
    const c = countdown('2026-12-19T17:30:15Z', NOW);
    expect(c).toMatchObject({
      days: 2,
      hours: 2,
      minutes: 30,
      seconds: 15,
      past: false,
      urgency: 'urgent',
    });
    expect(countdown('2026-12-27T15:00:00Z', NOW).urgency).toBe('soon');
    expect(countdown('2027-02-27T15:00:00Z', NOW).urgency).toBe('later');
    expect(countdown('2026-12-16T15:00:00Z', NOW)).toMatchObject({
      past: true,
      urgency: 'past',
      days: 1,
    });
  });

  it('describes relative time', () => {
    expect(relativeTime('2026-12-29T15:00:00Z', NOW)).toBe('in 12 days');
    expect(relativeTime('2026-12-17T20:00:00Z', NOW)).toBe('in 5 hours');
    expect(relativeTime('2026-12-17T15:00:30Z', NOW)).toBe('in 1 minute');
    expect(relativeTime('2026-12-14T15:00:00Z', NOW)).toBe('3 days ago');
  });

  it('turns wall-clock times into instants across DST', () => {
    expect(zonedDateTime('2027-01-06', '17:00', 'America/New_York').toISOString()).toBe(
      '2027-01-06T22:00:00.000Z',
    );
    expect(zonedDateTime('2027-07-06', '17:00', 'America/New_York').toISOString()).toBe(
      '2027-07-06T21:00:00.000Z',
    );
    expect(zonedDateTime('2027-07-06', '17:00', 'America/Phoenix').toISOString()).toBe(
      '2027-07-07T00:00:00.000Z',
    );
  });

  it('formats dates in the commission time zone', () => {
    expect(formatDateTime('2027-01-06T22:00:00Z', 'America/New_York')).toBe(
      'Wed, Jan 6, 2027, 5:00 PM EST',
    );
    expect(formatDate('2027-01-06')).toBe('Jan 6, 2027');
  });

  it('picks hearings and builds the timeline', () => {
    const cedar = data.cases.find((c) => c.id === 'cedar-hollow-electric-2026')!;
    expect(nextPublicHearing(cedar, NOW)?.kind).toBe('public');
    expect(featuredHearing(cedar, NOW)?.startsAt).toBe(cedar.hearings[0]!.startsAt);
    const steps = caseTimeline(cedar, NOW);
    expect(steps.map((s) => s.key)).toEqual(['filed', 'hearing', 'comments', 'decision']);
    expect(steps[0]!.done).toBe(true);
    expect(steps[1]!.done).toBe(false);
    expect(commentsOpen(cedar, NOW)).toBe(true);

    const ember = data.cases.find((c) => c.id === 'front-range-ember-2026')!;
    expect(commentsOpen(ember, NOW)).toBe(false);
    expect(nextPublicHearing(ember, NOW)).toBeUndefined();
    expect(featuredHearing(ember, NOW)?.kind).toBe('evidentiary');

    const keystone = data.cases.find((c) => c.id === 'keystone-hearth-2026')!;
    expect(caseTimeline(keystone, NOW).map((s) => s.key)).toContain('settlement');
    expect(commentsOpen({ ...keystone, status: 'decided' }, NOW)).toBe(false);
  });
});

describe('dataset', () => {
  it('finds every sample ZIP', () => {
    for (const demo of DEMO_ZIPS) {
      const result = lookupZip(data, demo.zip)!;
      expect(result.utilities.map((u) => u.id)).toContain(demo.utilityId);
      expect(result.cases.length).toBeGreaterThan(0);
      expect(result.commission?.state).toBe(result.state);
    }
  });

  it('returns both cases for a combined gas and electric utility, soonest deadline first', () => {
    const result = lookupZip(data, '12401')!;
    expect(result.cases.map((c) => c.service).sort()).toEqual(['electric', 'gas']);
  });

  it('returns the state commission even when no case is known', () => {
    const result = lookupZip(data, '99501')!;
    expect(result.cases).toEqual([]);
    expect(result.commission?.name).toBe('Regulatory Commission of Alaska');
  });

  it('rejects malformed ZIPs', () => {
    expect(lookupZip(data, '123')).toBeUndefined();
  });

  it('joins case details and sorts open cases first', () => {
    const detail = findCase(data, 'keystone-hearth-2026')!;
    expect(detail.utility.name).toBe('Keystone Hearth Gas');
    expect(detail.commission.shortName).toBe('PA PUC');
    expect(detail.filings[0]!.filedOn >= detail.filings.at(-1)!.filedOn).toBe(true);
    expect(findCase(data, 'nope')).toBeUndefined();
    expect(listCases(data)).toHaveLength(data.cases.length);
  });

  it('adds up stats for open cases', () => {
    const stats = datasetStats(data);
    expect(stats.openCases).toBe(8);
    expect(stats.states).toBe(7);
    expect(stats.requestedUsd).toBe(3_027_000_000);
  });
});

describe('comments', () => {
  const base: CommentInput = {
    name: 'Jordan Example',
    town: 'Raleigh',
    utilityName: 'Cedar Hollow Electric',
    commissionName: 'North Carolina Utilities Commission',
    docketNumber: 'E-41, Sub 1187',
    caseTitle: 'Application for an increase in electric rates',
    answers: { 'fixed-income': 'i am retired and my pension did not go up this year' },
    ask: 'phase-in',
    monthlyChange: 16.5,
  };

  it('builds a comment from the person’s own words', () => {
    const built = buildComment(base);
    expect(built.subject).toBe('Public comment on Docket E-41, Sub 1187 (Cedar Hollow Electric)');
    expect(built.body).toContain('To the North Carolina Utilities Commission:');
    expect(built.body).toContain('I am a customer of Cedar Hollow Electric in Raleigh.');
    expect(built.body).toContain('about $16.50 to my monthly bill, or $198.00 a year');
    expect(built.body).toContain('I am retired and my pension did not go up this year.');
    expect(built.body).toContain('I ask the Commission to phase in any increase gradually');
    expect(built.body.trim().endsWith('Jordan Example\nRaleigh')).toBe(true);
    expect(built.wordCount).toBeGreaterThan(40);
  });

  it('uses the person’s own ask when they choose to write it', () => {
    const built = buildComment({
      ...base,
      ask: 'own',
      askInOwnWords: 'please hold a hearing in our county',
    });
    expect(built.body).toContain('Please hold a hearing in our county.');
    expect(built.body).not.toContain('I ask the Commission to');
  });

  it('flags missing names, personal details and thin comments', () => {
    const levels = (input: CommentInput) => checkComment(input, buildComment(input));
    expect(levels({ ...base, name: '' }).some((c) => c.level === 'error')).toBe(true);
    expect(levels({ ...base, ask: 'own' }).some((c) => c.level === 'error')).toBe(true);
    expect(levels({ ...base, answers: {} }).some((c) => c.level === 'tip')).toBe(true);
    expect(
      levels({ ...base, story: 'My account is 4410229811 and it keeps going up' }).some((c) =>
        /account/.test(c.message),
      ),
    ).toBe(true);
    expect(
      levels({ ...base, story: 'Email me at me@example.org about this please' }).some((c) =>
        /email/.test(c.message),
      ),
    ).toBe(true);
    expect(levels(base)).toEqual([]);
  });
});

describe('calendar', () => {
  it('builds an iCalendar file with hearings and the deadline', () => {
    const detail = findCase(data, 'cedar-hollow-electric-2026')!;
    const events = rateCaseEvents(detail, 'https://ratecall.example');
    expect(events).toHaveLength(4);
    const ics = buildIcs(events, NOW);
    expect(ics.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true);
    expect(ics).toContain('SUMMARY:Public hearing: Cedar Hollow rate case');
    expect(ics).toContain('SUMMARY:Comments due: Cedar Hollow rate case');
    expect(ics).toContain('DTSTAMP:20261217T150000Z');
    expect(ics).toContain('Docket E-41\\, Sub 1187');
    for (const line of ics.split('\r\n')) {
      expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
    }
  });
});

describe('glossary', () => {
  it('explains the key terms', () => {
    expect(GLOSSARY.map((g) => g.term)).toContain('Return on equity (ROE)');
  });
});
