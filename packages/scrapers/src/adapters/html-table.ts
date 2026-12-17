import { selectAll, selectOne } from 'css-select';
import type { AnyNode, Element } from 'domhandler';
import { textContent } from 'domutils';
import { parseDocument } from 'htmlparser2';
import { parseDocketDate } from '../dates.ts';
import type { Adapter, DocketSource, RawFiling } from '../types.ts';

/**
 * Settings for a docket page that lists filings as table rows or cards.
 * Selectors are CSS selectors evaluated inside each row.
 */
export interface HtmlTableOptions {
  rowSelector: string;
  dateSelector: string;
  titleSelector: string;
  filerSelector?: string;
  /** Element whose href is the document link; defaults to the first link in the title. */
  linkSelector?: string;
  /** Skip the first N rows, e.g. a header row that uses <td>. */
  skipRows?: number;
}

function optionsFrom(source: DocketSource): HtmlTableOptions {
  const o = (source.options ?? {}) as Partial<HtmlTableOptions>;
  if (!o.rowSelector || !o.dateSelector || !o.titleSelector) {
    throw new Error(
      `html-table source for ${source.docket} needs rowSelector, dateSelector and titleSelector`,
    );
  }
  return o as HtmlTableOptions;
}

function clean(value: string): string {
  return value.replace(/\s+/g, ' ').trim();
}

function textOf(row: Element, selector: string): string {
  const el = selectOne<AnyNode, Element>(selector, row);
  return el ? clean(textContent(el)) : '';
}

function linkIn(row: Element, options: HtmlTableOptions): string | undefined {
  if (options.linkSelector) {
    return selectOne<AnyNode, Element>(options.linkSelector, row)?.attribs.href;
  }
  const title = selectOne<AnyNode, Element>(options.titleSelector, row);
  if (!title) return undefined;
  if (title.name === 'a') return title.attribs.href;
  return selectOne<AnyNode, Element>('a[href]', title)?.attribs.href;
}

export function parseHtmlTable(
  html: string,
  baseUrl: string,
  options: HtmlTableOptions,
): RawFiling[] {
  const doc = parseDocument(html);
  const filings: RawFiling[] = [];
  selectAll<AnyNode, Element>(options.rowSelector, doc).forEach((row, index) => {
    if (options.skipRows && index < options.skipRows) return;
    const title = textOf(row, options.titleSelector);
    const filedOn = parseDocketDate(textOf(row, options.dateSelector));
    if (!title || !filedOn) return;
    const filer = options.filerSelector ? textOf(row, options.filerSelector) : '';
    const href = linkIn(row, options);
    let url: string | undefined;
    if (href && !/^\s*javascript:/i.test(href)) {
      try {
        url = new URL(href, baseUrl).toString();
      } catch {
        url = undefined;
      }
    }
    filings.push({ title, filedOn, ...(filer ? { filer } : {}), ...(url ? { url } : {}) });
  });
  return filings;
}

export const htmlTableAdapter: Adapter = {
  id: 'html-table',
  description: 'Docket page that lists filings in an HTML table or list, read with CSS selectors',
  async read(source, ctx) {
    const options = optionsFrom(source);
    const result = await ctx.fetcher.fetchText(source.url);
    return parseHtmlTable(result.body, source.url, options);
  },
};
