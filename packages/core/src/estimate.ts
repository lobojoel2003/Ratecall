import type { RateCase, RateSchedule, Tariff } from './types.ts';

/** Average days in a month, used to turn a bill's usage into a monthly figure. */
export const DAYS_PER_MONTH = 365.25 / 12;

/** Cost of the energy part of a bill under block pricing. */
export function energyCharge(schedule: RateSchedule, usage: number): number {
  if (!Number.isFinite(usage) || usage <= 0) return 0;
  let remaining = usage;
  let floor = 0;
  let total = 0;
  for (const block of schedule.blocks) {
    if (remaining <= 0) break;
    const size = block.upTo === null ? remaining : Math.max(0, block.upTo - floor);
    const used = Math.min(remaining, size);
    total += used * block.rate;
    remaining -= used;
    if (block.upTo !== null) floor = block.upTo;
  }
  // Usage beyond the last finite block is billed at the last block's price.
  if (remaining > 0) {
    const last = schedule.blocks.at(-1);
    if (last) total += remaining * last.rate;
  }
  return total;
}

/** A full monthly bill for `usage` units under a schedule. */
export function monthlyBill(schedule: RateSchedule, usage: number): number {
  const base = schedule.customerCharge + energyCharge(schedule, usage);
  const rider = schedule.riderPercent ? base * (schedule.riderPercent / 100) : 0;
  return round2(base + rider);
}

export interface BillImpact {
  usage: number;
  current: number;
  proposed: number;
  monthlyChange: number;
  annualChange: number;
  /** Percent change on the bill; `null` when the current bill is zero. */
  percentChange: number | null;
  /** How much of the monthly change comes from the fixed customer charge. */
  fixedChargeChange: number;
}

/** What a tariff change does to a bill with a given monthly usage. */
export function estimateBillImpact(tariff: Tariff, monthlyUsage: number): BillImpact {
  const usage = Math.max(0, monthlyUsage);
  const current = monthlyBill(tariff.current, usage);
  const proposed = monthlyBill(tariff.proposed, usage);
  const monthlyChange = round2(proposed - current);
  return {
    usage,
    current,
    proposed,
    monthlyChange,
    annualChange: round2(monthlyChange * 12),
    percentChange: current > 0 ? round1((monthlyChange / current) * 100) : null,
    fixedChargeChange: round2(tariff.proposed.customerCharge - tariff.current.customerCharge),
  };
}

/** The residential tariff of a case: the class most households are on. */
export function residentialTariff(rateCase: RateCase): Tariff | undefined {
  return (
    rateCase.tariffs.find((t) => /resid/i.test(t.label) || /resid/i.test(t.rateClass)) ??
    rateCase.tariffs[0]
  );
}

/** The bill impact for the utility's own "typical home". */
export function typicalImpact(rateCase: RateCase): BillImpact | undefined {
  const tariff = residentialTariff(rateCase);
  return tariff ? estimateBillImpact(tariff, tariff.typicalMonthlyUsage) : undefined;
}

/**
 * Converts usage printed on a bill to a monthly figure. Bills cover anything
 * from 27 to 35 days, so a 33-day bill overstates a month by about 8%.
 */
export function normalizeToMonthly(usage: number, billingDays?: number): number {
  if (!billingDays || billingDays < 20 || billingDays > 40) return usage;
  return round1((usage * DAYS_PER_MONTH) / billingDays);
}

function normalizeClass(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/**
 * Picks the tariff in a case that matches the rate class printed on a bill.
 * Bills say things like "Rate: Residential Service (RS)" or "SC1 - Residential";
 * we compare against each tariff's code, label and aliases.
 */
export function matchTariff(rateCase: RateCase, rateClassText?: string): Tariff | undefined {
  if (!rateClassText) return residentialTariff(rateCase);
  const needle = normalizeClass(rateClassText);
  const compact = needle.replace(/\s+/g, '');
  let best: { tariff: Tariff; score: number } | undefined;
  for (const tariff of rateCase.tariffs) {
    const names = [tariff.rateClass, tariff.label, ...tariff.aliases].map(normalizeClass);
    let score = 0;
    for (const name of names) {
      if (!name) continue;
      const nameCompact = name.replace(/\s+/g, '');
      if (needle === name || compact === nameCompact) score = Math.max(score, 100);
      else if (new RegExp(`\\b${escapeRegExp(name)}\\b`).test(needle)) {
        score = Math.max(score, 50 + name.length);
      } else if (nameCompact.length >= 2 && compact.includes(nameCompact)) {
        score = Math.max(score, 20 + nameCompact.length);
      }
    }
    if (score > 0 && (!best || score > best.score)) best = { tariff, score };
  }
  return best?.tariff ?? residentialTariff(rateCase);
}

/** Total of the cost drivers, which should equal the request. */
export function driversTotal(rateCase: RateCase): number {
  return rateCase.drivers.reduce((sum, d) => sum + d.amountUsd, 0);
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}
