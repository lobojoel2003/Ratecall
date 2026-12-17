import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import type { FetchResult, Fetcher } from './types.ts';

export const DEFAULT_USER_AGENT =
  'RatecallBot/1.0 (+https://github.com/lobojoel2003/Ratecall; rate case docket watcher)';

export interface PoliteFetcherOptions {
  userAgent?: string;
  /** Minimum time between two requests to the same host. Default 5 seconds. */
  minIntervalMs?: number;
  /** Per-request timeout. Default 30 seconds. */
  timeoutMs?: number;
  /** Attempts for 429 and 5xx responses. Default 3. */
  maxAttempts?: number;
  /** Respect robots.txt. Default true. */
  respectRobots?: boolean;
  /** Injected for tests. */
  fetchImpl?: typeof fetch;
  sleep?: (ms: number) => Promise<void>;
  now?: () => number;
}

interface CacheEntry {
  etag?: string;
  lastModified?: string;
  body: string;
}

export class RobotsDisallowedError extends Error {
  constructor(url: string) {
    super(`robots.txt disallows fetching ${url}`);
    this.name = 'RobotsDisallowedError';
  }
}

/**
 * Parses the parts of robots.txt that apply to our user agent: the most
 * specific matching group's Disallow and Allow rules.
 */
export function parseRobots(
  text: string,
  userAgent: string,
): { allow: string[]; disallow: string[] } {
  const agentToken = userAgent.split('/')[0]!.toLowerCase();
  const groups: Array<{ agents: string[]; allow: string[]; disallow: string[] }> = [];
  let current: (typeof groups)[number] | undefined;
  let lastWasAgent = false;
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.replace(/#.*/, '').trim();
    if (!line) continue;
    const idx = line.indexOf(':');
    if (idx === -1) continue;
    const field = line.slice(0, idx).trim().toLowerCase();
    const value = line.slice(idx + 1).trim();
    if (field === 'user-agent') {
      if (!current || !lastWasAgent) {
        current = { agents: [], allow: [], disallow: [] };
        groups.push(current);
      }
      current.agents.push(value.toLowerCase());
      lastWasAgent = true;
      continue;
    }
    lastWasAgent = false;
    if (!current) continue;
    if (field === 'disallow' && value) current.disallow.push(value);
    if (field === 'allow' && value) current.allow.push(value);
  }
  const specific = groups.find((g) => g.agents.some((a) => a !== '*' && agentToken.includes(a)));
  const wildcard = groups.find((g) => g.agents.includes('*'));
  const group = specific ?? wildcard;
  return { allow: group?.allow ?? [], disallow: group?.disallow ?? [] };
}

function ruleMatches(rule: string, path: string): boolean {
  const anchored = rule.endsWith('$');
  const pattern = rule
    .replace(/\$$/, '')
    .split('*')
    .map((part) => part.replace(/[.+?^${}()|[\]\\]/g, '\\$&'))
    .join('.*');
  return new RegExp(`^${pattern}${anchored ? '$' : ''}`).test(path);
}

/** Longest matching rule wins; Allow wins ties, as Google and RFC 9309 specify. */
export function isAllowedByRobots(
  rules: { allow: string[]; disallow: string[] },
  path: string,
): boolean {
  let best: { length: number; allow: boolean } | undefined;
  for (const rule of rules.disallow) {
    if (ruleMatches(rule, path) && (!best || rule.length > best.length)) {
      best = { length: rule.length, allow: false };
    }
  }
  for (const rule of rules.allow) {
    if (ruleMatches(rule, path) && (!best || rule.length >= best.length)) {
      best = { length: rule.length, allow: true };
    }
  }
  return best?.allow ?? true;
}

/**
 * A fetcher that behaves well on small government servers: one request per
 * host every few seconds, robots.txt respected, conditional requests so an
 * unchanged docket costs the server almost nothing, and backoff on errors.
 */
export class PoliteFetcher implements Fetcher {
  private readonly userAgent: string;
  private readonly minIntervalMs: number;
  private readonly timeoutMs: number;
  private readonly maxAttempts: number;
  private readonly respectRobots: boolean;
  private readonly fetchImpl: typeof fetch;
  private readonly sleep: (ms: number) => Promise<void>;
  private readonly now: () => number;
  private readonly lastRequest = new Map<string, number>();
  private readonly cache = new Map<string, CacheEntry>();
  private readonly robots = new Map<string, { allow: string[]; disallow: string[] }>();

