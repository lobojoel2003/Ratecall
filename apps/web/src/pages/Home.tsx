import { DEMO_ZIPS, formatCount, formatUsdLarge } from '@ratecall/core';
import { CaseCard } from '../components/CaseCard.tsx';
import { Page } from '../components/Layout.tsx';
import { ZipForm } from '../components/ZipForm.tsx';
import { useClient } from '../lib/client-context.ts';
import { useAsync, useNow } from '../lib/hooks.ts';
import { href } from '../lib/router.ts';

export function Home() {
  const client = useClient();
  const now = useNow(60_000);
  const data = useAsync(async () => {
    const [stats, cases] = await Promise.all([client.stats(), client.listCases()]);
    return { stats, cases };
  }, 'home');

  const cases = data.state === 'ready' ? data.value.cases : [];
  const hasSamples = cases.some((c) => c.isDemo);
  const closingSoon = cases
    .filter((c) => c.commentDeadline && new Date(c.commentDeadline) > now)
    .slice(0, 3);

  return (
    <Page>
      <section className="hero">
        <div className="wrap hero__inner">
          <p className="hero__eyebrow">Utility rate cases, in plain words</p>
          <h1 className="hero__title">
            Your utility wants to raise your bill. <em>You get a say.</em>
          </h1>
          <p className="hero__lede">
            Enter your ZIP code to find your utility’s open rate case, see what it would add to your
            own bill, and get your comment to the regulator before the deadline.
          </p>
          <ZipForm />
          {hasSamples && (
            <p className="hero__samples">
              Try a sample:{' '}
              {DEMO_ZIPS.map((demo, i) => (
                <span key={demo.zip}>
                  <a href={href({ name: 'zip', zip: demo.zip })}>
                    {demo.zip} <span className="muted">{demo.place}</span>
                  </a>
                  {i < DEMO_ZIPS.length - 1 ? ' · ' : ''}
                </span>
              ))}
            </p>
          )}
        </div>
      </section>

      <section className="evidence">
        <div className="wrap evidence__inner">
          <div className="evidence__stat">
            <strong>$18.6 billion</strong>
            <span>in rate increases requested by U.S. utilities in the first half of 2026</span>
          </div>
          <div className="evidence__stat">
            <strong>56 million+</strong>
            <span>customers touched by requests filed in the second quarter alone</span>
          </div>
          <div className="evidence__stat">
            <strong>700 pages</strong>
            <span>of testimony one attorney general filed against a single plan</span>
          </div>
          <p className="evidence__source">
            Source:{' '}
            <a
              href="https://powerlines.org/wp-content/uploads/2026/07/PowerLines_UBAR-Q2-2026.pdf"
              rel="noopener noreferrer"
              target="_blank"
            >
              PowerLines, Q2 2026 report on utility rate requests
            </a>
          </p>
        </div>
      </section>

      {closingSoon.length > 0 && (
        <section className="wrap section">
          <div className="section__head">
            <h2>Comment periods closing soon</h2>
            {data.state === 'ready' && (
              <p className="muted">
                Tracking {data.value.stats.openCases} open cases asking for{' '}
                {formatUsdLarge(data.value.stats.requestedUsd)} a year from{' '}
                {formatCount(data.value.stats.customersAffected)} customers.
              </p>
            )}
          </div>
          <div className="card-grid">
            {closingSoon.map((c) => (
              <CaseCard key={c.id} detail={c} now={now} />
            ))}
          </div>
          <p>
            <a href={href({ name: 'cases' })}>See all open cases →</a>
          </p>
        </section>
      )}

      <section className="wrap section how">
        <h2>How Ratecall helps</h2>
        <ol className="how__steps">
          <li>
            <h3>Find your case</h3>
            <p>Your ZIP code tells us your utility and the rate request it has pending.</p>
          </li>
          <li>
            <h3>Understand it</h3>
            <p>What the utility wants and why, without the 700 pages of testimony.</p>
          </li>
          <li>
            <h3>See your bill</h3>
            <p>Drop in a PDF bill. It is read on your device and never uploaded.</p>
          </li>
          <li>
            <h3>Speak up in time</h3>
            <p>Write a comment in your own words, and get a note when the decision lands.</p>
          </li>
        </ol>
      </section>
    </Page>
  );
}
