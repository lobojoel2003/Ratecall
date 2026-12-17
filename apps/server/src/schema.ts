import { z } from 'zod';

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD');
const isoDateTime = z
  .string()
  .refine((v) => !Number.isNaN(Date.parse(v)) && /T\d{2}:\d{2}/.test(v), 'Use an ISO timestamp');
const state = z.string().regex(/^[A-Z]{2}$/, 'Use a two-letter state code');
const money = z.number().nonnegative();
const slug = z
  .string()
  .regex(/^[a-z0-9][a-z0-9-]{1,80}$/, 'Use lowercase letters, digits and dashes');

const rateSchedule = z.object({
  customerCharge: money,
  blocks: z
    .array(z.object({ upTo: z.number().positive().nullable(), rate: z.number().nonnegative() }))
    .min(1),
  riderPercent: z.number().optional(),
});

export const utilitySchema = z.object({
  id: slug,
  name: z.string().min(2),
  shortName: z.string().min(2),
  state,
  services: z.array(z.enum(['electric', 'gas'])).min(1),
  website: z.string().url().optional(),
  eiaId: z.number().int().positive().optional(),
  residentialCustomers: z.number().int().nonnegative().optional(),
});

export const filingSchema = z.object({
  id: z.string().min(1),
  caseId: slug,
  filedOn: isoDate,
  title: z.string().min(2),
  filer: z.string().optional(),
  kind: z.enum([
    'application',
    'testimony',
    'notice',
    'hearing',
    'settlement',
    'recommended-decision',
    'order',
    'public-comment',
    'other',
  ]),
  url: z.string().url().optional(),
});

export const rateCaseSchema = z.object({
  id: slug,
  utilityId: slug,
  state,
  service: z.enum(['electric', 'gas']),
  docketNumber: z.string().min(1),
  title: z.string().min(2),
  status: z.enum([
    'filed',
    'discovery',
    'hearings',
    'settlement',
    'awaiting-decision',
    'decided',
    'withdrawn',
  ]),
  summary: z.string().min(20),
  requestedIncreaseUsd: money,
  requestedPercent: z.number().optional(),
  customersAffected: z.number().int().nonnegative().optional(),
  filedOn: isoDate,
  hearings: z.array(
    z.object({
      kind: z.enum(['public', 'evidentiary']),
      startsAt: isoDateTime,
      location: z.string().optional(),
      virtualUrl: z.string().url().optional(),
      notes: z.string().optional(),
    }),
  ),
  commentDeadline: isoDateTime.optional(),
  commentUrl: z.string().url().optional(),
  commentEmail: z.string().email().optional(),
  docketUrl: z.string().url().optional(),
  decisionExpected: isoDate.optional(),
  drivers: z.array(z.object({ label: z.string(), amountUsd: money, plain: z.string() })),
  phases: z
    .array(z.object({ label: z.string(), effective: isoDate, amountUsd: money }))
    .default([]),
  tariffs: z
    .array(
      z.object({
        rateClass: z.string().min(1),
        label: z.string().min(1),
        aliases: z.array(z.string()).default([]),
        unit: z.enum(['kWh', 'therm']),
        typicalMonthlyUsage: z.number().positive(),
        current: rateSchedule,
        proposed: rateSchedule,
        note: z.string().optional(),
      }),
    )
    .min(1),
  settlement: z.object({ filedOn: isoDate, amountUsd: money, summary: z.string() }).optional(),
  isDemo: z.boolean().default(false),
  updatedAt: isoDateTime.default(() => new Date().toISOString()),
});

export const sourceSchema = z.object({
  caseId: slug,
  adapter: z.string().min(1),
  docket: z.string().min(1),
  url: z.string().url(),
  options: z.record(z.string(), z.unknown()).optional(),
});

/** A curated data file: the format contributors use to add real cases. */
export const caseFileSchema = z
  .object({
    utilities: z.array(utilitySchema).default([]),
    serviceAreas: z
      .array(z.object({ utilityId: slug, zipPrefix: z.string().regex(/^\d{1,5}$/) }))
      .default([]),
    cases: z.array(rateCaseSchema).default([]),
    filings: z.array(filingSchema).default([]),
    sources: z.array(sourceSchema).default([]),
  })
  .superRefine((file, ctx) => {
    const caseIds = new Set(file.cases.map((c) => c.id));
    file.cases.forEach((c, i) => {
      const total = c.drivers.reduce((sum, d) => sum + d.amountUsd, 0);
      if (c.drivers.length > 0 && Math.abs(total - c.requestedIncreaseUsd) > 1) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['cases', i, 'drivers'],
          message: `Drivers add up to ${total}, but the request is ${c.requestedIncreaseUsd}`,
        });
      }
    });
    file.filings.forEach((f, i) => {
      if (!caseIds.has(f.caseId)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['filings', i, 'caseId'],
          message: `Unknown case ${f.caseId}`,
        });
      }
    });
  });

export type CaseFile = z.infer<typeof caseFileSchema>;

export const watchRequestSchema = z.object({
  caseId: slug,
  email: z.string().trim().toLowerCase().email().max(254),
});
