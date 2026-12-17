/** Kind of utility service a rate case covers. */
export type Service = 'electric' | 'gas';

/** Unit a tariff bills energy in. */
export type EnergyUnit = 'kWh' | 'therm';

/**
 * Where a rate case stands. The order is the usual life of a case:
 * a utility files, parties exchange evidence, the commission holds hearings,
 * parties may settle, and the commission decides.
 */
export type CaseStatus =
  'filed' | 'discovery' | 'hearings' | 'settlement' | 'awaiting-decision' | 'decided' | 'withdrawn';

/** What kind of document landed in a docket. */
export type FilingKind =
  | 'application'
  | 'testimony'
  | 'notice'
  | 'hearing'
  | 'settlement'
  | 'recommended-decision'
  | 'order'
  | 'public-comment'
  | 'other';

/** A state utility regulator. */
export interface Commission {
  /** Two-letter USPS state code. */
  state: string;
  stateName: string;
  name: string;
  /** Short name such as "NCUC" or "CPUC". */
  shortName: string;
  url?: string;
  /** IANA time zone of the commission's offices; deadlines are read in it. */
  timeZone: string;
}

/** A utility that serves households. */
export interface Utility {
  id: string;
  name: string;
  shortName: string;
  state: string;
  services: Service[];
  website?: string;
  /** EIA utility id when known; lets imports from public ZIP datasets match up. */
  eiaId?: number;
  residentialCustomers?: number;
}

/**
 * One price block. `upTo` is the cumulative monthly usage this block ends at;
 * `null` means "and everything above".
 */
export interface RateBlock {
  upTo: number | null;
  /** Dollars per unit of energy. */
  rate: number;
}

/** A set of prices for one rate class at one point in time. */
export interface RateSchedule {
  /** Fixed monthly charge in dollars, owed whatever you use. */
  customerCharge: number;
  blocks: RateBlock[];
  /** Percentage riders and surcharges applied to the whole bill, e.g. 2.5 for 2.5%. */
  riderPercent?: number;
}

/** Current and proposed prices for one customer rate class in a case. */
export interface Tariff {
  /** Code the utility uses, such as "RS" or "SC-1". */
  rateClass: string;
  label: string;
  /** Other names that appear on bills for this class, used to match an uploaded bill. */
  aliases: string[];
  unit: EnergyUnit;
  /** Monthly usage the utility uses for its "typical" customer. */
  typicalMonthlyUsage: number;
  current: RateSchedule;
  proposed: RateSchedule;
  /** Anything a reader should know, such as "delivery charges only". */
  note?: string;
}

/** A part of the request, explained without jargon. */
export interface CostDriver {
  label: string;
  /** Dollars per year this part adds to the request. */
  amountUsd: number;
  plain: string;
}

/** A step of a multi-year request. */
export interface RatePhase {
  label: string;
  effective: string;
  amountUsd: number;
}

export interface Hearing {
  kind: 'public' | 'evidentiary';
  /** ISO 8601 timestamp with offset. */
  startsAt: string;
  location?: string;
  virtualUrl?: string;
  notes?: string;
}

export interface Settlement {
  filedOn: string;
  amountUsd: number;
  summary: string;
}

export interface Filing {
  id: string;
  caseId: string;
  /** ISO date (YYYY-MM-DD). */
  filedOn: string;
  title: string;
  filer?: string;
  kind: FilingKind;
  url?: string;
}

export interface RateCase {
  id: string;
  utilityId: string;
  state: string;
  service: Service;
  docketNumber: string;
  title: string;
  status: CaseStatus;
  /** What the utility is asking for, in plain words. */
  summary: string;
  /** Extra revenue requested per year, in dollars. */
  requestedIncreaseUsd: number;
  /** Overall percentage increase in revenue the utility asked for. */
  requestedPercent?: number;
  customersAffected?: number;
  /** ISO date the case was filed. */
  filedOn: string;
  hearings: Hearing[];
  /** ISO timestamp after which written comments are no longer accepted. */
  commentDeadline?: string;
  commentUrl?: string;
  commentEmail?: string;
  docketUrl?: string;
  /** ISO date the commission is expected to rule. */
  decisionExpected?: string;
  drivers: CostDriver[];
  phases: RatePhase[];
  tariffs: Tariff[];
  settlement?: Settlement;
  /** True for the fictional sample dataset that ships with Ratecall. */
  isDemo: boolean;
  /** ISO timestamp of the last time this record was refreshed from its source. */
  updatedAt: string;
}

/** A rate case with the records it points to, as the API returns it. */
export interface RateCaseDetail extends RateCase {
  utility: Utility;
  commission: Commission;
  filings: Filing[];
}

/** What a ZIP code lookup returns. */
export interface LookupResult {
  zip: string;
  state?: string;
  commission?: Commission;
  utilities: Utility[];
  cases: RateCaseDetail[];
}

export interface Stats {
  openCases: number;
  requestedUsd: number;
  customersAffected: number;
  states: number;
}
