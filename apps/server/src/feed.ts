import type { RateCaseDetail } from '@ratecall/core';

function xml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/** An Atom feed of a docket's filings, for people who prefer a feed reader to email. */
export function caseFeed(detail: RateCaseDetail, publicUrl: string): string {
  const caseUrl = `${publicUrl}/#/case/${detail.id}`;
  const selfUrl = `${publicUrl}/api/cases/${detail.id}/feed.xml`;
  const updated = detail.filings[0]?.filedOn
    ? `${detail.filings[0].filedOn}T00:00:00Z`
    : detail.updatedAt;
  const entries = detail.filings
    .map(
      (f) => `  <entry>
    <id>urn:ratecall:filing:${xml(f.id)}</id>
    <title>${xml(f.title)}</title>
    <updated>${f.filedOn}T00:00:00Z</updated>
    <link href="${xml(f.url ?? caseUrl)}"/>
    <category term="${f.kind}"/>
    ${f.filer ? `<author><name>${xml(f.filer)}</name></author>` : '<author><name>Docket</name></author>'}
  </entry>`,
    )
    .join('\n');
  return `<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
  <id>urn:ratecall:case:${xml(detail.id)}</id>
  <title>${xml(`${detail.utility.name}: Docket ${detail.docketNumber}`)}</title>
  <subtitle>${xml(detail.title)}</subtitle>
  <updated>${updated}</updated>
  <link rel="self" href="${xml(selfUrl)}"/>
  <link rel="alternate" href="${xml(caseUrl)}"/>
  <generator>Ratecall</generator>
${entries}
</feed>
`;
}
