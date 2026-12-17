import { caseTimeline, formatDate, type RateCaseDetail } from '@ratecall/core';

export function Timeline({ detail, now }: { detail: RateCaseDetail; now: Date }) {
  const steps = caseTimeline(detail, now);
  const current = steps.findIndex((s) => !s.done);
  return (
    <ol className="timeline" aria-label="Case timeline">
      {steps.map((step, index) => (
        <li
          key={step.key}
          className={`timeline__step${step.done ? ' is-done' : ''}${index === current ? ' is-next' : ''}`}
        >
          <span className="timeline__dot" aria-hidden="true" />
          <span className="timeline__label">{step.label}</span>
          <time className="timeline__date" dateTime={step.date}>
            {formatDate(step.date, detail.commission.timeZone)}
          </time>
          {index === current && <span className="visually-hidden"> (next)</span>}
        </li>
      ))}
    </ol>
  );
}
