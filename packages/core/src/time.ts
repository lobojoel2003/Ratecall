import type { Hearing, RateCase } from './types.ts';

export interface Countdown {
  /** Milliseconds left; negative once the moment has passed. */
  ms: number;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  past: boolean;
  /** `urgent` within 3 days, `soon` within 14, else `later`. */
  urgency: 'past' | 'urgent' | 'soon' | 'later';
}

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

export function countdown(target: string | Date, now: Date = new Date()): Countdown {
  const ms = new Date(target).getTime() - now.getTime();
  const abs = Math.abs(ms);
  const past = ms <= 0;
  return {
    ms,
    days: Math.floor(abs / DAY),
    hours: Math.floor((abs % DAY) / HOUR),
    minutes: Math.floor((abs % HOUR) / MINUTE),
    seconds: Math.floor((abs % MINUTE) / 1000),
    past,
    urgency: past ? 'past' : ms < 3 * DAY ? 'urgent' : ms < 14 * DAY ? 'soon' : 'later',
  };
}

/** "in 12 days", "in 5 hours", "3 days ago". */
export function relativeTime(target: string | Date, now: Date = new Date()): string {
  const c = countdown(target, now);
  const [n, unit] =
    c.days >= 1
      ? [c.days, 'day']
      : c.hours >= 1
        ? [c.hours, 'hour']
        : [Math.max(1, c.minutes), 'minute'];
  const label = `${n} ${unit}${n === 1 ? '' : 's'}`;
  return c.past ? `${label} ago` : `in ${label}`;
}

/** The next public hearing that has not started yet. */
export function nextPublicHearing(rateCase: RateCase, now: Date = new Date()): Hearing | undefined {
  return rateCase.hearings
    .filter((h) => h.kind === 'public' && new Date(h.startsAt).getTime() > now.getTime())
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt))[0];
}

/** The next hearing of any kind, or the most recent one if all have passed. */
export function featuredHearing(rateCase: RateCase, now: Date = new Date()): Hearing | undefined {
  const upcoming = rateCase.hearings
    .filter((h) => new Date(h.startsAt).getTime() > now.getTime())
    .sort((a, b) => {
      if (a.kind !== b.kind) return a.kind === 'public' ? -1 : 1;
      return a.startsAt.localeCompare(b.startsAt);
    });
  if (upcoming[0]) return upcoming[0];
  return [...rateCase.hearings].sort((a, b) => b.startsAt.localeCompare(a.startsAt))[0];
}

/** Whether written comments are still being taken. */
export function commentsOpen(rateCase: RateCase, now: Date = new Date()): boolean {
  if (rateCase.status === 'decided' || rateCase.status === 'withdrawn') return false;
  if (!rateCase.commentDeadline) return true;
  return new Date(rateCase.commentDeadline).getTime() > now.getTime();
}

/** Whether the case still has something a household can act on. */
export function isOpen(rateCase: RateCase): boolean {
  return rateCase.status !== 'decided' && rateCase.status !== 'withdrawn';
}

export interface TimelineStep {
  key: 'filed' | 'hearing' | 'comments' | 'settlement' | 'decision';
  label: string;
  date: string;
  done: boolean;
}

/** The milestones of a case in date order, for the timeline. */
export function caseTimeline(rateCase: RateCase, now: Date = new Date()): TimelineStep[] {
  const steps: TimelineStep[] = [
    { key: 'filed', label: 'Utility filed its request', date: rateCase.filedOn, done: true },
  ];
  const publicHearings = rateCase.hearings.filter((h) => h.kind === 'public');
  const hearing = nextPublicHearing(rateCase, now) ?? publicHearings.at(-1) ?? rateCase.hearings[0];
  if (hearing) {
    steps.push({
      key: 'hearing',
      label: hearing.kind === 'public' ? 'Public hearing' : 'Evidentiary hearing',
      date: hearing.startsAt,
      done: new Date(hearing.startsAt).getTime() <= now.getTime(),
    });
  }
  if (rateCase.commentDeadline) {
    steps.push({
      key: 'comments',
      label: 'Written comments due',
      date: rateCase.commentDeadline,
      done: new Date(rateCase.commentDeadline).getTime() <= now.getTime(),
    });
  }
  if (rateCase.settlement) {
    steps.push({
      key: 'settlement',
      label: 'Settlement proposed',
      date: rateCase.settlement.filedOn,
      done: true,
    });
  }
  if (rateCase.decisionExpected) {
    steps.push({
      key: 'decision',
      label: rateCase.status === 'decided' ? 'Commission decided' : 'Decision expected',
      date: rateCase.decisionExpected,
      done: rateCase.status === 'decided',
    });
  }
  return steps.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
}

/** Formats a timestamp in the commission's own time zone, e.g. "Tue, Jan 6, 6:00 PM EST". */
export function formatDateTime(iso: string, timeZone?: string): string {
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZoneName: 'short',
    ...(timeZone ? { timeZone } : {}),
  }).format(new Date(iso));
}

/** Formats a calendar date such as "Jan 6, 2027". Date-only strings are read as UTC. */
export function formatDate(iso: string, timeZone?: string): string {
  const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(iso);
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: dateOnly ? 'UTC' : timeZone,
  }).format(new Date(iso));
}

/** Adds whole days to a date, returning a new Date. */
export function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * DAY);
}

/** Minutes the zone is ahead of UTC at a given instant. */
function zoneOffsetMinutes(instant: number, timeZone: string): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(new Date(instant));
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  const asUtc = Date.UTC(
    get('year'),
    get('month') - 1,
    get('day'),
    get('hour'),
    get('minute'),
    get('second'),
  );
  return Math.round((asUtc - instant) / 60_000);
}

/**
 * The instant at which a wall-clock time happens in a time zone, e.g.
 * 5:00 PM in America/New_York on 2027-01-06.
 */
export function zonedDateTime(date: string, time: string, timeZone: string): Date {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  const [hh, mm] = time.split(':').map(Number) as [number, number];
  const guess = Date.UTC(y, m - 1, d, hh, mm);
  const first = zoneOffsetMinutes(guess, timeZone);
  let instant = guess - first * 60_000;
  const second = zoneOffsetMinutes(instant, timeZone);
  if (second !== first) instant = guess - second * 60_000;
  return new Date(instant);
}

/** The YYYY-MM-DD date of an instant in UTC. */
export function isoDay(date: Date): string {
  return date.toISOString().slice(0, 10);
}
