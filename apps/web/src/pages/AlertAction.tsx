import { useState } from 'react';
import { Page } from '../components/Layout.tsx';
import { ApiError } from '../lib/api.ts';
import { useClient } from '../lib/client-context.ts';
import { href } from '../lib/router.ts';

type State =
  | { kind: 'idle' }
  | { kind: 'working' }
  | { kind: 'done'; caseId: string }
  | { kind: 'error'; message: string };

/** Confirming or stopping alerts takes a click, so link scanners cannot do it for you. */
export function AlertAction({ action, token }: { action: 'confirm' | 'stop'; token: string }) {
  const client = useClient();
  const [state, setState] = useState<State>({ kind: 'idle' });
  const confirm = action === 'confirm';

  const run = async () => {
    setState({ kind: 'working' });
    try {
      const result = confirm ? await client.confirm(token) : await client.unsubscribe(token);
      setState({ kind: 'done', caseId: result.caseId });
    } catch (error) {
      setState({
        kind: 'error',
        message: error instanceof ApiError ? error.message : 'Something went wrong.',
      });
    }
  };

  return (
    <Page>
      <div className="wrap section narrow">
        <h1>{confirm ? 'Confirm your docket alerts' : 'Stop docket alerts'}</h1>
        {state.kind === 'done' ? (
          <p className="success" role="status">
            {confirm
              ? 'You are all set. We will email you when a settlement, recommended decision or final order is filed.'
              : 'Done. You will not get any more emails about this case.'}{' '}
            <a href={href({ name: 'case', id: state.caseId })}>Back to the case</a>.
          </p>
        ) : (
          <>
            <p className="lede">
              {confirm
                ? 'Press the button to start getting emails about this rate case.'
                : 'Press the button and we will stop emailing you about this case.'}
            </p>
            <button
              type="button"
              className="button button--primary"
              onClick={run}
              disabled={state.kind === 'working'}
            >
              {confirm ? 'Yes, send me alerts' : 'Stop these emails'}
            </button>
            {state.kind === 'error' && (
              <p className="field-error" role="alert">
                {state.message}
              </p>
            )}
          </>
        )}
      </div>
    </Page>
  );
}
