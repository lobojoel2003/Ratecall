import type {
  Filing,
  LookupResult,
  RateCase,
  RateCaseDetail,
  Stats,
  Utility,
} from '@ratecall/core';
import type { DocketFiling, DocketSource } from '@ratecall/scrapers';

export interface Subscription {
  id: string;
  caseId: string;
  email: string;
  createdAt: string;
  confirmedAt?: string;
}

/** A subscription with the secret token that confirms and cancels it. */
export interface SubscriptionWithToken extends Subscription {
  token: string;
}

export interface WatchedSource {
  id: number;
  caseId: string;
  source: DocketSource;
  lastCheckedAt?: string;
}

export interface ServiceAreaRow {
  utilityId: string;
  zipPrefix: string;
}

/** Everything the API and the watcher need from storage. */
export interface Store {
  readonly kind: 'memory' | 'postgres';

  lookupZip(zip: string): Promise<LookupResult | undefined>;
  getCase(id: string): Promise<RateCaseDetail | undefined>;
  listCases(): Promise<RateCaseDetail[]>;
  stats(): Promise<Stats>;

  upsertUtility(utility: Utility): Promise<void>;
  /** The id of the utility with this EIA id, if one is stored. */
  utilityIdForEia(eiaId: number): Promise<string | undefined>;
  addServiceAreas(rows: ServiceAreaRow[]): Promise<number>;
  upsertCase(rateCase: RateCase): Promise<void>;
  insertFilings(filings: Filing[]): Promise<void>;

  /**
   * Creates a pending subscription, or returns the existing active one for
   * this case and address (keeping its token).
   */
  createSubscription(caseId: string, email: string, token: string): Promise<SubscriptionWithToken>;
  confirmSubscription(token: string): Promise<Subscription | undefined>;
  unsubscribe(token: string): Promise<Subscription | undefined>;
  confirmedSubscribers(caseId: string): Promise<SubscriptionWithToken[]>;
  /** Returns false if this filing was already sent to this subscriber. */
  recordNotification(subscriptionId: string, filingId: string): Promise<boolean>;

  addSource(caseId: string, source: DocketSource): Promise<WatchedSource>;
  listSources(): Promise<WatchedSource[]>;
  markSourceChecked(id: number, error?: string): Promise<void>;
  /** Inserts filings not seen before and returns only the new ones. */
  saveScrapedFilings(caseId: string, filings: DocketFiling[]): Promise<Filing[]>;
  setCaseStatus(caseId: string, status: RateCase['status']): Promise<void>;

  close(): Promise<void>;
}
