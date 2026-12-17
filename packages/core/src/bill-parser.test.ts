import { describe, expect, it } from 'vitest';
import { DEFAULT_THERMS_PER_CCF, parseBillText } from './bill-parser.ts';
import { DEMO_UTILITIES } from './demo-data.ts';

const ELECTRIC_BILL = `
CEDAR HOLLOW ELECTRIC
Account Number 4410 2298 1173        Statement Date 11/04/2026
Jordan Example, 12 Pine St, Raleigh NC 27601
Service Period: 10/02/2026 - 11/01/2026 (30 days)
Rate Schedule: RS - Residential Service
Meter 88213409   Current Reading 45,210   Previous Reading 44,186
Total kWh Used 1,024
Basic Customer Charge $14.00
Energy Charge 1,024 kWh @ $0.1180 per kWh $120.83
Total Amount Due $134.83
`;

describe('parseBillText', () => {
  it('reads usage, period, rate class and total from an electric bill', () => {
    const bill = parseBillText(ELECTRIC_BILL, DEMO_UTILITIES);
    expect(bill.service).toBe('electric');
    expect(bill.unit).toBe('kWh');
    expect(bill.usage).toMatchObject({ value: 1024, confidence: 'high' });
    expect(bill.usage?.snippet).toContain('Total kWh Used');
    expect(bill.billingDays?.value).toBe(30);
    expect(bill.periodStart).toBe('2026-10-02');
    expect(bill.periodEnd).toBe('2026-11-01');
    expect(bill.rateClass?.value).toBe('RS - Residential Service');
    expect(bill.totalDue?.value).toBe(134.83);
    expect(bill.utilityId).toBe('cedar-hollow-electric');
    expect(bill.warnings).toEqual([]);
  });

  it('never returns account numbers or names', () => {
    const bill = parseBillText(ELECTRIC_BILL);
    const values = JSON.stringify([bill.usage?.value, bill.rateClass?.value, bill.totalDue?.value]);
    expect(values).not.toContain('4410');
    expect(values).not.toContain('Jordan');
  });

  it('reads a usage label with the unit in brackets', () => {
    const bill = parseBillText('Usage (kWh): 862\nBilling days: 31');
    expect(bill.usage?.value).toBe(862);
    expect(bill.billingDays?.value).toBe(31);
  });

  it('reads therms from a gas bill', () => {
    const bill = parseBillText(
      `Keystone Hearth Gas
Service Classification: Rate RS Residential
Billing period Nov 3, 2026 to Dec 2, 2026
Therms used 68.4
Amount due: $87.12`,
      DEMO_UTILITIES,
    );
    expect(bill.service).toBe('gas');
    expect(bill.unit).toBe('therm');
    expect(bill.usage?.value).toBe(68.4);
    expect(bill.periodStart).toBe('2026-11-03');
    expect(bill.billingDays).toMatchObject({ value: 29, confidence: 'low' });
    expect(bill.rateClass?.value).toBe('Rate RS Residential');
    expect(bill.utilityId).toBe('keystone-hearth');
  });

  it('converts CCF to therms with the printed factor', () => {
    const bill = parseBillText('CCF used 50\nTherm factor 1.036');
    expect(bill.usage).toMatchObject({ value: 51.8, confidence: 'high' });
    expect(bill.warnings).toEqual([]);
  });

  it('converts CCF with a default factor and says so', () => {
    const bill = parseBillText('Usage: 50 CCF');
    expect(bill.usage?.value).toBe(Math.round(50 * DEFAULT_THERMS_PER_CCF * 10) / 10);
    expect(bill.usage?.confidence).toBe('low');
    expect(bill.warnings[0]).toMatch(/CCF/);
  });

  it('falls back to the largest kWh figure, ignoring prices', () => {
    const bill = parseBillText(
      'Delivery 940 kWh x $0.0452 per kWh\nSupply 940 kWh\n$0.1100 per kWh',
    );
    expect(bill.usage).toMatchObject({ value: 940, confidence: 'low' });
    expect(bill.warnings.some((w) => /check/.test(w))).toBe(true);
  });

  it('ignores "pay within N days" when looking for the billing period', () => {
    const bill = parseBillText('kWh used 700\nPlease pay within 21 days to avoid a late fee');
    expect(bill.billingDays).toBeUndefined();
  });

  it('skips lines that only look like a rate class', () => {
    const bill = parseBillText('Late payment rate: 1.5%\nRate: Residential Basic\nkWh used 700');
    expect(bill.rateClass?.value).toBe('Residential Basic');
  });

  it('warns when nothing useful is found', () => {
    const bill = parseBillText('Thank you for your payment.');
    expect(bill.usage).toBeUndefined();
    expect(bill.warnings).toContain(
      'We could not find your energy use on this bill. You can type it in.',
    );
  });

  it('rejects impossible dates', () => {
    const bill = parseBillText('Service 02/30/2026 - 03/29/2026\nkWh used 500');
    expect(bill.periodStart).toBeUndefined();
  });
});
