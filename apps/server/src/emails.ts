import { formatDate, formatUsdLarge, type Filing, type RateCaseDetail } from '@ratecall/core';
import type { MailMessage } from './mailer.ts';

const KIND_HEADLINE: Partial<Record<Filing['kind'], string>> = {
  settlement: 'A settlement was filed',
  'recommended-decision': 'A judge recommended a decision',
  order: 'The commission issued an order',
};

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function layout(title: string, paragraphs: string[], action?: { label: string; href: string }) {
  const body = paragraphs.map((p) => `<p style="margin:0 0 16px">${p}</p>`).join('');
  const button = action
    ? `<p style="margin:24px 0"><a href="${escapeHtml(action.href)}" style="background:#f5b301;color:#111a2e;padding:12px 20px;border-radius:999px;text-decoration:none;font-weight:600">${escapeHtml(action.label)}</a></p>`
    : '';
  return `<!doctype html><html><body style="margin:0;background:#f6f3ec;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#111a2e">
<div style="max-width:560px;margin:0 auto;padding:32px 24px">
<p style="font-weight:700;letter-spacing:.02em;margin:0 0 24px">⚡ Ratecall</p>
<h1 style="font-size:22px;line-height:1.3;margin:0 0 16px">${escapeHtml(title)}</h1>
${body}${button}
</div></body></html>`;
}

export function confirmationEmail(
  detail: RateCaseDetail,
  to: string,
  confirmUrl: string,
): MailMessage {
  const title = `Confirm alerts for the ${detail.utility.shortName} rate case`;
  const intro = `You asked Ratecall to tell you when there is news in Docket ${detail.docketNumber} before the ${detail.commission.name}: ${detail.utility.name} wants ${formatUsdLarge(detail.requestedIncreaseUsd)} more a year.`;
  const ask =
    'Confirm by opening this link. If you did not ask for this, ignore this email and nothing will happen.';
  return {
    to,
    subject: title,
    text: `${intro}\n\n${ask}\n\n${confirmUrl}\n`,
    html: layout(title, [escapeHtml(intro), escapeHtml(ask)], {
      label: 'Confirm alerts',
      href: confirmUrl,
    }),
  };
}

export function alertEmail(
  detail: RateCaseDetail,
  filing: Filing,
  to: string,
  links: { caseUrl: string; unsubscribeUrl: string },
): MailMessage {
  const headline = KIND_HEADLINE[filing.kind] ?? 'New filing';
  const title = `${headline}: ${detail.utility.shortName} rate case`;
  const lines = [
    `${filing.title}`,
    `Filed ${formatDate(filing.filedOn)}${filing.filer ? ` by ${filing.filer}` : ''} in Docket ${detail.docketNumber} before the ${detail.commission.name}.`,
  ];
  if (filing.url) lines.push(`Read the document: ${filing.url}`);
  const footer = `You get these because you asked for alerts on this case. Stop them: ${links.unsubscribeUrl}`;
  return {
    to,
    subject: title,
    text: `${lines.join('\n\n')}\n\nSee what it means for your bill: ${links.caseUrl}\n\n--\n${footer}\n`,
    html: layout(
      title,
      [
        `<strong>${escapeHtml(filing.title)}</strong>`,
        escapeHtml(lines[1]!),
        ...(filing.url ? [`<a href="${escapeHtml(filing.url)}">Read the document</a>`] : []),
        `<span style="color:#5b6478;font-size:13px">You get these because you asked for alerts on this case. <a href="${escapeHtml(links.unsubscribeUrl)}">Stop these emails</a>.</span>`,
      ],
      { label: 'What it means for your bill', href: links.caseUrl },
    ),
    headers: {
      'List-Unsubscribe': `<${links.unsubscribeUrl}>`,
      'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
    },
  };
}
