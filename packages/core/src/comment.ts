import { formatUsd } from './format.ts';

/**
 * Things people often tell a commission. Each comes with a question that helps
 * a person say it in their own words; Ratecall never writes the opinion for them.
 */
export const CONCERNS = [
  {
    id: 'affordability',
    label: 'My bills are already hard to pay',
    prompt: 'What would a higher bill mean for your household each month?',
  },
  {
    id: 'fixed-income',
    label: 'I live on a fixed income',
    prompt: 'How does your income compare with what your energy bills cost now?',
  },
  {
    id: 'medical',
    label: 'Someone at home relies on power for health',
    prompt: 'What equipment or conditions make steady, affordable power matter to you?',
  },
  {
    id: 'small-business',
    label: 'I run a small business',
    prompt: 'How would the increase affect your business, prices or staff?',
  },
  {
    id: 'renter',
    label: "I rent and can't make my home more efficient",
    prompt: 'What can and can’t you change about your home’s heating, cooling or appliances?',
  },
  {
    id: 'profit',
    label: 'The profit the utility asks for is too high',
    prompt: 'What do you think about the return the utility wants for its shareholders?',
  },
  {
    id: 'reliability',
    label: 'Service has not been reliable',
    prompt: 'Tell the commission about outages or problems you have had and when.',
  },
  {
    id: 'clean-energy',
    label: 'I care how the money is spent on energy sources',
    prompt: 'What would you like the utility to invest in, or stop investing in?',
  },
] as const;

export type ConcernId = (typeof CONCERNS)[number]['id'];

/** What the person asks the commission to do. */
export const ASKS = [
  { id: 'reject', label: 'Reject the increase', sentence: 'reject the proposed increase' },
  {
    id: 'reduce',
    label: 'Approve less than the utility asked for',
    sentence: 'approve a smaller increase than the utility has requested',
  },
  {
    id: 'phase-in',
    label: 'Phase any increase in slowly',
    sentence: 'phase in any increase gradually so households can adjust',
  },
  {
    id: 'protect',
    label: 'Protect customers who struggle to pay',
    sentence: 'expand bill assistance and protections for customers who struggle to pay',
  },
  {
    id: 'lower-profit',
    label: 'Lower the profit the utility can earn',
    sentence: 'set a lower return on equity than the utility has requested',
  },
  {
    id: 'own',
    label: 'Something else, in my own words',
    sentence: '',
  },
] as const;

export type AskId = (typeof ASKS)[number]['id'];

export interface CommentInput {
  name: string;
  town?: string;
  utilityName: string;
  commissionName: string;
  docketNumber: string;
  caseTitle: string;
  /** Answers the person typed, keyed by concern. */
  answers: Partial<Record<ConcernId, string>>;
  ask: AskId;
  /** Required when `ask` is "own"; optional extra words otherwise. */
  askInOwnWords?: string;
  /** Anything else they want to say. */
  story?: string;
  /** Estimated change on their monthly bill, if they calculated one. */
  monthlyChange?: number;
}

export interface BuiltComment {
  subject: string;
  body: string;
  wordCount: number;
}

function sentenceCase(text: string): string {
  const trimmed = text.trim().replace(/\s+/g, ' ');
  if (!trimmed) return '';
  const capitalised = trimmed[0]!.toUpperCase() + trimmed.slice(1);
  return /[.!?…"”’)]$/.test(capitalised) ? capitalised : `${capitalised}.`;
}

/**
 * Assembles a public comment from the person's own answers. The only words we
 * add are the docket reference, a line saying who they are, and the ask they chose.
 */
export function buildComment(input: CommentInput): BuiltComment {
  const name = input.name.trim() || 'A customer';
  const where = input.town?.trim() ? ` in ${input.town.trim()}` : '';
  const subject = `Public comment on Docket ${input.docketNumber} (${input.utilityName})`;

  const paragraphs: string[] = [
    `To the ${input.commissionName}:`,
    `I am writing about Docket ${input.docketNumber}, ${input.caseTitle}. I am a customer of ${input.utilityName}${where}.`,
  ];

  if (typeof input.monthlyChange === 'number' && input.monthlyChange > 0) {
    paragraphs.push(
      `Based on my own usage, I estimate this request would add about ${formatUsd(input.monthlyChange)} to my monthly bill, or ${formatUsd(input.monthlyChange * 12)} a year.`,
    );
  }

  for (const concern of CONCERNS) {
    const answer = input.answers[concern.id]?.trim();
    if (answer) paragraphs.push(sentenceCase(answer));
  }

  if (input.story?.trim()) paragraphs.push(sentenceCase(input.story));

  const ask = ASKS.find((a) => a.id === input.ask);
  const ownAsk = input.askInOwnWords?.trim();
  if (ask && ask.id !== 'own') {
    paragraphs.push(
      `I ask the Commission to ${ask.sentence}.${ownAsk ? ` ${sentenceCase(ownAsk)}` : ''}`,
    );
  } else if (ownAsk) {
    paragraphs.push(sentenceCase(ownAsk));
  }

  paragraphs.push(
    `Thank you for considering my comment.\n\n${name}${where ? `\n${input.town!.trim()}` : ''}`,
  );

  const body = paragraphs.join('\n\n');
  return { subject, body, wordCount: countWords(body) };
}

export function countWords(text: string): number {
  return text.split(/\s+/).filter(Boolean).length;
}

export interface CommentCheck {
  level: 'error' | 'warning' | 'tip';
  message: string;
}

/**
 * Friendly checks before someone submits: personal details they may not want
 * in a public record, and whether the comment says anything of their own yet.
 */
export function checkComment(input: CommentInput, built: BuiltComment): CommentCheck[] {
  const checks: CommentCheck[] = [];
  const ownWords = [
    ...Object.values(input.answers),
    input.story ?? '',
    input.askInOwnWords ?? '',
  ].join(' ');

  if (!input.name.trim()) {
    checks.push({
      level: 'error',
      message: 'Add your name. Most commissions do not accept anonymous comments.',
    });
  }
  if (input.ask === 'own' && !input.askInOwnWords?.trim()) {
    checks.push({ level: 'error', message: 'Tell the commission what you want it to do.' });
  }
  if (countWords(ownWords) < 10) {
    checks.push({
      level: 'tip',
      message:
        'Comments in your own words carry the most weight. A sentence or two about your household helps.',
    });
  }
  if (/\b\d(?:[\s-]?\d){7,}\b/.test(ownWords)) {
    checks.push({
      level: 'warning',
      message:
        'This looks like it includes an account or phone number. Comments are public records.',
    });
  }
  if (/[\w.+-]+@[\w-]+\.[\w.]+/.test(ownWords)) {
    checks.push({
      level: 'warning',
      message: 'This includes an email address. Comments are usually posted publicly.',
    });
  }
  if (built.wordCount > 1500) {
    checks.push({
      level: 'warning',
      message: 'Some commissions limit the length of web comments. Consider trimming it.',
    });
  }
  return checks;
}
