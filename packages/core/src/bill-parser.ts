import type { EnergyUnit, Service, Utility } from './types.ts';

/** A value read from a bill, with the line it came from so people can check it. */
export interface BillField<T> {
  value: T;
  /** The text on the bill this value was read from. */
  snippet: string;
  /** `high` when a label such as "kWh used" sat next to the value. */
  confidence: 'high' | 'low';
}

export interface ParsedBill {
  service?: Service;
  unit?: EnergyUnit;
  /** Energy used in the billing period, in `unit`. */
  usage?: BillField<number>;
  billingDays?: BillField<number>;
  periodStart?: string;
  periodEnd?: string;
  rateClass?: BillField<string>;
  totalDue?: BillField<number>;
  utilityId?: string;
  /** Things the reader should double-check. */
  warnings: string[];
}

/** Default heat content used when a gas bill reports CCF and prints no therm factor. */
export const DEFAULT_THERMS_PER_CCF = 1.037;

const NUM = String.raw`(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d+))?`;

function toNumber(whole: string, frac?: string): number {
  return Number(`${whole.replace(/,/g, '')}${frac ? `.${frac}` : ''}`);
}

function lineOf(text: string, index: number): string {
  const start = text.lastIndexOf('\n', index) + 1;
  const end = text.indexOf('\n', index);
  return text.slice(start, end === -1 ? undefined : end).trim();
}

interface Hit {
  value: number;
  index: number;
}

function firstMatch(text: string, patterns: RegExp[]): Hit | undefined {
  for (const pattern of patterns) {
    const m = pattern.exec(text);
    if (m && m[1]) return { value: toNumber(m[1], m[2]), index: m.index };
  }
  return undefined;
}

const KWH_LABELLED = [
  new RegExp(
    String.raw`(?:total[ \t]+)?kwh[ \t]*(?:used|usage|consumed|billed)[ \t]*[:\-]?[ \t]*${NUM}`,
    'i',
  ),
  new RegExp(
    String.raw`(?:total[ \t]+)?(?:energy|electric(?:ity)?)?[ \t]*(?:usage|use|used|consumption)[ \t]*\(?[ \t]*kwh[ \t]*\)?[ \t]*[:\-]?[ \t]*${NUM}`,
    'i',
  ),
  new RegExp(
    String.raw`(?:total[ \t]+)?(?:usage|use|used|consumption|energy used)[ \t]*[:\-]?[ \t]*${NUM}[ \t]*kwh`,
    'i',
  ),
  new RegExp(String.raw`(?:you used|this period you used)[ \t]*${NUM}[ \t]*kwh`, 'i'),
];

const THERM_LABELLED = [
  new RegExp(
    String.raw`(?:total[ \t]+)?therms?[ \t]*(?:used|usage|billed|consumed)?[ \t]*[:\-]?[ \t]*${NUM}`,
    'i',
  ),
  new RegExp(String.raw`(?:usage|use|used|consumption)[ \t]*[:\-]?[ \t]*${NUM}[ \t]*therms?`, 'i'),
  new RegExp(String.raw`(?:you used)[ \t]*${NUM}[ \t]*therms?`, 'i'),
];

const CCF_LABELLED = [
  new RegExp(
    String.raw`(?:total[ \t]+)?ccf[ \t]*(?:used|usage|billed|consumed)?[ \t]*[:\-]?[ \t]*${NUM}`,
    'i',
  ),
  new RegExp(String.raw`(?:usage|use|used|consumption)[ \t]*[:\-]?[ \t]*${NUM}[ \t]*ccf`, 'i'),
];

/** Bare "1,024 kWh" anywhere, skipping prices such as "$0.12 per kWh". */
function looseUnitValues(text: string, unit: RegExp): Hit[] {
  const pattern = new RegExp(String.raw`(\$?)${NUM}[ \t]*${unit.source}`, 'gi');
  const hits: Hit[] = [];
  for (const m of text.matchAll(pattern)) {
    if (m[1] === '$' || !m[2]) continue;
    const before = text.slice(Math.max(0, (m.index ?? 0) - 6), m.index ?? 0);
    if (/(per|@|\/)\s*$/i.test(before)) continue;
    const value = toNumber(m[2], m[3]);
    if (value > 0) hits.push({ value, index: m.index ?? 0 });
  }
  return hits;
}

function pickLoose(hits: Hit[]): Hit | undefined {
  // Prices like 0.1180 kWh slip through as tiny numbers; usage is a whole-ish amount.
  const plausible = hits.filter((h) => h.value >= 1 && h.value < 100_000);
  if (plausible.length === 0) return undefined;
  // The usage total is usually the largest kWh figure that is not a meter reading.
  return plausible.reduce((a, b) => (b.value > a.value ? b : a));
}

