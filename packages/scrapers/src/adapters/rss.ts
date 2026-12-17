import { XMLParser } from 'fast-xml-parser';
import { parseDocketDate } from '../dates.ts';
import type { Adapter, RawFiling } from '../types.ts';

type Node = Record<string, unknown>;

function asArray<T>(value: T | T[] | undefined): T[] {
  if (value === undefined || value === null) return [];
  return Array.isArray(value) ? value : [value];
}

function text(value: unknown): string | undefined {
  if (value === undefined || value === null) return undefined;
  if (typeof value === 'string' || typeof value === 'number') return String(value).trim();
  if (typeof value === 'object' && '#text' in (value as Node)) {
    return String((value as Node)['#text']).trim();
  }
  return undefined;
}

function atomLink(value: unknown): string | undefined {
  for (const link of asArray(value as Node | Node[])) {
    if (typeof link === 'string') return link;
    const rel = link['@_rel'];
    if (!rel || rel === 'alternate') return text(link['@_href']);
  }
  return undefined;
}

/** Reads RSS 2.0 and Atom feeds, which many e-filing systems offer per docket. */
export function parseFeed(xml: string): RawFiling[] {
  const parser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: '@_',
    processEntities: true,
    htmlEntities: true,
  });
  const doc = parser.parse(xml) as Node;
  const filings: RawFiling[] = [];

  const channel = (doc.rss as Node | undefined)?.channel as Node | undefined;
  for (const item of asArray(channel?.item as Node | Node[] | undefined)) {
    const title = text(item.title);
    const filedOn = parseDocketDate(text(item.pubDate) ?? text(item['dc:date']) ?? '');
    if (!title || !filedOn) continue;
    const filer = text(item['dc:creator']) ?? text(item.author);
    const url = text(item.link);
    filings.push({ title, filedOn, ...(filer ? { filer } : {}), ...(url ? { url } : {}) });
  }

  const feed = doc.feed as Node | undefined;
  for (const entry of asArray(feed?.entry as Node | Node[] | undefined)) {
    const title = text(entry.title);
    const filedOn = parseDocketDate(text(entry.published) ?? text(entry.updated) ?? '');
    if (!title || !filedOn) continue;
    const author = asArray(entry.author as Node | Node[] | undefined)[0];
    const filer = author ? text(author.name) : undefined;
    const url = atomLink(entry.link);
    filings.push({ title, filedOn, ...(filer ? { filer } : {}), ...(url ? { url } : {}) });
  }
  return filings;
}

export const rssAdapter: Adapter = {
  id: 'rss',
  description: 'RSS 2.0 or Atom feed of a single docket',
  async read(source, ctx) {
    const result = await ctx.fetcher.fetchText(source.url);
    return parseFeed(result.body);
  },
};
