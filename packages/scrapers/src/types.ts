/** What kind of document landed in a docket. Mirrors the Ratecall web app's list. */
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

/** One document read from a docket listing. */
export interface DocketFiling {
  docket: string;
  title: string;
  /** YYYY-MM-DD */
  filedOn: string;
  filer?: string;
  url?: string;
  kind: FilingKind;
  /** Stable id for de-duplication across runs. */
  fingerprint: string;
}

/** Where and how to read one docket. */
export interface DocketSource {
  /** Adapter id, such as "rss" or "html-table". */
  adapter: string;
  /** Docket number as the commission writes it. */
  docket: string;
  /** Listing URL. `file:` URLs are allowed for fixtures and local testing. */
  url: string;
  /** Adapter-specific settings. */
  options?: Record<string, unknown>;
}

export interface FetchResult {
  url: string;
  status: number;
  body: string;
  notModified: boolean;
}

export interface Fetcher {
  fetchText(url: string): Promise<FetchResult>;
}

export interface ScrapeContext {
  fetcher: Fetcher;
  /** Reference time; filings dated after it are treated as typos and dropped. */
  now?: Date;
  log?: (message: string) => void;
}

/** A raw row before classification and fingerprinting. */
export interface RawFiling {
  title: string;
  filedOn: string;
  filer?: string;
  url?: string;
}

export interface Adapter {
  id: string;
  description: string;
  read(source: DocketSource, ctx: ScrapeContext): Promise<RawFiling[]>;
}
