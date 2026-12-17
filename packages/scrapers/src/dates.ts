const MONTHS = [
  'jan',
  'feb',
  'mar',
  'apr',
  'may',
  'jun',
  'jul',
  'aug',
  'sep',
  'oct',
  'nov',
  'dec',
] as const;

function iso(year: number, month: number, day: number): string | undefined {
  if (year < 100) year += 2000;
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    Number.isNaN(date.getTime()) ||
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return undefined;
  }
  return date.toISOString().slice(0, 10);
}

function monthIndex(name: string): number | undefined {
  const idx = MONTHS.indexOf(name.slice(0, 3).toLowerCase() as (typeof MONTHS)[number]);
  return idx === -1 ? undefined : idx + 1;
}

/**
 * Reads the date formats commission websites use and returns YYYY-MM-DD:
 * 01/06/2027, 1/6/27, 2027-01-06, Jan 6, 2027, January 6 2027, 6 January 2027,
 * and RFC 2822 dates from RSS feeds.
 */
export function parseDocketDate(input: string): string | undefined {
  const text = input.trim();
  let m = /^(\d{4})-(\d{2})-(\d{2})/.exec(text);
  if (m) return iso(Number(m[1]), Number(m[2]), Number(m[3]));

  m = /\b(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})\b/.exec(text);
  if (m) return iso(Number(m[3]), Number(m[1]), Number(m[2]));

  m = /\b([A-Za-z]{3,9})\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})\b/.exec(text);
  if (m) {
    const month = monthIndex(m[1]!);
    if (month) return iso(Number(m[3]), month, Number(m[2]));
  }

  m = /\b(\d{1,2})\s+([A-Za-z]{3,9})\.?,?\s+(\d{4})\b/.exec(text);
  if (m) {
    const month = monthIndex(m[2]!);
    if (month) return iso(Number(m[3]), month, Number(m[1]));
  }

  const parsed = Date.parse(text);
  if (!Number.isNaN(parsed)) return new Date(parsed).toISOString().slice(0, 10);
  return undefined;
}
