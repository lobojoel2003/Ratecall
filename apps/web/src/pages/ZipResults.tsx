import { COMMISSIONS } from '@ratecall/core';
import { CaseCard } from '../components/CaseCard.tsx';
import { Page } from '../components/Layout.tsx';
import { ZipForm } from '../components/ZipForm.tsx';
import { useClient } from '../lib/client-context.ts';
import { useAsync, useNow } from '../lib/hooks.ts';

export function ZipResults({ zip }: { zip: string }) {
  const client = useClient();
  const now = useNow(60_000);
  const result = useAsync(() => client.lookup(zip), zip);

  return (
    <Page>
      <div className="wrap section">
        <div className="results-head">
          <div>
            <p className="eyebrow">Results for ZIP {zip}</p>
            {result.state === 'ready' && (
              <h1 className="results-head__title">
                {result.value.cases.length > 0
                  ? result.value.cases.length === 1
                    ? 'Your utility has an open rate case'
                    : `Your utilities have ${result.value.cases.length} rate cases`
                  : 'No open rate case found yet'}
              </h1>
            )}
          </div>
          <ZipForm initial={zip} compact />
        </div>

        {result.state === 'loading' && (
          <p className="muted" role="status">
            Looking up ZIP {zip}…
          </p>
        )}
        {result.state === 'error' && (
          <p className="field-error" role="alert">
            {result.error.message}
          </p>
        )}
        {result.state === 'ready' && result.value.cases.length > 0 && (
          <div className="card-grid card-grid--wide">
            {result.value.cases.map((c) => (
              <CaseCard key={c.id} detail={c} now={now} />
            ))}
          </div>
        )}
        {result.state === 'ready' && result.value.cases.length === 0 && (
          <div className="empty">
            <p>
              {result.value.utilities.length > 0
                ? `We know ${result.value.utilities.map((u) => u.name).join(' and ')} serves this ZIP, but we are not tracking an open rate case for it right now.`
                : 'We do not have a utility on file for this ZIP code yet.'}
            </p>
            {result.value.commission ? (
              <p>
                Rate cases in {result.value.commission.stateName} are decided by the{' '}
                {result.value.commission.url ? (
                  <a href={result.value.commission.url} rel="noopener noreferrer" target="_blank">
                    {result.value.commission.name}
                  </a>
                ) : (
                  result.value.commission.name
                )}
                . Its website lists open dockets and how to comment.
              </p>
            ) : (
              <p>
                Utility rates are set by a commission in each state;{' '}
                {Object.keys(COMMISSIONS).length} are listed in Ratecall’s directory.
              </p>
            )}
            <p className="muted">
              Cooperatives and city-owned utilities usually set rates through their own boards
              rather than a state commission.
            </p>
          </div>
        )}
      </div>
    </Page>
  );
}
