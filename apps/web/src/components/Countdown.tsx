import { countdown, formatDateTime } from '@ratecall/core';
import { useNow } from '../lib/hooks.ts';

interface Props {
  label: string;
  target: string;
  timeZone: string;
  detail?: string;
  pastLabel?: string;
}

const pad = (n: number) => String(n).padStart(2, '0');

export function Countdown({ label, target, timeZone, detail, pastLabel = 'Passed' }: Props) {
  const now = useNow(1000);
  const c = countdown(target, now);
  const when = formatDateTime(target, timeZone);
  const spoken = c.past
    ? `${label}: ${pastLabel.toLowerCase()}, ${when}`
    : `${label}: ${c.days} days and ${c.hours} hours left, ${when}`;

  return (
    <section className={`countdown countdown--${c.urgency}`} aria-label={spoken}>
      <h3 className="countdown__label">{label}</h3>
      {c.past ? (
        <p className="countdown__past">{pastLabel}</p>
      ) : (
        <p className="countdown__clock" aria-hidden="true">
          <span className="countdown__unit">
            <strong>{c.days}</strong>
            <small>{c.days === 1 ? 'day' : 'days'}</small>
          </span>
          <span className="countdown__unit">
            <strong>{pad(c.hours)}</strong>
            <small>hrs</small>
          </span>
          <span className="countdown__unit">
            <strong>{pad(c.minutes)}</strong>
            <small>min</small>
          </span>
          <span className="countdown__unit countdown__unit--seconds">
            <strong>{pad(c.seconds)}</strong>
            <small>sec</small>
          </span>
        </p>
      )}
      <p className="countdown__when">
        <time dateTime={target}>{when}</time>
      </p>
      {detail && <p className="countdown__detail">{detail}</p>}
    </section>
  );
}
