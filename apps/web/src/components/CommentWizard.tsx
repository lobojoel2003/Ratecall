import { useId, useMemo, useState } from 'react';
import {
  ASKS,
  buildComment,
  checkComment,
  CONCERNS,
  countWords,
  formatDateTime,
  formatUsd,
  type AskId,
  type ConcernId,
  type RateCaseDetail,
} from '@ratecall/core';
import { downloadText } from '../lib/hooks.ts';

interface Props {
  detail: RateCaseDetail;
  monthlyChange?: number;
}

const STEPS = ['About you', 'What matters', 'Your ask', 'Review and send'] as const;

export function CommentWizard({ detail, monthlyChange }: Props) {
  const id = useId();
  const [step, setStep] = useState(0);
  const [name, setName] = useState('');
  const [town, setTown] = useState('');
  const [selected, setSelected] = useState<ConcernId[]>([]);
  const [answers, setAnswers] = useState<Partial<Record<ConcernId, string>>>({});
  const [story, setStory] = useState('');
  const [ask, setAsk] = useState<AskId>('reduce');
  const [askInOwnWords, setAskInOwnWords] = useState('');
  const [includeEstimate, setIncludeEstimate] = useState(true);
  const [edited, setEdited] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const input = useMemo(
    () => ({
      name,
      town,
      utilityName: detail.utility.name,
      commissionName: detail.commission.name,
      docketNumber: detail.docketNumber,
      caseTitle: detail.title,
      answers: Object.fromEntries(selected.map((c) => [c, answers[c] ?? ''])),
      ask,
      askInOwnWords,
      story,
      ...(includeEstimate && monthlyChange !== undefined ? { monthlyChange } : {}),
    }),
    [
      name,
      town,
      detail,
      selected,
      answers,
      ask,
      askInOwnWords,
      story,
      includeEstimate,
      monthlyChange,
    ],
  );
  const built = useMemo(() => buildComment(input), [input]);
  const checks = useMemo(() => checkComment(input, built), [input, built]);
  const text = edited ?? built.body;
  const blocking = checks.some((c) => c.level === 'error');

  const toggle = (concern: ConcernId) =>
    setSelected((list) =>
      list.includes(concern) ? list.filter((c) => c !== concern) : [...list, concern],
    );

  const goTo = (next: number) => {
    if (next === 3) setEdited(null);
    setStep(next);
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  };

  const mailto = detail.commentEmail
    ? `mailto:${detail.commentEmail}?subject=${encodeURIComponent(built.subject)}&body=${encodeURIComponent(text)}`
    : undefined;

  return (
    <div className="wizard">
      <ol className="wizard__steps" aria-label="Steps">
        {STEPS.map((label, i) => (
          <li
            key={label}
            className={i === step ? 'is-current' : i < step ? 'is-done' : ''}
            aria-current={i === step ? 'step' : undefined}
          >
            <span className="wizard__num">{i + 1}</span>
            <span className="wizard__steplabel">{label}</span>
          </li>
        ))}
      </ol>

      {step === 0 && (
        <fieldset className="wizard__panel">
          <legend>Who is writing?</legend>
          <p className="field-help">
            Commissions read comments from real customers. Your name and town go on the public
            record; never include your account number.
          </p>
          <div className="field">
            <label htmlFor={`${id}-name`}>Your name</label>
            <input
              id={`${id}-name`}
              autoComplete="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor={`${id}-town`}>Town or city (optional)</label>
            <input
              id={`${id}-town`}
              autoComplete="address-level2"
              value={town}
              onChange={(e) => setTown(e.target.value)}
            />
          </div>
        </fieldset>
      )}

      {step === 1 && (
        <fieldset className="wizard__panel">
          <legend>What matters to you?</legend>
          <p className="field-help">
            Pick any that fit, then say it your way. A sentence or two is plenty.
          </p>
          <div className="concerns">
            {CONCERNS.map((concern) => {
              const checked = selected.includes(concern.id);
              return (
                <div key={concern.id} className={`concern${checked ? ' is-checked' : ''}`}>
                  <label className="concern__toggle">
                    <input type="checkbox" checked={checked} onChange={() => toggle(concern.id)} />
                    {concern.label}
                  </label>
                  {checked && (
                    <div className="field">
                      <label htmlFor={`${id}-${concern.id}`}>{concern.prompt}</label>
                      <textarea
                        id={`${id}-${concern.id}`}
                        rows={3}
                        value={answers[concern.id] ?? ''}
                        onChange={(e) =>
                          setAnswers((a) => ({ ...a, [concern.id]: e.target.value }))
                        }
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          <div className="field">
            <label htmlFor={`${id}-story`}>
              Anything else you want the commissioners to know? (optional)
            </label>
            <textarea
              id={`${id}-story`}
              rows={3}
              value={story}
              onChange={(e) => setStory(e.target.value)}
            />
          </div>
        </fieldset>
      )}

      {step === 2 && (
        <fieldset className="wizard__panel">
          <legend>What should the commission do?</legend>
          <div className="asks">
            {ASKS.map((option) => (
              <label key={option.id} className={`ask${ask === option.id ? ' is-checked' : ''}`}>
                <input
                  type="radio"
                  name={`${id}-ask`}
                  value={option.id}
                  checked={ask === option.id}
                  onChange={() => setAsk(option.id)}
                />
                {option.label}
              </label>
            ))}
          </div>
          <div className="field">
            <label htmlFor={`${id}-own-ask`}>
              {ask === 'own' ? 'In your own words' : 'Add your own words (optional)'}
            </label>
            <textarea
              id={`${id}-own-ask`}
              rows={3}
              value={askInOwnWords}
              onChange={(e) => setAskInOwnWords(e.target.value)}
            />
          </div>
          {monthlyChange !== undefined && monthlyChange > 0 && (
            <label className="checkbox">
              <input
                type="checkbox"
                checked={includeEstimate}
                onChange={(e) => setIncludeEstimate(e.target.checked)}
              />
              Mention my estimate of {formatUsd(monthlyChange)} more a month
            </label>
          )}
        </fieldset>
      )}

      {step === 3 && (
        <div className="wizard__panel">
          <div className="field">
            <label htmlFor={`${id}-final`}>Your comment (you can edit it)</label>
            <textarea
              id={`${id}-final`}
              className="comment-preview"
              rows={14}
              value={text}
              onChange={(e) => setEdited(e.target.value)}
            />
            <p className="field-help">{countWords(text)} words</p>
          </div>
          {checks.length > 0 && (
            <ul className="checks">
              {checks.map((c) => (
                <li key={c.message} className={`check check--${c.level}`}>
                  {c.message}
                </li>
              ))}
            </ul>
          )}
          <div className="send">
            <p className="send__deadline">
              {detail.commentDeadline
                ? `Due ${formatDateTime(detail.commentDeadline, detail.commission.timeZone)}.`
                : 'The commission accepts comments until it decides.'}{' '}
              Mention Docket <strong>{detail.docketNumber}</strong>.
            </p>
            <div className="send__actions">
              {detail.commentUrl && (
                <a
                  className={`button button--primary${blocking ? ' is-disabled' : ''}`}
                  href={detail.commentUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-disabled={blocking || undefined}
                  onClick={(e) => {
                    if (blocking) e.preventDefault();
                    else void copy();
                  }}
                >
                  Copy and open the comment form
                </a>
              )}
              {mailto && !blocking && (
                <a className="button button--primary" href={mailto}>
                  Email it to the commission
                </a>
              )}
              <button type="button" className="button" onClick={copy} disabled={blocking}>
                {copied ? 'Copied ✓' : 'Copy text'}
              </button>
              <button
                type="button"
                className="button"
                disabled={blocking}
                onClick={() =>
                  downloadText(
                    `comment-${detail.docketNumber.replace(/\W+/g, '-')}.txt`,
                    `${built.subject}\n\n${text}\n`,
                  )
                }
              >
                Download .txt
              </button>
            </div>
            {!detail.commentUrl && !detail.commentEmail && (
              <p className="field-help">
                {detail.isDemo
                  ? 'This is a sample case, so there is no real form to send it to. For a real case, this opens the commission’s comment form.'
                  : `Send it through the ${detail.commission.name} website${detail.commission.url ? ` (${detail.commission.url})` : ''}, quoting the docket number.`}
              </p>
            )}
          </div>
        </div>
      )}

      <div className="wizard__nav">
        {step > 0 && (
          <button type="button" className="button button--ghost" onClick={() => goTo(step - 1)}>
            Back
          </button>
        )}
        {step < 3 && (
          <button type="button" className="button button--primary" onClick={() => goTo(step + 1)}>
            {step === 2 ? 'Review my comment' : 'Next'}
          </button>
        )}
      </div>
    </div>
  );
}
