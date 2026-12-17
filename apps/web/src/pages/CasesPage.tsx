import { CaseCard } from '../components/CaseCard.tsx';
import { Page } from '../components/Layout.tsx';
import { useClient } from '../lib/client-context.ts';
import { useAsync, useNow } from '../lib/hooks.ts';

export function CasesPage() {
  const client = useClient();
  const now = useNow(60_000);
  const cases = useAsync(() => client.listCases(), 'cases');
  return (
    <Page>
      <div className="wrap section">
        <p className="eyebrow">All cases</p>
        <h1>Open rate cases</h1>
        <p className="lede">Soonest comment deadline first.</p>
        {cases.state === 'loading' && <p className="muted">Loading…</p>}
        {cases.state === 'error' && <p className="field-error">{cases.error.message}</p>}
        {cases.state === 'ready' && (
          <div className="card-grid card-grid--wide">
            {cases.value.map((c) => (
              <CaseCard key={c.id} detail={c} now={now} />
            ))}
          </div>
        )}
      </div>
    </Page>
  );
}
