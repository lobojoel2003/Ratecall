import {
  formatCount,
  formatNumber,
  formatPercent,
  formatUsd,
  formatUsdLarge,
  residentialTariff,
  typicalImpact,
  type RateCaseDetail,
} from '@ratecall/core';

const SERVICE_LABEL = { electric: 'Electric', gas: 'Gas' } as const;

export function ServiceTag({ service }: { service: RateCaseDetail['service'] }) {
  return (
    <span className={`service-tag service-tag--${service}`}>
      <span aria-hidden="true">{service === 'electric' ? '⚡' : '🔥'}</span>
      {SERVICE_LABEL[service]}
    </span>
  );
}

/** "Your utility wants $X more a year; for a typical home that is about $Y a month." */
export function CaseHeadline({ detail, level = 1 }: { detail: RateCaseDetail; level?: 1 | 2 }) {
  const impact = typicalImpact(detail);
  const tariff = residentialTariff(detail);
  const Heading = level === 1 ? 'h1' : 'h2';
  return (
    <div className="headline">
      <p className="headline__eyebrow">
        <ServiceTag service={detail.service} />
        <span>
          {detail.commission.shortName} · Docket {detail.docketNumber}
        </span>
      </p>
      <Heading className="headline__title">
        {detail.utility.name} wants{' '}
        <span className="headline__amount">{formatUsdLarge(detail.requestedIncreaseUsd)}</span> more
        a year.
        {impact && impact.monthlyChange > 0 && (
          <>
            {' '}
            For a typical home that is about{' '}
            <span className="headline__monthly">{formatUsd(impact.monthlyChange)}</span> a month.
          </>
        )}
      </Heading>
      <p className="headline__sub">
        {detail.requestedPercent !== undefined && (
          <>A {formatPercent(detail.requestedPercent)} increase</>
        )}
        {detail.customersAffected !== undefined && (
          <> affecting {formatCount(detail.customersAffected)} customers</>
        )}
        {tariff && impact && (
          <>
            . “Typical” means {formatNumber(tariff.typicalMonthlyUsage)} {tariff.unit}
            {tariff.unit === 'therm' ? 's' : ''} a month on the {tariff.label.toLowerCase()} rate
          </>
        )}
        .
      </p>
    </div>
  );
}
