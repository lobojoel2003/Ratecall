import { randomUUID } from 'node:crypto';
import {
  datasetStats,
  findCase,
  listCases,
  lookupZip,
  type Dataset,
  type Filing,
  type LookupResult,
  type RateCase,
  type RateCaseDetail,
  type Stats,
  type Utility,
} from '@ratecall/core';
import type { DocketFiling, DocketSource } from '@ratecall/scrapers';
import type {
  ServiceAreaRow,
  Store,
  Subscription,
  SubscriptionWithToken,
  WatchedSource,
} from './types.ts';

interface StoredSubscription extends SubscriptionWithToken {
  unsubscribedAt?: string;
}

/**
 * Keeps everything in memory. Used for local development without Postgres,
 * for tests, and as the demo backend. Nothing survives a restart.
 */
export class MemoryStore implements Store {
  readonly kind = 'memory' as const;
  private readonly data: Dataset;
  private readonly subscriptions: StoredSubscription[] = [];
  private readonly notifications = new Set<string>();
  private readonly sources: WatchedSource[] = [];
  private readonly fingerprints = new Set<string>();

  constructor(dataset?: Dataset) {
    this.data = dataset
      ? {
          utilities: [...dataset.utilities],
          serviceAreas: [...dataset.serviceAreas],
          cases: [...dataset.cases],
          filings: [...dataset.filings],
        }
      : { utilities: [], serviceAreas: [], cases: [], filings: [] };
  }

  async lookupZip(zip: string): Promise<LookupResult | undefined> {
    return lookupZip(this.data, zip);
  }

  async getCase(id: string): Promise<RateCaseDetail | undefined> {
    return findCase(this.data, id);
  }

  async listCases(): Promise<RateCaseDetail[]> {
    return listCases(this.data);
  }

  async stats(): Promise<Stats> {
    return datasetStats(this.data);
  }

  async upsertUtility(utility: Utility): Promise<void> {
    const index = this.data.utilities.findIndex((u) => u.id === utility.id);
    if (index === -1) this.data.utilities.push(utility);
    else this.data.utilities[index] = utility;
  }

  async utilityIdForEia(eiaId: number): Promise<string | undefined> {
    return this.data.utilities.find((u) => u.eiaId === eiaId)?.id;
  }

  async addServiceAreas(rows: ServiceAreaRow[]): Promise<number> {
    let added = 0;
    for (const row of rows) {
      const exists = this.data.serviceAreas.some(
        (a) => a.utilityId === row.utilityId && a.zipPrefix === row.zipPrefix,
      );
      if (!exists) {
        this.data.serviceAreas.push(row);
        added += 1;
      }
    }
    return added;
  }

  async upsertCase(rateCase: RateCase): Promise<void> {
    const index = this.data.cases.findIndex((c) => c.id === rateCase.id);
    if (index === -1) this.data.cases.push(rateCase);
    else this.data.cases[index] = rateCase;
  }

  async insertFilings(filings: Filing[]): Promise<void> {
    for (const filing of filings) {
      if (!this.data.filings.some((f) => f.id === filing.id)) this.data.filings.push(filing);
    }
  }

  async createSubscription(
    caseId: string,
    email: string,
    token: string,
  ): Promise<SubscriptionWithToken> {
    const existing = this.subscriptions.find(
      (s) =>
        s.caseId === caseId && s.email.toLowerCase() === email.toLowerCase() && !s.unsubscribedAt,
    );
    if (existing) return publicWithToken(existing);
    const created: StoredSubscription = {
      id: randomUUID(),
      caseId,
      email,
      token,
      createdAt: new Date().toISOString(),
    };
    this.subscriptions.push(created);
    return publicWithToken(created);
  }

  async confirmSubscription(token: string): Promise<Subscription | undefined> {
    const sub = this.subscriptions.find((s) => s.token === token && !s.unsubscribedAt);
    if (!sub) return undefined;
    sub.confirmedAt ??= new Date().toISOString();
    return publicOnly(sub);
  }

  async unsubscribe(token: string): Promise<Subscription | undefined> {
    const sub = this.subscriptions.find((s) => s.token === token);
    if (!sub) return undefined;
    sub.unsubscribedAt ??= new Date().toISOString();
    return publicOnly(sub);
  }

  async confirmedSubscribers(caseId: string): Promise<SubscriptionWithToken[]> {
    return this.subscriptions
      .filter((s) => s.caseId === caseId && s.confirmedAt && !s.unsubscribedAt)
      .map(publicWithToken);
  }

  async recordNotification(subscriptionId: string, filingId: string): Promise<boolean> {
    const key = `${subscriptionId}:${filingId}`;
    if (this.notifications.has(key)) return false;
    this.notifications.add(key);
    return true;
  }

  async addSource(caseId: string, source: DocketSource): Promise<WatchedSource> {
    const existing = this.sources.find((s) => s.caseId === caseId && s.source.url === source.url);
    if (existing) {
      existing.source = source;
      return existing;
    }
    const watched: WatchedSource = { id: this.sources.length + 1, caseId, source };
    this.sources.push(watched);
    return watched;
  }

  async listSources(): Promise<WatchedSource[]> {
    return this.sources.map((s) => ({ ...s }));
  }

  async markSourceChecked(id: number): Promise<void> {
    const source = this.sources.find((s) => s.id === id);
    if (source) source.lastCheckedAt = new Date().toISOString();
  }

  async saveScrapedFilings(caseId: string, filings: DocketFiling[]): Promise<Filing[]> {
    const added: Filing[] = [];
    for (const f of filings) {
      if (this.fingerprints.has(f.fingerprint)) continue;
      this.fingerprints.add(f.fingerprint);
      const filing: Filing = {
        id: `${caseId}-${f.fingerprint.slice(0, 16)}`,
        caseId,
        filedOn: f.filedOn,
        title: f.title,
        kind: f.kind,
        ...(f.filer ? { filer: f.filer } : {}),
        ...(f.url ? { url: f.url } : {}),
      };
      this.data.filings.push(filing);
      added.push(filing);
    }
    return added;
  }

  async setCaseStatus(caseId: string, status: RateCase['status']): Promise<void> {
    const rateCase = this.data.cases.find((c) => c.id === caseId);
    if (rateCase) {
      rateCase.status = status;
      rateCase.updatedAt = new Date().toISOString();
    }
  }

  async close(): Promise<void> {}
}

function publicOnly(sub: StoredSubscription): Subscription {
  return {
    id: sub.id,
    caseId: sub.caseId,
    email: sub.email,
    createdAt: sub.createdAt,
    ...(sub.confirmedAt ? { confirmedAt: sub.confirmedAt } : {}),
  };
}

function publicWithToken(sub: StoredSubscription): SubscriptionWithToken {
  return { ...publicOnly(sub), token: sub.token };
}
