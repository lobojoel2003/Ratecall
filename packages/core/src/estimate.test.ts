import { describe, expect, it } from 'vitest';
import { demoDataset } from './demo-data.ts';
import {
  driversTotal,
  energyCharge,
  estimateBillImpact,
  matchTariff,
  monthlyBill,
  normalizeToMonthly,
  residentialTariff,
  typicalImpact,
} from './estimate.ts';
import type { RateCase, Tariff } from './types.ts';

const tiered: Tariff = {
  rateClass: 'R-1',
  label: 'Residential',
  aliases: ['Residential Basic'],
  unit: 'kWh',
  typicalMonthlyUsage: 1050,
  current: {
    customerCharge: 13,
    blocks: [
      { upTo: 1000, rate: 0.115 },
      { upTo: null, rate: 0.138 },
    ],
  },
  proposed: {
    customerCharge: 20,
    blocks: [
      { upTo: 1000, rate: 0.118 },
      { upTo: null, rate: 0.142 },
    ],
  },
};

describe('energyCharge', () => {
  it('prices usage across blocks', () => {
    expect(energyCharge(tiered.current, 1050)).toBeCloseTo(1000 * 0.115 + 50 * 0.138, 6);
  });

  it('charges nothing for zero or invalid usage', () => {
    expect(energyCharge(tiered.current, 0)).toBe(0);
    expect(energyCharge(tiered.current, -5)).toBe(0);
    expect(energyCharge(tiered.current, Number.NaN)).toBe(0);
  });

  it('bills usage beyond the last finite block at its price', () => {
    const capped = { customerCharge: 0, blocks: [{ upTo: 100, rate: 0.5 }] };
    expect(energyCharge(capped, 150)).toBeCloseTo(75, 6);
  });
});

describe('monthlyBill', () => {
  it('adds the customer charge and riders', () => {
    const schedule = { customerCharge: 10, blocks: [{ upTo: null, rate: 0.1 }], riderPercent: 10 };
    expect(monthlyBill(schedule, 100)).toBe(22);
  });
});

describe('estimateBillImpact', () => {
  it('computes the change for a household', () => {
    const impact = estimateBillImpact(tiered, 1050);
    expect(impact.current).toBe(134.9);
    expect(impact.proposed).toBe(145.1);
    expect(impact.monthlyChange).toBe(10.2);
    expect(impact.annualChange).toBe(122.4);
    expect(impact.percentChange).toBe(7.6);
    expect(impact.fixedChargeChange).toBe(7);
  });

  it('shows small users hit hardest by a higher fixed charge', () => {
    const small = estimateBillImpact(tiered, 300);
    const large = estimateBillImpact(tiered, 2000);
    expect(small.percentChange!).toBeGreaterThan(large.percentChange!);
  });

  it('returns null percent when the current bill is zero', () => {
    const free: Tariff = {
      ...tiered,
      current: { customerCharge: 0, blocks: [{ upTo: null, rate: 0 }] },
    };
    expect(estimateBillImpact(free, 0).percentChange).toBeNull();
  });
});

describe('normalizeToMonthly', () => {
  it('scales a 33-day bill down to an average month', () => {
    expect(normalizeToMonthly(1100, 33)).toBeCloseTo(1014.6, 1);
  });

  it('leaves implausible billing periods alone', () => {
    expect(normalizeToMonthly(900, 90)).toBe(900);
    expect(normalizeToMonthly(900)).toBe(900);
  });
});

describe('with the sample dataset', () => {
  const { cases } = demoDataset(new Date('2026-12-17T12:00:00Z'));
  const cedar = cases.find((c) => c.id === 'cedar-hollow-electric-2026')!;

  it('every case has drivers that add up to the request', () => {
    for (const rateCase of cases) {
      expect(driversTotal(rateCase), rateCase.id).toBe(rateCase.requestedIncreaseUsd);
    }
  });

  it('every case raises the typical residential bill', () => {
    for (const rateCase of cases) {
      expect(typicalImpact(rateCase)!.monthlyChange, rateCase.id).toBeGreaterThan(0);
    }
  });

  it('gives the headline number for the typical home', () => {
    expect(typicalImpact(cedar)).toMatchObject({ monthlyChange: 16.5, current: 132 });
  });

  it('finds the residential tariff', () => {
    expect(residentialTariff(cedar)?.rateClass).toBe('RS');
  });

  it('matches bill rate class text to tariffs', () => {
    expect(matchTariff(cedar, 'Rate: Small General Service (SGS)')?.rateClass).toBe('SGS');
    expect(matchTariff(cedar, 'Schedule RS - Residential')?.rateClass).toBe('RS');
    expect(matchTariff(cedar, 'SGS')?.rateClass).toBe('SGS');
    expect(matchTariff(cedar, 'something unknown')?.rateClass).toBe('RS');
    expect(matchTariff(cedar, undefined)?.rateClass).toBe('RS');
  });

  it('falls back to the first tariff when none is residential', () => {
    const commercialOnly: RateCase = { ...cedar, tariffs: [cedar.tariffs[1]!] };
    expect(residentialTariff(commercialOnly)?.rateClass).toBe('SGS');
  });
});
