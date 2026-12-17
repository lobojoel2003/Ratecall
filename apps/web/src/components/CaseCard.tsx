import {
  commentsOpen,
  countdown,
  formatDateTime,
  formatUsd,
  formatUsdLarge,
  relativeTime,
  typicalImpact,
  type RateCaseDetail,
} from '@ratecall/core';
import { href } from '../lib/router.ts';
import { ServiceTag } from './CaseHeadline.tsx';

const STATUS_LABEL: Record<RateCaseDetail['status'], string> = {
  filed: 'Just filed',
  discovery: 'Evidence being gathered',
  hearings: 'Hearings under way',
  settlement: 'Settlement proposed',
  'awaiting-decision': 'Awaiting decision',
  decided: 'Decided',
  withdrawn: 'Withdrawn',
};

export function StatusPill({ status }: { status: RateCaseDetail['status'] }) {
  return <span className={`pill pill--status pill--${status}`}>{STATUS_LABEL[status]}</span>;
}

export function CaseCard({ detail, now }: { detail: RateCaseDetail; now: Date }) {
  const impact = typicalImpact(detail);
  const open = commentsOpen(detail, now);
  const urgency = detail.commentDeadline ? countdown(detail.commentDeadline, now).urgency : 'later';
  return (
    <article className={`case-card case-card--${detail.service}`}>
      <div className="case-card__top">
        <ServiceTag service={detail.service} />
        <StatusPill status={detail.status} />
        {detail.isDemo && <span className="pill pill--sample">Sample</span>}
      </div>
      <h3 className="case-card__title">
        <a href={href({ name: 'case', id: detail.id })}>
          {detail.utility.name} wants {formatUsdLarge(detail.requestedIncreaseUsd)} more a year
        </a>
      </h3>
      {impact && (
        <p className="case-card__impact">
          About <strong>{formatUsd(impact.monthlyChange)}</strong> a month for a typical home
        </p>
      )}
      <p className={`case-card__deadline case-card__deadline--${open ? urgency : 'closed'}`}>
        {detail.commentDeadline ? (
          open ? (
            <>
              Comments due <strong>{relativeTime(detail.commentDeadline, now)}</strong> ·{' '}
              {formatDateTime(detail.commentDeadline, detail.commission.timeZone)}
            </>
          ) : (
            <>Comment period closed · decision expected</>
          )
        ) : (
          'Comments accepted until the commission decides'
        )}
      </p>
      <p className="case-card__meta">
        {detail.commission.shortName} · Docket {detail.docketNumber}
      </p>
    </article>
  );
}
