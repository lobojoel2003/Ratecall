import type { FilingKind } from './types.ts';

/**
 * Rules are checked in order; the first match wins. Procedural orders
 * ("order scheduling hearings") are notices, not decisions, so they come
 * before the rule for final orders, and an order approving a settlement is
 * an order, so orders come before settlements.
 */
// prettier-ignore
const RULES: Array<[FilingKind, RegExp]> = [
  ['recommended-decision', /\b(recommended|proposed|initial)\s+(decision|order)\b|\bpresiding officer'?s\s+decision\b|\bALJ\s+(decision|recommendation)\b/i],
  ['notice', /\b(procedural|scheduling)\s+order\b|\border\s+(scheduling|setting|requiring|establishing\s+procedural|granting\s+(intervention|motion|extension|leave)|on\s+intervention|suspending)\b|\bnotice\b|\bscoping\s+memo\b|\bruling\b/i],
  ['order', /\b(final\s+order|opinion\s+and\s+order|decision\s+and\s+order|order\s+(approving|adopting|denying|accepting|rejecting|establishing\s+rates|on\s+rates|granting\s+(a|an|the)?\s*(rate|increase|application))|commission\s+decision|final\s+decision|decision\s+(approving|adopting|granting|denying))\b/i],
  ['settlement', /\b(settlement|stipulation|joint\s+(petition|proposal|recommendation)|agreement\s+in\s+principle|joint\s+motion\s+to\s+approve)\b/i],
  ['hearing', /\b(transcript|hearing\s+(held|exhibits?)|evidentiary\s+hearing|public\s+(input|statement|participation|witness)\s+hearings?\s+held)\b/i],
  ['public-comment', /\b(public|consumer|customer)\s+(comments?|statements?|input|letters?)\b|\bcomments?\s+(from|of)\s+(the\s+)?public\b/i],
  ['application', /\b(application|petition)\s+(for|of|to)\b.*\b(rates?|increase|adjustment|tariff)|\b(rate|tariff)\s+(filing|application|increase\s+request)|\btariff\s+supplement\b|\badvice\s+letter\b|\bgeneral\s+rate\s+case\b/i],
  ['testimony', /\b(testimony|exhibits?|rebuttal|surrebuttal|brief)\b/i],
];

export function classifyFiling(title: string): FilingKind {
  for (const [kind, pattern] of RULES) {
    if (pattern.test(title)) return kind;
  }
  return 'other';
}

/** Filings worth telling a household about: the case is ending or changing shape. */
export const ALERT_KINDS: ReadonlySet<FilingKind> = new Set([
  'settlement',
  'recommended-decision',
  'order',
]);

export function isAlertWorthy(kind: FilingKind): boolean {
  return ALERT_KINDS.has(kind);
}