  constructor(options: PoliteFetcherOptions = {}) {
    this.userAgent = options.userAgent ?? DEFAULT_USER_AGENT;
    this.minIntervalMs = options.minIntervalMs ?? 5_000;
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxAttempts = options.maxAttempts ?? 3;
    this.respectRobots = options.respectRobots ?? true;
    this.fetchImpl = options.fetchImpl ?? fetch;
    this.sleep = options.sleep ?? ((ms) => new Promise((resolve) => setTimeout(resolve, ms)));
    this.now = options.now ?? Date.now;
  }

  async fetchText(url: string): Promise<FetchResult> {
    const parsed = new URL(url);
    if (parsed.protocol === 'file:') {
      const body = await readFile(fileURLToPath(parsed), 'utf8');
      return { url, status: 200, body, notModified: false };
    }
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      throw new Error(`Unsupported protocol: ${parsed.protocol}`);
    }
    if (this.respectRobots && !(await this.allowed(parsed))) {
      throw new RobotsDisallowedError(url);
    }

    const cached = this.cache.get(url);
    let attempt = 0;
    for (;;) {
      attempt += 1;
      await this.waitTurn(parsed.host);
      const headers: Record<string, string> = {
        'user-agent': this.userAgent,
        accept:
          'text/html,application/xhtml+xml,application/xml,application/rss+xml,application/atom+xml;q=0.9,*/*;q=0.8',
      };
      if (cached?.etag) headers['if-none-match'] = cached.etag;
      if (cached?.lastModified) headers['if-modified-since'] = cached.lastModified;

      let response: Response;
      try {
        response = await this.fetchImpl(url, {
          headers,
          redirect: 'follow',
          signal: AbortSignal.timeout(this.timeoutMs),
        });
      } catch (error) {
        if (attempt >= this.maxAttempts) throw error;
        await this.sleep(this.backoff(attempt));
        continue;
      }

      if (response.status === 304 && cached) {
        return { url, status: 304, body: cached.body, notModified: true };
      }
      if ((response.status === 429 || response.status >= 500) && attempt < this.maxAttempts) {
        const retryAfter = Number(response.headers.get('retry-after'));
        await this.sleep(
          Number.isFinite(retryAfter) && retryAfter > 0
            ? Math.min(retryAfter * 1000, 120_000)
            : this.backoff(attempt),
        );
        continue;
      }
      if (!response.ok) {
        throw new Error(`GET ${url} failed with HTTP ${response.status}`);
      }
      const body = await response.text();
      const entry: CacheEntry = { body };
      const etag = response.headers.get('etag');
      const lastModified = response.headers.get('last-modified');
      if (etag) entry.etag = etag;
      if (lastModified) entry.lastModified = lastModified;
      this.cache.set(url, entry);
      return { url, status: response.status, body, notModified: false };
    }
  }

  private backoff(attempt: number): number {
    return Math.min(1_000 * 2 ** (attempt - 1), 30_000);
  }

  private async waitTurn(host: string): Promise<void> {
    const last = this.lastRequest.get(host);
    const now = this.now();
    if (last !== undefined) {
      const wait = last + this.minIntervalMs - now;
      if (wait > 0) await this.sleep(wait);
    }
    this.lastRequest.set(host, this.now());
  }

  private async allowed(url: URL): Promise<boolean> {
    let rules = this.robots.get(url.origin);
    if (!rules) {
      try {
        await this.waitTurn(url.host);
        const response = await this.fetchImpl(`${url.origin}/robots.txt`, {
          headers: { 'user-agent': this.userAgent },
          signal: AbortSignal.timeout(this.timeoutMs),
        });
        rules = response.ok
          ? parseRobots(await response.text(), this.userAgent)
          : { allow: [], disallow: [] };
      } catch {
        rules = { allow: [], disallow: [] };
      }
      this.robots.set(url.origin, rules);
    }
    return isAllowedByRobots(rules, `${url.pathname}${url.search}`);
  }
}
