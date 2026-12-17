import type { CalendarEvent } from './ics.ts';
import type { RateCaseDetail } from './types.ts';

/** Calendar entries for a case's hearings and its comment deadline. */
export function rateCaseEvents(detail: RateCaseDetail, siteUrl?: string): CalendarEvent[] {
  const events: CalendarEvent[] = [];
  const caseUrl = siteUrl ? `${siteUrl.replace(/\/$/, '')}/#/case/${detail.id}` : detail.docketUrl;
  detail.hearings.forEach((hearing, index) => {
    const where = [hearing.location, hearing.virtualUrl].filter(Boolean).join(' · ');
    events.push({
      uid: `${detail.id}-hearing-${index}@ratecall`,
      title: `${hearing.kind === 'public' ? 'Public hearing' : 'Hearing'}: ${detail.utility.shortName} rate case`,
      start: hearing.startsAt,
      durationMinutes: hearing.kind === 'public' ? 120 : 240,
      description: [
        `${detail.commission.name}, Docket ${detail.docketNumber}.`,
        hearing.notes ?? '',
        caseUrl ? `Details: ${caseUrl}` : '',
      ]
        .filter(Boolean)
        .join('\n'),
      ...(where ? { location: where } : {}),
      ...(caseUrl ? { url: caseUrl } : {}),
    });
  });
  if (detail.commentDeadline) {
    events.push({
      uid: `${detail.id}-comments@ratecall`,
      title: `Comments due: ${detail.utility.shortName} rate case`,
      start: new Date(new Date(detail.commentDeadline).getTime() - 60 * 60_000).toISOString(),
      durationMinutes: 60,
      description: [
        `Last hour to send a written comment to the ${detail.commission.name} on Docket ${detail.docketNumber}.`,
        detail.commentUrl ? `Comment form: ${detail.commentUrl}` : '',
      ]
        .filter(Boolean)
        .join('\n'),
      ...(caseUrl ? { url: caseUrl } : {}),
    });
  }
  return events;
}
