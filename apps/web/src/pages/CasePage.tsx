import { useCallback, useEffect, useState } from 'react';
import {
  commentsOpen,
  featuredHearing,
  formatDate,
  formatDateTime,
  formatUsdLarge,
  type BillImpact,
  type RateCaseDetail,
} from '@ratecall/core';
import { BillEstimator } from '../components/BillEstimator.tsx';
import { CaseHeadline } from '../components/CaseHeadline.tsx';
import { StatusPill } from '../components/CaseCard.tsx';
import { CommentWizard } from '../components/CommentWizard.tsx';
import { Countdown } from '../components/Countdown.tsx';
import { Drivers } from '../components/Drivers.tsx';
import { Filings } from '../components/Filings.tsx';
import { Glossary } from '../components/Glossary.tsx';
import { Page } from '../components/Layout.tsx';
import { SampleNotice } from '../components/SampleNotice.tsx';
import { Timeline } from '../components/Timeline.tsx';
import { WatchPanel } from '../components/WatchPanel.tsx';
import { useClient } from '../lib/client-context.ts';
import { useAsync, useNow } from '../lib/hooks.ts';
import { href } from '../lib/router.ts';

export function CasePage({ id, section }: { id: string; section?: string }) {
  const client = useClient();
  const result = useAsync(() => client.getCase(id), id);

  useEffect(() => {
    if (result.state !== 'ready' || !section) return;
    document.getElementById(section)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [result.state, section]);

  if (result.state === 'loading') {
    return (
      <Page>
        <p className="wrap section muted" role="status">
          Loading the case…
        </p>
      </Page>
    );
  }
  if (result.state === 'error' || !result.value) {
    return (
      <Page>
        <div className="wrap section">
          <h1>We could not find that rate case</h1>
          <p>
            {result.state === 'error'
              ? result.error.message
              : 'It may have been closed or renamed.'}{' '}
            <a href={href({ name: 'home' })}>Search by ZIP code</a>.
          </p>
        </div>
      </Page>
    );
  }
  return <CaseView detail={result.value} />;
}

function CaseView({ detail }: { detail: RateCaseDetail }) {
  const now = useNow(60_000);
  const [impact, setImpact] = useState<BillImpact | undefined>();
  const onImpact = useCallback((value: BillImpact | undefined) => setImpact(value), []);
  const hearing = featuredHearing(detail, now);
  const open = commentsOpen(detail, now);
  const tz = detail.commission.timeZone;

  useEffect(() => {
    document.title = `${detail.utility.name} rate case · Ratecall`;
    return () => {
      document.title = 'Ratecall · Have your say on your utility’s rate increase';
    };
  }, [detail]);

  return (
    <Page>
      <section className={`case-hero case-hero--${detail.service}`}>
        <div className="wrap case-hero__inner">
          <div className="case-hero__main">
            {detail.isDemo && <SampleNotice />}
            <CaseHeadline detail={detail} />
            <div className="case-hero__meta">
              <StatusPill status={detail.status} />
              <span>Filed {formatDate(detail.filedOn)}</span>
              {detail.decisionExpected && (
                <span>Decision expected {formatDate(detail.decisionExpected)}</span>
              )}
            </div>
            <nav className="jump" aria-label="On this page">
              <a
                className="button button--primary"
                href={href({ name: 'case', id: detail.id, section: 'your-bill' })}
              >
                Estimate my bill
              </a>
              <a
                className="button"
                href={href({ name: 'case', id: detail.id, section: 'comment' })}
              >
                {open ? 'Write a comment' : 'Why comments matter'}
              </a>
              <a
                className="button button--ghost"
                href={href({ name: 'case', id: detail.id, section: 'alerts' })}
              >
                Get alerts
              </a>
            </nav>
          </div>
          <aside className="case-hero__clocks" aria-label="Key dates">
            {detail.commentDeadline && (
              <Countdown
                label="Written comments due"
                target={detail.commentDeadline}
                timeZone={tz}
                pastLabel="Comment period closed"
              />
            )}
            {hearing && (
              <Countdown
                label={
                  hearing.kind === 'public'
                    ? new Date(hearing.startsAt) > now
                      ? 'Next public hearing'
                      : 'Public hearing'
                    : 'Evidentiary hearing'
                }
                target={hearing.startsAt}
                timeZone={tz}
                pastLabel="Hearing held"
                {...(hearing.location ? { detail: hearing.location } : {})}
              />
            )}
          </aside>
        </div>
      </section>

      <div className="wrap case-body">
        <section className="panel" aria-labelledby="timeline-h">
          <h2 id="timeline-h">Where the case stands</h2>
          <Timeline detail={detail} now={now} />
        </section>

        <section className="panel" aria-labelledby="ask-h">
          <h2 id="ask-h">What they are asking for, in plain words</h2>
          <p className="lede">{detail.summary}</p>
          {detail.settlement && (
            <div className="callout callout--settlement">
              <h3>
                Settlement proposed: {formatUsdLarge(detail.settlement.amountUsd)} instead of{' '}
                {formatUsdLarge(detail.requestedIncreaseUsd)}
              </h3>
              <p>{detail.settlement.summary}</p>
            </div>
          )}
          {detail.drivers.length > 0 && <Drivers detail={detail} />}
          {detail.phases.length > 1 && (
            <div className="phases">
              <h3>Phased in over {detail.phases.length} steps</h3>
              <ul>
                {detail.phases.map((p) => (
                  <li key={p.label}>
                    <strong>{p.label}</strong> · {formatUsdLarge(p.amountUsd)} · from{' '}
                    {formatDate(p.effective)}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>

        <section className="panel" id="your-bill" aria-labelledby="bill-h">
          <h2 id="bill-h">What it means for your bill</h2>
          <BillEstimator detail={detail} onImpact={onImpact} />
        </section>

        <section className="panel" id="comment" aria-labelledby="comment-h">
          <h2 id="comment-h">Have your say</h2>
          {open ? (
            <>
              <p className="lede">
                Commissioners must consider public comments, and they hear from the utility’s
                lawyers every day. A few honest sentences about your household carry real weight.
              </p>
              <CommentWizard
                detail={detail}
                {...(impact ? { monthlyChange: impact.monthlyChange } : {})}
              />
            </>
          ) : (
            <p className="lede">
              The window for written comments closed
              {detail.commentDeadline ? ` on ${formatDateTime(detail.commentDeadline, tz)}` : ''}.
              You can still follow the case and read the decision when it comes.
            </p>
          )}
          {hearing && hearing.kind === 'public' && new Date(hearing.startsAt) > now && (
            <div className="callout">
              <h3>Speak at the public hearing</h3>
              <p>
                {[formatDateTime(hearing.startsAt, tz), hearing.location?.replace(/\.$/, '')]
                  .filter(Boolean)
                  .join(' · ')}
                .{hearing.notes ? ` ${hearing.notes}` : ''}
              </p>
            </div>
          )}
        </section>

        <section className="panel" id="alerts" aria-labelledby="alerts-h">
          <h2 id="alerts-h">Know when it is decided</h2>
          <WatchPanel detail={detail} />
        </section>

        <section className="panel" aria-labelledby="docket-h">
          <h2 id="docket-h">Latest in the docket</h2>
          <Filings detail={detail} />
          <p className="muted">
            Official record: {detail.commission.name}, Docket {detail.docketNumber}
            {detail.docketUrl && (
              <>
                {' '}
                ·{' '}
                <a href={detail.docketUrl} rel="noopener noreferrer" target="_blank">
                  open the docket
                </a>
              </>
            )}
            .
          </p>
        </section>

        <section className="panel" aria-labelledby="terms-h">
          <h2 id="terms-h">Words you will see in the docket</h2>
          <Glossary />
        </section>
      </div>
    </Page>
  );
}
