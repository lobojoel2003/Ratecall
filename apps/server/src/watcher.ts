import type { Filing, RateCase } from '@ratecall/core';
import {
  isAlertWorthy,
  PoliteFetcher,
  scrapeDocket,
  type DocketFiling,
  type DocketSource,
  type ScrapeContext,
} from '@ratecall/scrapers';
import { alertEmail } from './emails.ts';
import type { Mailer } from './mailer.ts';
import type { Store } from './store/types.ts';

export interface WatchOptions {
  store: Store;
  mailer: Mailer;
  publicUrl: string;
  /** Injected for tests; defaults to the real scrapers. */
  scrape?: (source: DocketSource, ctx: ScrapeContext) => Promise<DocketFiling[]>;
  log?: (message: string) => void;
}

export interface WatchReport {
  sources: number;
  newFilings: number;
  alertsSent: number;
  errors: Array<{ caseId: string; url: string; error: string }>;
}

/** How a filing moves a case along. */
const STATUS_AFTER: Partial<Record<Filing['kind'], RateCase['status']>> = {
  settlement: 'settlement',
  'recommended-decision': 'awaiting-decision',
  order: 'decided',
};

/**
 * Checks every watched docket once. New settlements, recommended decisions
 * and orders are emailed to confirmed subscribers, each at most once. The
 * first check of a new source only records what is already there, so people
 * are not sent the whole history of a docket.
 */
export async function watchOnce(options: WatchOptions): Promise<WatchReport> {
  const { store, mailer, publicUrl } = options;
  const log = options.log ?? console.log;
  const scrape = options.scrape ?? scrapeDocket;
  const ctx: ScrapeContext = { fetcher: new PoliteFetcher(), log };
  const report: WatchReport = { sources: 0, newFilings: 0, alertsSent: 0, errors: [] };

  for (const watched of await store.listSources()) {
    report.sources += 1;
    const firstCheck = !watched.lastCheckedAt;
    let added: Filing[];
    try {
      const filings = await scrape(watched.source, ctx);
      added = await store.saveScrapedFilings(watched.caseId, filings);
      await store.markSourceChecked(watched.id);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      report.errors.push({ caseId: watched.caseId, url: watched.source.url, error: message });
      await store.markSourceChecked(watched.id, message);
      log(`[watch] ${watched.caseId}: ${message}`);
      continue;
    }
    report.newFilings += added.length;
    log(
      `[watch] ${watched.caseId}: ${added.length} new filing(s)${firstCheck ? ' (baseline)' : ''}`,
    );
    if (firstCheck || added.length === 0) continue;

    const important = added
      .filter((f) => isAlertWorthy(f.kind))
      .sort((a, b) => a.filedOn.localeCompare(b.filedOn));
    if (important.length === 0) continue;

    const latest = important.at(-1)!;
    const nextStatus = STATUS_AFTER[latest.kind];
    if (nextStatus) await store.setCaseStatus(watched.caseId, nextStatus);

    const detail = await store.getCase(watched.caseId);
    if (!detail) continue;
    const subscribers = await store.confirmedSubscribers(watched.caseId);
    for (const filing of important) {
      for (const sub of subscribers) {
        if (!(await store.recordNotification(sub.id, filing.id))) continue;
        const unsubscribeUrl = `${publicUrl}/api/watch/unsubscribe?token=${encodeURIComponent(sub.token)}`;
        try {
          await mailer.send(
            alertEmail(detail, filing, sub.email, {
              caseUrl: `${publicUrl}/#/case/${detail.id}`,
              unsubscribeUrl,
            }),
          );
          report.alertsSent += 1;
        } catch (error) {
          log(`[watch] could not email subscriber ${sub.id}: ${(error as Error).message}`);
        }
      }
    }
  }
  return report;
}

/** Runs `watchOnce` forever on an interval until the signal aborts. */
export async function watchLoop(
  options: WatchOptions & { intervalMinutes: number; signal?: AbortSignal },
): Promise<void> {
  const log = options.log ?? console.log;
  while (!options.signal?.aborted) {
    const started = Date.now();
    try {
      const report = await watchOnce(options);
      log(
        `[watch] checked ${report.sources} source(s), ${report.newFilings} new filing(s), ${report.alertsSent} alert(s), ${report.errors.length} error(s)`,
      );
    } catch (error) {
      log(`[watch] run failed: ${(error as Error).message}`);
    }
    const wait = Math.max(0, options.intervalMinutes * 60_000 - (Date.now() - started));
    await new Promise<void>((resolve) => {
      const timer = setTimeout(resolve, wait);
      options.signal?.addEventListener('abort', () => {
        clearTimeout(timer);
        resolve();
      });
    });
  }
}
