import {
  datasetStats,
  demoDataset,
  findCase,
  listCases,
  lookupZip,
  type Dataset,
  type LookupResult,
  type RateCaseDetail,
  type Stats,
} from '@ratecall/core';

export type WatchResult = { status: 'pending' } | { status: 'unavailable'; reason: string };

/** What the web app needs from a backend. */
export interface RatecallClient {
  readonly mode: 'server' | 'static';
  lookup(zip: string): Promise<LookupResult>;
  getCase(id: string): Promise<RateCaseDetail | undefined>;
  listCases(): Promise<RateCaseDetail[]>;
  stats(): Promise<Stats>;
  watch(caseId: string, email: string): Promise<WatchResult>;
  confirm(token: string): Promise<{ caseId: string }>;
  unsubscribe(token: string): Promise<{ caseId: string }>;
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

/** Talks to the Ratecall server. */
export class HttpClient implements RatecallClient {
  readonly mode = 'server' as const;

  constructor(
    private readonly base = '',
    private readonly fetchImpl: typeof fetch = (...args) => fetch(...args),
  ) {}

  private async request<T>(path: string, init?: RequestInit): Promise<T> {
    let response: Response;
    try {
      response = await this.fetchImpl(`${this.base}${path}`, {
        ...init,
        headers: {
          accept: 'application/json',
          ...(init?.body ? { 'content-type': 'application/json' } : {}),
        },
      });
    } catch {
      throw new ApiError(
        0,
        'network',
        'We could not reach Ratecall. Check your connection and try again.',
      );
    }
    const body = (await response.json().catch(() => undefined)) as
      (T & { error?: { code: string; message: string } }) | undefined;
    if (!response.ok) {
      throw new ApiError(
        response.status,
        body?.error?.code ?? 'http_error',
        body?.error?.message ?? `Request failed (${response.status})`,
      );
    }
    return body as T;
  }

  lookup(zip: string) {
    return this.request<LookupResult>(`/api/lookup?zip=${encodeURIComponent(zip)}`);
  }

  async getCase(id: string) {
    try {
      return await this.request<RateCaseDetail>(`/api/cases/${encodeURIComponent(id)}`);
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) return undefined;
      throw error;
    }
  }

  async listCases() {
    return (await this.request<{ cases: RateCaseDetail[] }>('/api/cases')).cases;
  }

  stats() {
    return this.request<Stats>('/api/stats');
  }

  watch(caseId: string, email: string) {
    return this.request<WatchResult>('/api/watch', {
      method: 'POST',
      body: JSON.stringify({ caseId, email }),
    });
  }

  confirm(token: string) {
    return this.request<{ caseId: string }>('/api/watch/confirm', {
      method: 'POST',
      body: JSON.stringify({ token }),
    });
  }

  unsubscribe(token: string) {
    return this.request<{ caseId: string }>('/api/watch/unsubscribe', {
      method: 'POST',
      body: JSON.stringify({ token }),
    });
  }
}

/**
 * Works with no server at all, from the bundled sample dataset. Used for the
 * public demo on GitHub Pages.
 */
export class StaticClient implements RatecallClient {
  readonly mode = 'static' as const;
  private readonly data: Dataset;

  constructor(data: Dataset = demoDataset()) {
    this.data = data;
  }

  async lookup(zip: string) {
    const result = lookupZip(this.data, zip);
    if (!result) throw new ApiError(400, 'invalid_zip', 'Enter a five-digit ZIP code.');
    return result;
  }

  async getCase(id: string) {
    return findCase(this.data, id);
  }

  async listCases() {
    return listCases(this.data);
  }

  async stats() {
    return datasetStats(this.data);
  }

  async watch(): Promise<WatchResult> {
    return {
      status: 'unavailable',
      reason: 'Email alerts need a Ratecall server. This demo runs entirely in your browser.',
    };
  }

  async confirm(): Promise<{ caseId: string }> {
    throw new ApiError(404, 'not_found', 'Alerts are not available in this demo.');
  }

  async unsubscribe(): Promise<{ caseId: string }> {
    throw new ApiError(404, 'not_found', 'Alerts are not available in this demo.');
  }
}

export function createClient(): RatecallClient {
  return __STATIC_MODE__ ? new StaticClient() : new HttpClient();
}
