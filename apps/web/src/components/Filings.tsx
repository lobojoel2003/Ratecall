import { formatDate, type FilingKind, type RateCaseDetail } from '@ratecall/core';

const KIND_LABEL: Record<FilingKind, string> = {
  application: 'Application',
  testimony: 'Testimony',
  notice: 'Notice',
  hearing: 'Hearing',
  settlement: 'Settlement',
  'recommended-decision': 'Recommended decision',
  order: 'Order',
  'public-comment': 'Public comment',
  other: 'Filing',
};

export function Filings({ detail }: { detail: RateCaseDetail }) {
  if (detail.filings.length === 0) {
    return <p className="muted">No filings recorded yet.</p>;
  }
  return (
    <ol className="filings">
      {detail.filings.map((filing) => (
        <li key={filing.id} className={`filing filing--${filing.kind}`}>
          <time className="filing__date" dateTime={filing.filedOn}>
            {formatDate(filing.filedOn)}
          </time>
          <span className="filing__kind">{KIND_LABEL[filing.kind]}</span>
          <span className="filing__title">
            {filing.url ? (
              <a href={filing.url} rel="noopener noreferrer" target="_blank">
                {filing.title}
              </a>
            ) : (
              filing.title
            )}
            {filing.filer && <span className="filing__filer"> · {filing.filer}</span>}
          </span>
        </li>
      ))}
    </ol>
  );
}
