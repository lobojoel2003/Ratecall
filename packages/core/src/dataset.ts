import { commissionFor } from './commissions.ts';
import type { Dataset } from './demo-data.ts';
import { isOpen } from './time.ts';
import type { LookupResult, RateCase, RateCaseDetail, Stats } from './types.ts';
import { normalizeZip, stateForZip, zipMatches } from './zip.ts';

/** Joins a case with its utility, commission and filings. */
export function toDetail(dataset: Dataset, rateCase: RateCase): RateCaseDetail | undefined {
  const utility = dataset.utilities.find((u) => u.id === rateCase.utilityId);
  const commission = commissionFor(rateCase.state);
  if (!utility || !commission) return undefined;
  const filings = dataset.filings
    .filter((f) => f.caseId === rateCase.id)
    .sort((a, b) => b.filedOn.localeCompare(a.filedOn));
  return { ...rateCase, utility, commission, filings };
}

export function findCase(dataset: Dataset, id: string): RateCaseDetail | undefined {
  const rateCase = dataset.cases.find((c) => c.id === id);
  return rateCase ? toDetail(dataset, rateCase) : undefined;
}

/** Orders cases so the most pressing deadline comes first. */
export function byUrgency(a: RateCase, b: RateCase): number {
  const openA = isOpen(a) ? 0 : 1;
  const openB = isOpen(b) ? 0 : 1;
  if (openA !== openB) return openA - openB;
  const da = a.commentDeadline ? Date.parse(a.commentDeadline) : Number.POSITIVE_INFINITY;
  const db = b.commentDeadline ? Date.parse(b.commentDeadline) : Number.POSITIVE_INFINITY;
  const now = Date.now();
  const futureA = da > now ? da : Number.POSITIVE_INFINITY;
  const futureB = db > now ? db : Number.POSITIVE_INFINITY;
  if (futureA !== futureB) return futureA - futureB;
  return b.requestedIncreaseUsd - a.requestedIncreaseUsd;
}

/** Everything Ratecall knows for a ZIP code. */
export function lookupZip(dataset: Dataset, input: string): LookupResult | undefined {
  const zip = normalizeZip(input);
  if (!zip) return undefined;
  const state = stateForZip(zip);
  // Longest matching prefix wins, so an exact ZIP entry beats an area entry.
  const matches = dataset.serviceAreas
    .filter((area) => zipMatches(area.zipPrefix, zip))
    .sort((a, b) => b.zipPrefix.length - a.zipPrefix.length);
  const utilityIds = [...new Set(matches.map((m) => m.utilityId))];
  const utilities = utilityIds
    .map((id) => dataset.utilities.find((u) => u.id === id))
    .filter((u) => u !== undefined);
  const cases = dataset.cases
    .filter((c) => utilityIds.includes(c.utilityId))
    .sort(byUrgency)
    .map((c) => toDetail(dataset, c))
    .filter((c) => c !== undefined);
  const commission = commissionFor(state);
  return {
    zip,
    ...(state ? { state } : {}),
    ...(commission ? { commission } : {}),
    utilities,
    cases,
  };
}

export function datasetStats(dataset: Dataset): Stats {
  const open = dataset.cases.filter(isOpen);
  return {
    openCases: open.length,
    requestedUsd: open.reduce((sum, c) => sum + c.requestedIncreaseUsd, 0),
    customersAffected: open.reduce((sum, c) => sum + (c.customersAffected ?? 0), 0),
    states: new Set(open.map((c) => c.state)).size,
  };
}

export function listCases(dataset: Dataset): RateCaseDetail[] {
  return [...dataset.cases]
    .sort(byUrgency)
    .map((c) => toDetail(dataset, c))
    .filter((c) => c !== undefined);
}
