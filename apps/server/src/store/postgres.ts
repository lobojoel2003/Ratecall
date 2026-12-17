import pg from 'pg';
import {
  byUrgency,
  commissionFor,
  isOpen,
  normalizeZip,
  stateForZip,
  type Filing,
  type FilingKind,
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

// Return DATE columns as plain YYYY-MM-DD strings and NUMERIC as numbers.
pg.types.setTypeParser(1082, (value) => value);
pg.types.setTypeParser(1700, (value) => Number(value));

/** The small part of pg.Pool the store uses, so tests can pass a client. */
export interface Queryable {
  query<R extends pg.QueryResultRow = pg.QueryResultRow>(
    text: string,
    values?: unknown[],
  ): Promise<pg.QueryResult<R>>;
}

type Row = Record<string, unknown>;

const iso = (value: unknown): string | undefined =>
  value instanceof Date ? value.toISOString() : typeof value === 'string' ? value : undefined;

function opt<K extends string, V>(key: K, value: V | null | undefined): Partial<Record<K, V>> {
  return value === null || value === undefined ? {} : ({ [key]: value } as Record<K, V>);
}

function toUtility(row: Row): Utility {
  return {
    id: row.id as string,
    name: row.name as string,
    shortName: row.short_name as string,
    state: (row.state as string).trim(),
    services: row.services as Utility['services'],
    ...opt('website', row.website as string | null),
    ...opt('eiaId', row.eia_id as number | null),
    ...opt('residentialCustomers', row.residential_customers as number | null),
  };
}

function toCase(row: Row): RateCase {
  return {
    id: row.id as string,
    utilityId: row.utility_id as string,
    state: (row.state as string).trim(),
    service: row.service as RateCase['service'],
    docketNumber: row.docket_number as string,
    title: row.title as string,
    status: row.status as RateCase['status'],
    summary: row.summary as string,
    requestedIncreaseUsd: Number(row.requested_increase_usd),
    ...opt('requestedPercent', row.requested_percent as number | null),
    ...opt('customersAffected', row.customers_affected as number | null),
    filedOn: row.filed_on as string,
    hearings: row.hearings as RateCase['hearings'],
    ...opt('commentDeadline', iso(row.comment_deadline)),
    ...opt('commentUrl', row.comment_url as string | null),
    ...opt('commentEmail', row.comment_email as string | null),
    ...opt('docketUrl', row.docket_url as string | null),
    ...opt('decisionExpected', row.decision_expected as string | null),
    drivers: row.drivers as RateCase['drivers'],
    phases: row.phases as RateCase['phases'],
    tariffs: row.tariffs as RateCase['tariffs'],
    ...opt('settlement', row.settlement as RateCase['settlement'] | null),
    isDemo: row.is_demo as boolean,
    updatedAt: iso(row.updated_at) ?? new Date().toISOString(),
  };
}

function toFiling(row: Row): Filing {
  return {
    id: row.id as string,
    caseId: row.case_id as string,
    filedOn: row.filed_on as string,
    title: row.title as string,
    kind: row.kind as FilingKind,
    ...opt('filer', row.filer as string | null),
    ...opt('url', row.url as string | null),
  };
}

function toSubscription(row: Row): Subscription {
  return {
    id: row.id as string,
    caseId: row.case_id as string,
    email: row.email as string,
    createdAt: iso(row.created_at)!,
    ...opt('confirmedAt', iso(row.confirmed_at)),
  };
}

/** Every prefix of a ZIP, from one digit to all five. */
export function zipPrefixes(zip: string): string[] {
  return [1, 2, 3, 4, 5].map((n) => zip.slice(0, n));
}

export class PostgresStore implements Store {
  readonly kind = 'postgres' as const;

  constructor(
    private readonly db: Queryable,
    private readonly onClose?: () => Promise<void>,
  ) {}

  static connect(connectionString: string): PostgresStore {
    const pool = new pg.Pool({ connectionString, max: 10, idleTimeoutMillis: 30_000 });
    return new PostgresStore(pool, () => pool.end());
  }

  private async details(rows: Row[]): Promise<RateCaseDetail[]> {
    if (rows.length === 0) return [];
    const cases = rows.map(toCase);
    const utilityIds = [...new Set(cases.map((c) => c.utilityId))];
    const [utilities, filings] = await Promise.all([
      this.db.query('SELECT * FROM utilities WHERE id = ANY($1)', [utilityIds]),
      this.db.query('SELECT * FROM filings WHERE case_id = ANY($1) ORDER BY filed_on DESC, title', [
        cases.map((c) => c.id),
      ]),
    ]);
    const byId = new Map(utilities.rows.map((r) => [r.id as string, toUtility(r)]));
    const allFilings = filings.rows.map(toFiling);
    return cases.sort(byUrgency).flatMap((c) => {
      const utility = byId.get(c.utilityId);
      const commission = commissionFor(c.state);
      if (!utility || !commission) return [];
      return [{ ...c, utility, commission, filings: allFilings.filter((f) => f.caseId === c.id) }];
    });
  }

  async lookupZip(input: string): Promise<LookupResult | undefined> {
    const zip = normalizeZip(input);
    if (!zip) return undefined;
    const state = stateForZip(zip);
    const utilities = await this.db.query(
      `SELECT u.*, max(length(sa.zip_prefix)) AS match_length
         FROM service_areas sa JOIN utilities u ON u.id = sa.utility_id
        WHERE sa.zip_prefix = ANY($1)
        GROUP BY u.id
        ORDER BY match_length DESC, u.name`,
      [zipPrefixes(zip)],
    );
    const ids = utilities.rows.map((r) => r.id as string);
    const cases = ids.length
      ? await this.db.query('SELECT * FROM rate_cases WHERE utility_id = ANY($1)', [ids])
      : { rows: [] as Row[] };
    const commission = commissionFor(state);
    return {
      zip,
      ...(state ? { state } : {}),
      ...(commission ? { commission } : {}),
      utilities: utilities.rows.map(toUtility),
      cases: await this.details(cases.rows),
    };
  }

  async getCase(id: string): Promise<RateCaseDetail | undefined> {
    const result = await this.db.query('SELECT * FROM rate_cases WHERE id = $1', [id]);
    return (await this.details(result.rows))[0];
  }

  async listCases(): Promise<RateCaseDetail[]> {
    const result = await this.db.query('SELECT * FROM rate_cases');
    return this.details(result.rows);
  }

  async stats(): Promise<Stats> {
    const result = await this.db.query('SELECT * FROM rate_cases');
    const open = result.rows.map(toCase).filter(isOpen);
    return {
      openCases: open.length,
      requestedUsd: open.reduce((sum, c) => sum + c.requestedIncreaseUsd, 0),
      customersAffected: open.reduce((sum, c) => sum + (c.customersAffected ?? 0), 0),
      states: new Set(open.map((c) => c.state)).size,
    };
  }

  async upsertUtility(u: Utility): Promise<void> {
    await this.db.query(
      `INSERT INTO utilities (id, name, short_name, state, services, website, eia_id, residential_customers)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       ON CONFLICT (id) DO UPDATE SET
         name = EXCLUDED.name, short_name = EXCLUDED.short_name, state = EXCLUDED.state,
         services = EXCLUDED.services, website = EXCLUDED.website, eia_id = EXCLUDED.eia_id,
         residential_customers = EXCLUDED.residential_customers, updated_at = now()`,
      [
        u.id,
        u.name,
        u.shortName,
        u.state,
        u.services,
        u.website ?? null,
        u.eiaId ?? null,
        u.residentialCustomers ?? null,
      ],
    );
  }

  async utilityIdForEia(eiaId: number): Promise<string | undefined> {
    const result = await this.db.query('SELECT id FROM utilities WHERE eia_id = $1', [eiaId]);
    return result.rows[0]?.id as string | undefined;
  }

  async addServiceAreas(rows: ServiceAreaRow[]): Promise<number> {
    let added = 0;
    // Insert in chunks to keep statements a reasonable size for large ZIP imports.
    for (let i = 0; i < rows.length; i += 1000) {
      const chunk = rows.slice(i, i + 1000);
      const result = await this.db.query(
        `INSERT INTO service_areas (zip_prefix, utility_id)
         SELECT * FROM unnest($1::text[], $2::text[])
         ON CONFLICT DO NOTHING`,
        [chunk.map((r) => r.zipPrefix), chunk.map((r) => r.utilityId)],
      );
      added += result.rowCount ?? 0;
    }
    return added;
  }

  async upsertCase(c: RateCase): Promise<void> {
    await this.db.query(
      `INSERT INTO rate_cases (
         id, utility_id, state, service, docket_number, title, status, summary,
         requested_increase_usd, requested_percent, customers_affected, filed_on,
         comment_deadline, comment_url, comment_email, docket_url, decision_expected,
         hearings, drivers, phases, tariffs, settlement, is_demo, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24)
       ON CONFLICT (id) DO UPDATE SET
         utility_id = EXCLUDED.utility_id, state = EXCLUDED.state, service = EXCLUDED.service,
         docket_number = EXCLUDED.docket_number, title = EXCLUDED.title, status = EXCLUDED.status,
         summary = EXCLUDED.summary, requested_increase_usd = EXCLUDED.requested_increase_usd,
         requested_percent = EXCLUDED.requested_percent,
         customers_affected = EXCLUDED.customers_affected, filed_on = EXCLUDED.filed_on,
         comment_deadline = EXCLUDED.comment_deadline, comment_url = EXCLUDED.comment_url,
         comment_email = EXCLUDED.comment_email, docket_url = EXCLUDED.docket_url,
         decision_expected = EXCLUDED.decision_expected, hearings = EXCLUDED.hearings,
         drivers = EXCLUDED.drivers, phases = EXCLUDED.phases, tariffs = EXCLUDED.tariffs,
         settlement = EXCLUDED.settlement, is_demo = EXCLUDED.is_demo,
         updated_at = EXCLUDED.updated_at`,
      [
        c.id,
        c.utilityId,
        c.state,
        c.service,
        c.docketNumber,
        c.title,
        c.status,
        c.summary,
        c.requestedIncreaseUsd,
        c.requestedPercent ?? null,
        c.customersAffected ?? null,
        c.filedOn,
        c.commentDeadline ?? null,
        c.commentUrl ?? null,
        c.commentEmail ?? null,
        c.docketUrl ?? null,
        c.decisionExpected ?? null,
        JSON.stringify(c.hearings),
        JSON.stringify(c.drivers),
        JSON.stringify(c.phases),
        JSON.stringify(c.tariffs),
        c.settlement ? JSON.stringify(c.settlement) : null,
        c.isDemo,
        c.updatedAt,
      ],
    );
  }

  async insertFilings(filings: Filing[]): Promise<void> {
    for (const f of filings) {
      await this.db.query(
        `INSERT INTO filings (id, case_id, filed_on, title, filer, kind, url)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         ON CONFLICT (id) DO UPDATE SET filed_on = EXCLUDED.filed_on, title = EXCLUDED.title,
           filer = EXCLUDED.filer, kind = EXCLUDED.kind, url = EXCLUDED.url`,
        [f.id, f.caseId, f.filedOn, f.title, f.filer ?? null, f.kind, f.url ?? null],
      );
    }
  }

  async createSubscription(
    caseId: string,
    email: string,
    token: string,
  ): Promise<SubscriptionWithToken> {
    const inserted = await this.db.query(
      `INSERT INTO subscriptions (case_id, email, token) VALUES ($1, $2, $3)
       ON CONFLICT (case_id, lower(email)) WHERE unsubscribed_at IS NULL DO NOTHING
       RETURNING *`,
      [caseId, email, token],
    );
    const row =
      inserted.rows[0] ??
      (
        await this.db.query(
          `SELECT * FROM subscriptions
            WHERE case_id = $1 AND lower(email) = lower($2) AND unsubscribed_at IS NULL`,
          [caseId, email],
        )
      ).rows[0];
    if (!row) throw new Error('Could not create subscription');
    return { ...toSubscription(row), token: row.token as string };
  }

  async confirmSubscription(token: string): Promise<Subscription | undefined> {
    const result = await this.db.query(
      `UPDATE subscriptions SET confirmed_at = coalesce(confirmed_at, now())
        WHERE token = $1 AND unsubscribed_at IS NULL RETURNING *`,
      [token],
    );
    return result.rows[0] ? toSubscription(result.rows[0]) : undefined;
  }

  async unsubscribe(token: string): Promise<Subscription | undefined> {
    const result = await this.db.query(
      `UPDATE subscriptions SET unsubscribed_at = coalesce(unsubscribed_at, now())
        WHERE token = $1 RETURNING *`,
      [token],
    );
    return result.rows[0] ? toSubscription(result.rows[0]) : undefined;
  }

  async confirmedSubscribers(caseId: string): Promise<SubscriptionWithToken[]> {
    const result = await this.db.query(
      `SELECT * FROM subscriptions
        WHERE case_id = $1 AND confirmed_at IS NOT NULL AND unsubscribed_at IS NULL`,
      [caseId],
    );
    return result.rows.map((r) => ({ ...toSubscription(r), token: r.token as string }));
  }

  async recordNotification(subscriptionId: string, filingId: string): Promise<boolean> {
    const result = await this.db.query(
      `INSERT INTO notifications (subscription_id, filing_id) VALUES ($1, $2)
       ON CONFLICT DO NOTHING`,
      [subscriptionId, filingId],
    );
    return (result.rowCount ?? 0) > 0;
  }

  async addSource(caseId: string, source: DocketSource): Promise<WatchedSource> {
    const result = await this.db.query(
      `INSERT INTO docket_sources (case_id, adapter, docket, url, options)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (case_id, url) DO UPDATE SET
         adapter = EXCLUDED.adapter, docket = EXCLUDED.docket, options = EXCLUDED.options,
         active = true
       RETURNING *`,
      [caseId, source.adapter, source.docket, source.url, JSON.stringify(source.options ?? {})],
    );
    return toSource(result.rows[0]!);
  }

  async listSources(): Promise<WatchedSource[]> {
    const result = await this.db.query(
      `SELECT s.* FROM docket_sources s JOIN rate_cases c ON c.id = s.case_id
        WHERE s.active AND c.status NOT IN ('decided', 'withdrawn')
        ORDER BY s.last_checked_at NULLS FIRST, s.id`,
    );
    return result.rows.map(toSource);
  }

  async markSourceChecked(id: number, error?: string): Promise<void> {
    await this.db.query(
      'UPDATE docket_sources SET last_checked_at = now(), last_error = $2 WHERE id = $1',
      [id, error ?? null],
    );
  }

  async saveScrapedFilings(caseId: string, filings: DocketFiling[]): Promise<Filing[]> {
    const added: Filing[] = [];
    for (const f of filings) {
      const result = await this.db.query(
        `INSERT INTO filings (id, case_id, filed_on, title, filer, kind, url, fingerprint)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         ON CONFLICT DO NOTHING RETURNING *`,
        [
          `${caseId}-${f.fingerprint.slice(0, 16)}`,
          caseId,
          f.filedOn,
          f.title,
          f.filer ?? null,
          f.kind,
          f.url ?? null,
          f.fingerprint,
        ],
      );
      if (result.rows[0]) added.push(toFiling(result.rows[0]));
    }
    return added;
  }

  async setCaseStatus(caseId: string, status: RateCase['status']): Promise<void> {
    await this.db.query('UPDATE rate_cases SET status = $2, updated_at = now() WHERE id = $1', [
      caseId,
      status,
    ]);
  }

  async close(): Promise<void> {
    await this.onClose?.();
  }
}

function toSource(row: Row): WatchedSource {
  return {
    id: row.id as number,
    caseId: row.case_id as string,
    source: {
      adapter: row.adapter as string,
      docket: row.docket as string,
      url: row.url as string,
      options: row.options as Record<string, unknown>,
    },
    ...opt('lastCheckedAt', iso(row.last_checked_at)),
  };
}