const MONTHS: Record<string, number> = {
  jan: 1,
  feb: 2,
  mar: 3,
  apr: 4,
  may: 5,
  jun: 6,
  jul: 7,
  aug: 8,
  sep: 9,
  sept: 9,
  oct: 10,
  nov: 11,
  dec: 12,
};

function isoDate(year: number, month: number, day: number): string | undefined {
  if (year < 100) year += 2000;
  const d = new Date(Date.UTC(year, month - 1, day));
  if (d.getUTCMonth() !== month - 1 || d.getUTCDate() !== day) return undefined;
  return d.toISOString().slice(0, 10);
}

const NUMERIC_DATE = String.raw`(\d{1,2})/(\d{1,2})/(\d{2,4})`;
const WORD_DATE = String.raw`([A-Za-z]{3,9})\.?\s+(\d{1,2}),?\s+(\d{4})`;

function parsePeriod(text: string): { start?: string; end?: string; snippet?: string } {
  const numeric = new RegExp(
    `${NUMERIC_DATE}\\s*(?:-|–|—|to|through|thru)\\s*${NUMERIC_DATE}`,
    'i',
  );
  const n = numeric.exec(text);
  if (n) {
    return {
      start: isoDate(Number(n[3]), Number(n[1]), Number(n[2])),
      end: isoDate(Number(n[6]), Number(n[4]), Number(n[5])),
      snippet: lineOf(text, n.index),
    };
  }
  const words = new RegExp(`${WORD_DATE}\\s*(?:-|–|—|to|through|thru)\\s*${WORD_DATE}`, 'i');
  const w = words.exec(text);
  if (w) {
    const m1 = MONTHS[w[1]!.slice(0, 4).toLowerCase()] ?? MONTHS[w[1]!.slice(0, 3).toLowerCase()];
    const m2 = MONTHS[w[4]!.slice(0, 4).toLowerCase()] ?? MONTHS[w[4]!.slice(0, 3).toLowerCase()];
    if (m1 && m2) {
      return {
        start: isoDate(Number(w[3]), m1, Number(w[2])),
        end: isoDate(Number(w[6]), m2, Number(w[5])),
        snippet: lineOf(text, w.index),
      };
    }
  }
  return {};
}

function daysBetween(start: string, end: string): number {
  return Math.round((Date.parse(end) - Date.parse(start)) / 86_400_000);
}

const DAYS_LABELLED = [
  /(?:billing|service|bill)\s*(?:period\s*)?days\s*[:-]?\s*(\d{2})\b/i,
  /days\s*(?:in\s*(?:billing|service)\s*period|billed|of\s*service)\s*[:-]?\s*(\d{2})\b/i,
  /\((\d{2})\s*days\)/i,
  /\b(\d{2})\s*(?:billing|service)\s*days\b/i,
];

