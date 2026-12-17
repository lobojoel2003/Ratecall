import { useId, useState, type FormEvent } from 'react';
import { buildIcs, rateCaseEvents, type RateCaseDetail } from '@ratecall/core';
import { ApiError } from '../lib/api.ts';
import { useClient } from '../lib/client-context.ts';
import { downloadText } from '../lib/hooks.ts';

type State =
  | { kind: 'idle' }
  | { kind: 'sending' }
  | { kind: 'sent' }
  | { kind: 'unavailable'; reason: string }
  | { kind: 'error'; message: string };

export function WatchPanel({ detail }: { detail: RateCaseDetail }) {
  const client = useClient();
  const id = useId();
  const [email, setEmail] = useState('');
  const [state, setState] = useState<State>({ kind: 'idle' });

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setState({ kind: 'error', message: 'Enter a valid email address.' });
      return;
    }
    setState({ kind: 'sending' });
    try {
      const result = await client.watch(detail.id, email.trim());
      setState(
        result.status === 'pending'
          ? { kind: 'sent' }
          : { kind: 'unavailable', reason: result.reason },
      );
    } catch (error) {
      setState({
        kind: 'error',
        message: error instanceof ApiError ? error.message : 'Something went wrong. Try again.',
      });
    }
  };

  const siteUrl = `${window.location.origin}${window.location.pathname}`;
  const calendar = () =>
    downloadText(`${detail.id}.ics`, buildIcs(rateCaseEvents(detail, siteUrl)), 'text/calendar');

  return (
    <div className="watch">
      {state.kind === 'sent' ? (
        <p className="success" role="status">
          Check your inbox. Confirm the email we just sent and we will write when a settlement,
          recommended decision or final order lands in Docket {detail.docketNumber}.
        </p>
      ) : (
        <form className="watch__form" onSubmit={submit} noValidate>
          <label htmlFor={`${id}-email`}>Email me when the settlement or decision lands</label>
          <div className="watch__row">
            <input
              id={`${id}-email`}
              type="email"
              autoComplete="email"
              placeholder="you@example.org"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              aria-invalid={state.kind === 'error' || undefined}
            />
            <button
              className="button button--primary"
              type="submit"
              disabled={state.kind === 'sending'}
            >
              {state.kind === 'sending' ? 'Sending…' : 'Watch this docket'}
            </button>
          </div>
          <p className="field-help">
            One email per big development. No marketing, unsubscribe any time.
          </p>
          {state.kind === 'error' && (
            <p className="field-error" role="alert">
              {state.message}
            </p>
          )}
          {state.kind === 'unavailable' && (
            <p className="field-warning" role="status">
              {state.reason} You can still add the dates to your calendar.
            </p>
          )}
        </form>
      )}
      <div className="watch__alt">
        <button type="button" className="button button--ghost button--small" onClick={calendar}>
          <span aria-hidden="true">📅</span> Add hearing and deadline to calendar
        </button>
        {client.mode === 'server' && (
          <a
            className="button button--ghost button--small"
            href={`/api/cases/${encodeURIComponent(detail.id)}/feed.xml`}
          >
            <span aria-hidden="true">📡</span> Docket feed (Atom)
          </a>
        )}
      </div>
    </div>
  );
}
