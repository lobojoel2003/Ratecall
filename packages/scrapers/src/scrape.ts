import { createHash } from 'node:crypto';
import { htmlTableAdapter } from './adapters/html-table.ts';
import { rssAdapter } from './adapters/rss.ts';
import { classifyFiling } from './classify.ts';
import type { Adapter, DocketFiling, DocketSource, RawFiling, ScrapeContext } from './types.ts';

export const ADAPTERS: ReadonlyMap<string, Adapter> = new Map(
  [rssAdapter, htmlTableAdapter].map((adapter) => [adapter.id, adapter]),
);

export function fingerprint(docket: string, filing: RawFiling): string {
  return createHash('sha256')
    .update([docket, filing.filedOn, filing.title.toLowerCase(), filing.url ?? ''].join('\u241f'))
    .digest('hex')
    .slice(0, 32);
}

/**
 * Reads one docket and returns its filings, classified, de-duplicated and
 * newest first.
 */
export async function scrapeDocket(
  source: DocketSource,
  ctx: ScrapeContext,
): Promise<DocketFiling[]> {
  const adapter = ADAPTERS.get(source.adapter);
  if (!adapter) throw new Error(`Unknown adapter "${source.adapter}"`);
  const raw = await adapter.read(source, ctx);
  const horizon = (ctx.now ?? new Date()).getTime() + 2 * 86_400_000;
  const seen = new Set<string>();
  const filings: DocketFiling[] = [];
  for (const item of raw) {
    if (Date.parse(item.filedOn) > horizon) {
      ctx.log?.(`Skipping "${item.title}": dated ${item.filedOn}, in the future`);
      continue;
    }
    const id = fingerprint(source.docket, item);
    if (seen.has(id)) continue;
    seen.add(id);
    filings.push({
      docket: source.docket,
      title: item.title,
      filedOn: item.filedOn,
      kind: classifyFiling(item.title),
      fingerprint: id,
      ...(item.filer ? { filer: item.filer } : {}),
      ...(item.url ? { url: item.url } : {}),
    });
  }
  return filings.sort((a, b) => b.filedOn.localeCompare(a.filedOn));
}