const RATE_CLASS_PATTERNS = [
  /(?:rate\s*schedule|rate\s*class|rate\s*code|service\s*classification|tariff|rate)\s*(?:no\.?|#)?\s*[:-]\s*([^\n]{2,60})/i,
  /(?:service\s*classification|rate\s*schedule)\s+([A-Z]{1,4}[- ]?\d{0,3}[A-Z]?\b[^\n]{0,40})/,
];

const TOTAL_PATTERNS = [
  new RegExp(
    String.raw`(?:total\s+amount\s+due|amount\s+due|total\s+due|total\s+current\s+charges|please\s+pay)\s*(?:by\s+[^\n$]{0,20})?[:\-]?\s*\$\s*${NUM}`,
    'i',
  ),
];

function isRateClassName(value: string): boolean {
  return (
    value.length >= 2 &&
    /[a-z]/i.test(value) &&
    !value.startsWith('$') &&
    !value.includes('%') &&
    !/\$\s*\d/.test(value) &&
    !/\bper\b/i.test(value)
  );
}

function cleanRateClass(raw: string): string {
  return raw
    .replace(/\s{2,}.*$/, '')
    .replace(/\b(?:meter|account|billing|service\s+address|read\s+date)\b.*$/i, '')
    .replace(/[\s,;:.-]+$/, '')
    .trim();
}

/**
 * Reads the parts of a utility bill Ratecall needs from its text: energy used,
 * the billing period, the rate class and the amount due. It runs in the
 * browser on text pulled out of the PDF, so the bill never leaves the device.
 * It deliberately ignores names, addresses and account numbers.
 */
export function parseBillText(rawText: string, utilities: Utility[] = []): ParsedBill {
  const text = rawText.replace(/\r\n?/g, '\n').replace(/[ \t\u00a0]+/g, ' ');
  const result: ParsedBill = { warnings: [] };

  // Energy used.
  const kwh = firstMatch(text, KWH_LABELLED);
  const therm = firstMatch(text, THERM_LABELLED);
  const ccf = firstMatch(text, CCF_LABELLED);
  if (kwh && kwh.value > 0) {
    result.service = 'electric';
    result.unit = 'kWh';
    result.usage = { value: kwh.value, snippet: lineOf(text, kwh.index), confidence: 'high' };
  } else if (therm && therm.value > 0) {
    result.service = 'gas';
    result.unit = 'therm';
    result.usage = { value: therm.value, snippet: lineOf(text, therm.index), confidence: 'high' };
  } else if (ccf && ccf.value > 0) {
    const factorMatch = /therm\s*(?:factor|multiplier|conversion)\s*[:x-]?\s*(\d\.\d+)/i.exec(text);
    const factor = factorMatch ? Number(factorMatch[1]) : DEFAULT_THERMS_PER_CCF;
    result.service = 'gas';
    result.unit = 'therm';
    result.usage = {
      value: Math.round(ccf.value * factor * 10) / 10,
      snippet: lineOf(text, ccf.index),
      confidence: factorMatch ? 'high' : 'low',
    };
    if (!factorMatch) {
      result.warnings.push(
        `Your bill shows gas use in CCF. We converted it with a typical factor of ${DEFAULT_THERMS_PER_CCF} therms per CCF.`,
      );
    }
  } else {
    const loose = pickLoose(looseUnitValues(text, /kwh\b/));
    const looseTherm = pickLoose(looseUnitValues(text, /therms?\b/));
    const hit = loose ?? looseTherm;
    if (hit) {
      result.service = loose ? 'electric' : 'gas';
      result.unit = loose ? 'kWh' : 'therm';
      result.usage = { value: hit.value, snippet: lineOf(text, hit.index), confidence: 'low' };
      result.warnings.push('We could not find a clear "usage" label, so please check the amount.');
    }
  }

  // Billing period and its length.
  const period = parsePeriod(text);
  if (period.start) result.periodStart = period.start;
  if (period.end) result.periodEnd = period.end;
  let daysHit: { value: number; index: number } | undefined;
  for (const pattern of DAYS_LABELLED) {
    const m = pattern.exec(text);
    if (m?.[1]) {
      const value = Number(m[1]);
      if (value >= 20 && value <= 40) {
        daysHit = { value, index: m.index };
        break;
      }
    }
  }
  if (daysHit) {
    result.billingDays = {
      value: daysHit.value,
      snippet: lineOf(text, daysHit.index),
      confidence: 'high',
    };
  } else if (period.start && period.end) {
    const days = daysBetween(period.start, period.end);
    if (days >= 20 && days <= 40) {
      result.billingDays = { value: days, snippet: period.snippet ?? '', confidence: 'low' };
    }
  }

  // Rate class.
  rateClass: for (const pattern of RATE_CLASS_PATTERNS) {
    for (const m of text.matchAll(new RegExp(pattern.source, `${pattern.flags}g`))) {
      if (!m[1]) continue;
      const value = cleanRateClass(m[1]);
      if (isRateClassName(value)) {
        result.rateClass = { value, snippet: lineOf(text, m.index ?? 0), confidence: 'high' };
        break rateClass;
      }
    }
  }
  if (!result.rateClass) {
    const m = /\b(residential(?:\s+(?:service|heating|non-heating|general))?)\b/i.exec(text);
    if (m?.[1]) {
      result.rateClass = { value: m[1], snippet: lineOf(text, m.index), confidence: 'low' };
    }
  }

  // Amount due, used only as a sanity check against our estimate.
  const total = firstMatch(text, TOTAL_PATTERNS);
  if (total) {
    result.totalDue = {
      value: total.value,
      snippet: lineOf(text, total.index),
      confidence: 'high',
    };
  }

  // Which utility sent it.
  const lower = text.toLowerCase();
  const utility = utilities.find(
    (u) => lower.includes(u.name.toLowerCase()) || lower.includes(u.shortName.toLowerCase()),
  );
  if (utility) result.utilityId = utility.id;

  if (!result.usage) {
    result.warnings.push('We could not find your energy use on this bill. You can type it in.');
  }
  return result;
}
